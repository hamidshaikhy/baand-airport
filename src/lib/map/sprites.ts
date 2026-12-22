import type { Size } from '../airport';
import { AIRLINES } from '../sim/schedule';
import { HOURS, type Hour } from './light';

export const src = (name: string) => `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/media/${name}.webp`;
export const CELL = { N: { m: 48, px: 144 }, W: { m: 200 / 3, px: 200 } } as const;
const TURNS = 64;

/** Sprite sheets, loaded one hour at a time. The hour on screen comes first, the others follow quietly. */
export class Sprites {
  private img = new Map<string, HTMLImageElement>();
  private tinted = new Map<string, HTMLCanvasElement>();
  private tmp = typeof document === 'undefined' ? null : document.createElement('canvas');

  private load(name: string): Promise<void> {
    if (this.img.has(name)) return Promise.resolve();
    return new Promise((done) => { const i = new Image(); i.onload = () => { this.img.set(name, i); done(); }; i.onerror = () => done(); i.decoding = 'async'; i.src = src(name); });
  }
  get(name: string) { return this.img.get(name); }
  has(h: Hour) { return !!this.img.get(`plane-N-${h}`) && !!this.img.get(`plane-W-${h}`); }
  async hour(h: Hour) { await Promise.all([...(['N', 'W'] as Size[]).flatMap((k) => [`plane-${k}-${h}`, `shade-${k}-${h}`]), `bridge-${h}`, `vehicle-${h}`, ...(h === 'night' || h === 'dusk' ? ['plane-N-dark', 'plane-W-dark'] : [])].map((n) => this.load(n))); }
  async start(first: Hour[]) { await Promise.all([this.load('mask-N'), this.load('mask-W'), ...first.map((h) => this.hour(h))]); }
  async rest() { for (const h of HOURS) await this.hour(h); }

  /** Sheet index for a heading, or for the nose-up frames used on the runway. */
  frame(a: number, pitch: number) {
    if (pitch > 1) return TURNS + Math.min(5, Math.round(pitch / 2) - 1);
    return ((Math.round((a / (2 * Math.PI)) * TURNS) % TURNS) + TURNS) % TURNS;
  }
  /** One aircraft with the airline colour worked into its tail, engines and wing tips. */
  plane(k: Size, h: Hour | 'dark', frame: number, airline: number): HTMLCanvasElement | null {
    const key = `${k}${h}${frame}|${airline}`; let c = this.tinted.get(key);
    if (c) { this.tinted.delete(key); this.tinted.set(key, c); return c; }
    const sheet = this.img.get(`plane-${k}-${h}`), mask = this.img.get(`mask-${k}`); if (!sheet || !mask || !this.tmp) return null;
    const px = CELL[k].px, x = (frame % 8) * px, y = Math.floor(frame / 8) * px;
    c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d')!; g.drawImage(sheet, x, y, px, px, 0, 0, px, px);
    this.tmp.width = this.tmp.height = px; const m = this.tmp.getContext('2d')!; m.drawImage(mask, x, y, px, px, 0, 0, px, px); m.globalCompositeOperation = 'source-in'; m.fillStyle = AIRLINES[airline].colour; m.fillRect(0, 0, px, px);
    g.globalCompositeOperation = 'multiply'; g.drawImage(this.tmp, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(sheet, x, y, px, px, 0, 0, px, px);
    this.tinted.set(key, c); if (this.tinted.size > 520) this.tinted.delete(this.tinted.keys().next().value!);
    return c;
  }
}
