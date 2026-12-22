import G, { type Stand } from '../airport';
import { fits, paths, stand } from '../sim/ground';
import { phaseAt, pose, type Pose } from '../sim/motion';
import { AIRLINES } from '../sim/schedule';
import { fogAt } from '../sim/engine';
import { overlap } from '../sim/advise';
import type { Outcome } from '../sim/types';
import { DAY, time, useBaand, world } from '../store';
import { light, SUN, type Hour, type Mix } from './light';
import { bridge, vehicles } from './service';
import { CELL, Sprites } from './sprites';

const E = (G.el * Math.PI) / 180, SE = Math.sin(E), CE = Math.cos(E);
const YELLOW = '#ffc414', RED = '#ff4636', GREEN = '#3fe08a';
const ease = (a: number, b: number, k: number) => a + (b - a) * k;

/** Draws everything that moves on top of the rendered airport. Plain canvas, no game engine. */
export class MapView {
  readonly art = new Sprites();
  cam = { x: 18, y: -6, s: 1 };
  private goal = { x: 18, y: -6, s: 1 };
  private w = 1; private h = 1; private dpr = 1; private pad = { l: 0, r: 0, b: 0 };
  private g: CanvasRenderingContext2D;
  private fog: HTMLCanvasElement[] = []; private mist = 0; private touched = false;
  private spots: { id: string; x: number; y: number; r: number }[] = [];
  mix: Mix = light(1000);
  private faint = 1;

  constructor(private canvas: HTMLCanvasElement, private base: HTMLElement, private words: { city: (i: number) => string; to: (i: number) => string; font: string }) { this.g = canvas.getContext('2d')!; }

  // ---- camera
  size(w: number, h: number, pad: { l: number; r: number; b: number }) {
    this.w = w; this.h = h; this.pad = pad; this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr);
    if (!this.touched) { this.fit(); this.cam = { ...this.goal }; } else this.clamp();
  }
  private get open() { return this.w - this.pad.l - this.pad.r; }
  private least() { return Math.max(this.w / (G.x1 - G.x0), this.h / ((G.y1 - G.y0) * SE)); }
  fit() { this.touched = false; const s = Math.max(this.least(), Math.min(this.open / 830, (this.h - this.pad.b) / (528 * SE))); this.goal = { x: (this.w < 700 ? -10 : 34) + (this.pad.r - this.pad.l) / 2 / s, y: -this.pad.b / 2 / s / SE, s }; this.clamp(); }
  zoom(f: number, px = this.w / 2, py = this.h / 2) {
    this.touched = true; const a = this.toGround(px, py, this.goal), s = Math.max(this.least(), Math.min(4.2, this.goal.s * f)); this.goal.s = s;
    const b = this.toGround(px, py, this.goal); this.goal.x += a.x - b.x; this.goal.y += a.y - b.y; this.clamp();
  }
  pan(dx: number, dy: number) { this.touched = true; this.goal.x -= dx / this.goal.s; this.goal.y += dy / this.goal.s / SE; this.clamp(); this.cam = { ...this.goal }; }
  look(x: number, y: number, s?: number) { this.touched = true; if (s) this.goal.s = Math.max(this.least(), s); this.goal.x = x + (this.pad.r - this.pad.l) / 2 / this.goal.s; this.goal.y = y - this.pad.b / 2 / this.goal.s / SE; this.clamp(); }
  private clamp() { const c = this.goal, hw = this.w / 2 / c.s, hh = this.h / 2 / c.s / SE; c.x = Math.max(G.x0 + hw, Math.min(G.x1 - hw, c.x)); c.y = Math.max(G.y0 + hh, Math.min(G.y1 - hh, c.y)); if (hw * 2 >= G.x1 - G.x0) c.x = 0; if (hh * 2 >= G.y1 - G.y0) c.y = 0; }
  private toGround(px: number, py: number, c = this.cam) { return { x: c.x + (px - this.w / 2) / c.s, y: c.y - (py - this.h / 2) / c.s / SE }; }
  private X(x: number) { return this.w / 2 + (x - this.cam.x) * this.cam.s; }
  private Y(y: number, z = 0) { return this.h / 2 - ((y - this.cam.y) * SE + z * CE) * this.cam.s; }

  /** Aircraft under the pointer. */
  hit(px: number, py: number): string | null {
    let best: string | null = null, d = 1e9;
    for (const s of this.spots) { const q = Math.hypot(px - s.x, py - s.y); if (q < s.r && q < d) { d = q; best = s.id; } }
    return best;
  }

  /** Offered parking spot under the pointer. */
  offer(px: number, py: number): string | null {
    const p = this.toGround(px, py); return useBaand.getState().offers.find((id) => { const s = stand(id); return Math.abs(p.x - s.x) < (s.size === 'W' ? 27 : 21) && p.y * s.side > 22 && p.y * s.side < G.nose + G.length[s.size] + 26; }) ?? null;
  }

  // ---- one frame
  draw(ms: number, still: boolean) {
    const st = useBaand.getState(), t = time.view, o = world(st.log, st.mode, time.view, time.live), g = this.g, k = still ? 1 : 1 - Math.exp(-ms / 130);
    if (st.follow && st.selected) { const p = pose(o, o.tracks.get(st.selected)!, t); if (p && !st.drag) this.look(p.x, p.y, Math.max(this.goal.s, this.least() * 1.9)); }
    this.cam.s = ease(this.cam.s, this.goal.s, k); this.cam.x = ease(this.cam.x, this.goal.x, k); this.cam.y = ease(this.cam.y, this.goal.y, k);
    this.mix = light(t);
    const s = this.cam.s;
    this.base.style.transform = `translate3d(${this.X(G.x0)}px,${this.Y(G.y1)}px,0) scale(${s})`;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, this.w, this.h); g.imageSmoothingQuality = 'high';

    const fog = fogAt(st.mode === 'replay' ? st.log.filter((e) => e.t <= t) : st.log, t), want = fog ? Math.min(1, (t - fog.since) / 1.1 + 0.6) * Math.min(1, (fog.until - t) / 6 + 0.1) : 0;
    this.mist = still ? want : ease(this.mist, want, 1 - Math.exp(-ms / 900));
    if (fog) this.closedRunway(1);

    // who is on the picture
    const seen: { id: string; p: Pose; size: 'N' | 'W'; al: number }[] = [];
    const parked = new Map<string, string>();
    for (const f of DAY.flights) {
      const T = o.tracks.get(f.id)!; if (T.down - 0.6 > t || T.off + 1.7 < t) continue;
      const p = pose(o, T, t); if (!p) continue; seen.push({ id: f.id, p, size: f.size, al: f.airline }); if (T.on <= t && T.push > t) parked.set(T.gate, f.id);
    }
    if (st.drag) this.dragHelp(o, st.drag.id, st.drag.gate, t);
    const sel = st.selected; if (sel && !st.drag) this.route(o, sel, t);
    seen.sort((a, b) => b.p.y - a.p.y || b.p.x - a.p.x);

    for (const q of seen) this.shade(q.size, q.p);
    const cars = seen.flatMap((q) => vehicles(o.tracks.get(q.id)!, DAY.byId.get(q.id)!, t, q.p)), lines: [number, () => void][] = [];
    for (const c of cars) lines.push([c.y, () => this.strip('vehicle', c.kind, (((Math.round((c.a / (2 * Math.PI)) * 16) % 16) + 16) % 16), 16, 48, c.x, c.y)]);
    for (const q of seen) lines.push([q.p.y - (q.p.z > 2 ? 60 : 0), () => this.plane(q.size, q.al, q.p)]);
    for (const b of G.stands) if (b.bridge) { const id = parked.get(b.id), row = (b.side < 0 ? 0 : 2) + (b.size === 'W' ? 1 : 0), d = b.side < 0 ? -1 : 1; lines.push([b.y - 24, () => this.strip('bridge', row, Math.round(bridge(id ? o.tracks.get(id) : undefined, t) * 7), 40, 120, b.x + d * (b.size === 'W' ? 14 : 12), b.side * 29.2)]); }
    lines.sort((a, b) => b[0] - a[0]).forEach((l) => l[1]());

    if (this.mix.dark > 0.02 || this.mist > 0.1) for (const q of seen) this.lamps(q.p, q.size, t, still);
    this.weather(t, still);
    if (st.offers.length && sel && !st.drag) this.offers(o, sel, st.offers, st.aim, t);
    if (this.mist > 0.2 && sel && !st.drag && !st.offers.length) { g.save(); this.faint = 0.6; this.route(o, sel, t); this.faint = 1; g.restore(); }
    this.labels(o, seen, t);
  }

  private pair<T>(f: (h: Hour, a: number) => T) { const { a, b, k } = this.mix, A = this.art.has(a), B = this.art.has(b); if (a === b || k < 0.01 || !B) { if (A || B) f(A ? a : b, 1); } else if (!A || k > 0.99) f(b, 1); else { f(a, 1); f(b, k); } }

  private plane(size: 'N' | 'W', al: number, p: Pose) {
    const c = CELL[size], w = c.m * this.cam.s, x = this.X(p.x), y = this.Y(p.y, p.z) - 3 * this.cam.s, i = this.art.frame(p.a, p.pitch), g = this.g; if (x < -w || x > this.w + w || y < -w || y > this.h + w) return;
    const put = (h: Hour | 'dark', a: number) => { const m = this.art.plane(size, h, i, al); if (m) { g.globalAlpha = a; g.drawImage(m, x - w / 2, y - w / 2, w, w); } };
    this.pair(put);
    const lit = Math.max(0, Math.min(1, (146 - Math.abs(p.y)) / 34)) * Math.max(0, Math.min(1, (372 - Math.abs(p.x + 5)) / 30)); // the floodlights only reach the stands
    if (this.mix.dark > 0.05 && lit < 1) put('dark', this.mix.dark * (1 - lit));
    g.globalAlpha = 1;
  }
  private shade(size: 'N' | 'W', p: Pose) {
    const c = CELL[size], w = c.m * 2 * this.cam.s, i = this.art.frame(p.a, 0), g = this.g;
    this.pair((h, a) => {
      const m = this.art.get(`shade-${size}-${h}`); if (!m) return; const [az, el] = SUN[h], d = p.z / Math.tan((el * Math.PI) / 180), x = this.X(p.x - Math.sin((az * Math.PI) / 180) * d), y = this.Y(p.y - Math.cos((az * Math.PI) / 180) * d) - 3 * this.cam.s;
      g.globalAlpha = (this.mix.a !== this.mix.b && h === this.mix.a ? 1 - this.mix.k : a) * Math.max(0.25, 1 - p.z / 90); g.drawImage(m, (i % 8) * c.px, Math.floor(i / 8) * c.px, c.px, c.px, x - w / 2, y - w / 2, w, w);
    });
    g.globalAlpha = 1;
  }
  private strip(name: 'bridge' | 'vehicle', row: number, col: number, m: number, px: number, gx: number, gy: number) {
    const w = m * this.cam.s, x = this.X(gx), y = this.Y(gy), g = this.g;
    this.pair((h, a) => { const s = this.art.get(`${name}-${h}`); if (s) { g.globalAlpha = a; g.drawImage(s, col * px, row * px, px, px, x - w / 2, y - w / 2, w, w); } }); g.globalAlpha = 1;
  }

  // ---- light and weather
  private glow(x: number, y: number, r: number, c: string, a: number) { const g = this.g, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, 'transparent'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  private lamps(p: Pose, size: 'N' | 'W', t: number, still: boolean) {
    const g = this.g, s = this.cam.s, d = Math.max(this.mix.dark, this.mist * 0.8), b = G.span[size] / 2, L = G.length[size], c = Math.cos(p.a), n = Math.sin(p.a), moving = p.phase !== 'gate' && p.phase !== 'bay', now = still ? 0.02 : performance.now() / 1000;
    const at = (u: number, v: number, z: number) => [this.X(p.x + c * u - n * v), this.Y(p.y + n * u + c * v, p.z + z)] as const;
    g.save(); g.globalCompositeOperation = 'lighter';
    if (moving && (p.phase === 'landing' || p.phase === 'takeoff' || p.phase === 'taxi-in' || p.phase === 'taxi-out')) {
      const far = p.phase === 'landing' || p.phase === 'takeoff' ? 95 : 42, [x0, y0] = at(L * 0.42, 0, 2), [x1, y1] = at(L * 0.42 + far, 0, -p.z * 0.6), q = g.createLinearGradient(x0, y0, x1, y1);
      q.addColorStop(0, 'rgba(255,240,205,.75)'); q.addColorStop(1, 'rgba(255,240,205,0)'); const [xa, ya] = at(L * 0.42 + far, far * 0.2, -p.z * 0.6), [xb, yb] = at(L * 0.42 + far, -far * 0.2, -p.z * 0.6); g.globalAlpha = 0.55 * d; g.fillStyle = q; g.beginPath(); g.moveTo(x0, y0); g.lineTo(xa, ya); g.lineTo(xb, yb); g.fill(); this.glow(x0, y0, 9 * s, 'rgba(255,244,215,1)', d);
    }
    const [lx, ly] = at(-L * 0.09, b * 0.97, 4.6), [rx, ry] = at(-L * 0.09, -b * 0.97, 4.6); const nav = (p.phase === 'gate' ? 0.4 : 0.95) * d; this.glow(lx, ly, 3.4 * s, '#ff2a1c', nav); this.glow(rx, ry, 3.4 * s, '#26ff78', nav);
    if (moving) {
      const blink = now % 1.15; if (blink < 0.1) { const [bx, by] = at(0, 0, 7); this.glow(bx, by, 11 * s, '#ff3a22', 0.9); }
      const f = (now + 0.4) % 1.3; if (f < 0.05 || (f > 0.12 && f < 0.17)) { this.glow(lx, ly, 8 * s, '#ffffff', 0.9); this.glow(rx, ry, 8 * s, '#ffffff', 0.9); }
    }
    g.restore(); g.globalAlpha = 1; void t;
  }
  private makeFog() {
    for (let k = 0; k < 2; k++) {   // seamless soft noise, built once
      const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d')!, im = g.createImageData(n, n), v = new Float32Array(n * n); let amp = 1, sum = 0, seed = 7 + k * 31; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let o = 3; o <= 48; o *= 2) { const q = Array.from({ length: o * o }, rnd), sm = (z: number) => z * z * (3 - 2 * z); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const fx = (x / n) * o, fy = (y / n) * o, ix = Math.floor(fx), iy = Math.floor(fy), a = sm(fx - ix), b = sm(fy - iy), Q = (i: number, j: number) => q[(j % o) * o + (i % o)]; v[y * n + x] += amp * ((Q(ix, iy) * (1 - a) + Q(ix + 1, iy) * a) * (1 - b) + (Q(ix, iy + 1) * (1 - a) + Q(ix + 1, iy + 1) * a) * b); } sum += amp; amp *= 0.55; }
      for (let i = 0; i < n * n; i++) { const a = Math.max(0, Math.min(1, (v[i] / sum - 0.3) * 2.3)); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = a * 255; } g.putImageData(im, 0, 0); this.fog.push(c);
    }
  }
  private weather(t: number, still: boolean) {
    if (this.mist < 0.01) return; if (!this.fog.length) this.makeFog();
    const g = this.g, s = this.cam.s, now = still ? 0 : performance.now() / 1000, d = this.mix.dark, tone = `rgb(${Math.round(ease(228, 58, d))},${Math.round(ease(226, 68, d))},${Math.round(ease(222, 92, d))})`;
    // a bank that is thickest over the sea and the north runway
    const y0 = this.Y(430), y1 = this.Y(-90), q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, tone); q.addColorStop(0.55, tone.replace('rgb', 'rgba').replace(')', ',.62)')); q.addColorStop(1, tone.replace('rgb', 'rgba').replace(')', ',0)')); g.globalAlpha = 0.46 * this.mist; g.fillStyle = q; g.fillRect(0, y0, this.w, y1 - y0);
    this.fog.forEach((f, i) => {   // two layers that drift against each other
      const k = ((i ? 700 : 430) * s) / 256, p = g.createPattern(f, 'repeat')!, sp = i ? 7 : -4.5;
      p.setTransform(new DOMMatrix([k, 0, 0, k * 0.6, this.X(0) + now * sp * s, this.Y(0) + now * (i ? 1.1 : -0.8) * s])); g.globalAlpha = (i ? 0.24 : 0.16) * this.mist * (1 - d * 0.5); g.fillStyle = p; g.fillRect(0, 0, this.w, this.h);
    });
    g.globalAlpha = 1; void t;
  }

  // ---- signs on the ground
  private poly(pts: [number, number][], close = false) { const g = this.g; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(this.X(x), this.Y(y)) : g.moveTo(this.X(x), this.Y(y)))); if (close) g.closePath(); }
  private closedRunway(side: 1 | -1) {
    const g = this.g, y = side * G.rwy; g.save(); g.lineCap = 'butt'; g.strokeStyle = YELLOW; g.lineWidth = Math.max(2.5, 4.6 * this.cam.s);
    for (const x of [-560, -60, 300, 560]) { this.poly([[x - 17, y - 17], [x + 17, y + 17]]); g.stroke(); this.poly([[x - 17, y + 17], [x + 17, y - 17]]); g.stroke(); } g.restore();
  }
  private box(s: Stand, colour: string, fill: number, dash = false) {
    const g = this.g, w = (s.size === 'W' ? 57 : 43) / 2 - 1.4, a = s.side * 30, b = s.side * (G.nose + G.length[s.size] + 6); this.poly([[s.x - w, a], [s.x + w, a], [s.x + w, b], [s.x - w, b]], true);
    g.save(); g.fillStyle = colour; g.globalAlpha = fill * this.faint; g.fill(); g.globalAlpha = this.faint; g.strokeStyle = colour; g.lineWidth = 2; if (dash) g.setLineDash([5, 4]); g.stroke(); g.restore();
  }
  private track(pts: { x: number; y: number }[], colour: string, dashed: boolean) {
    const g = this.g; g.save(); g.globalAlpha = this.faint; this.poly(pts.map((p) => [p.x, p.y])); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(20,22,24,.55)'; g.lineWidth = 6; g.stroke(); g.strokeStyle = colour; g.lineWidth = 3; if (dashed) { g.setLineDash([9, 8]); g.lineDashOffset = -(performance.now() / 45) % 17; } g.stroke(); g.restore();
  }
  private routeTo(o: Outcome, id: string, gate: string, t: number) {
    const T = o.tracks.get(id)!, ph = phaseAt(T, t), rw = Number.isFinite(T.down) ? T.runway : 1;
    if (ph === 'bay' || (T.bay >= 0 && t > T.down)) return paths.bayOut(T.bay, gate).trace();
    return [{ x: 400, y: rw * G.rwy }, ...paths.in(rw, gate).trace()];
  }
  private route(o: Outcome, id: string, t: number) {
    const T = o.tracks.get(id)!, ph = phaseAt(T, t), s = stand(T.gate);
    if (ph === 'gone') return; const wait = T.wait > 4 && t < T.on;
    if (t < T.on) { this.box(s, wait ? RED : YELLOW, 0.14); if (t < T.dock || ph === 'taxi-in') this.track(this.routeTo(o, id, T.gate, t), wait ? RED : YELLOW, true); }
    else if (t < T.push) this.box(s, YELLOW, 0.1);
    else if (t < T.off) { const p = paths.out(T.gate); this.track([...p.trace(), ...paths.lineUp.trace(), { x: G.x0, y: -G.rwy }], YELLOW, true); }
  }
  private dragHelp(o: Outcome, id: string, gate: string | null, t: number) {
    const f = DAY.byId.get(id)!;
    for (const s of G.stands) if (fits(f.size, s)) { const c = overlap(DAY, o, id, s.id); if (s.id !== gate) this.box(s, c < 3 ? GREEN : 'rgba(255,255,255,.7)', c < 3 ? 0.16 : 0.03, c >= 3); }
    if (gate) { const s = stand(gate), ok = fits(f.size, s), c = ok ? overlap(DAY, o, id, gate) : 99; this.box(s, c < 3 ? GREEN : RED, 0.34); if (ok) this.track(this.routeTo(o, id, gate, t), c < 3 ? GREEN : RED, true); }
  }

  /** Where the plane in question could park instead. */
  private offers(o: Outcome, id: string, gates: string[], aim: string | null, t: number) {
    const g = this.g; if (aim) this.track(this.routeTo(o, id, aim, t), GREEN, true);
    g.save(); g.direction = 'ltr'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const q of gates) {
      const s = stand(q), on = q === aim; this.box(s, GREEN, on ? 0.5 : 0.24); g.font = `700 ${on ? 19 : 16}px B612, sans-serif`;
      const w = on ? 48 : 41, h = on ? 32 : 27, x = this.X(s.x), y = this.Y(s.side * (G.nose + G.length[s.size] + 17)); g.fillStyle = GREEN; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 4); g.fill(); g.fillStyle = '#16191b'; g.fillText(q, x, y + 1);
    }
    g.restore();
  }

  // ---- small plates that follow moving aircraft
  private labels(o: Outcome, seen: { id: string; p: Pose; size: 'N' | 'W' }[], t: number) {
    const st = useBaand.getState(), g = this.g, s = this.cam.s; this.spots = []; g.save(); g.textBaseline = 'middle'; g.direction = 'ltr'; g.textAlign = 'left';
    for (const q of seen) {
      const x = this.X(q.p.x), y = this.Y(q.p.y, q.p.z + 3), T = o.tracks.get(q.id)!, f = DAY.byId.get(q.id)!; this.spots.push({ id: q.id, x, y, r: Math.max(18, G.span[q.size] * 0.52 * s) });
      const picked = st.selected === q.id || st.hover === q.id, waiting = q.p.phase === 'bay' || (T.wait > 4 && t < T.on && t > T.down); if (!picked && q.p.phase === 'gate') continue;
      const out = t >= T.push, name = out ? this.words.to(f.to) : this.words.city(f.from), sub = out ? '' : T.gate, big = picked || waiting; g.font = `700 ${big ? 13.5 : 12}px ${this.words.font}`; const w1 = g.measureText(name).width, w2 = sub ? g.measureText(sub).width + 10 : 0, h = big ? 20 : 17, W = w1 + 12 + w2, lx = Math.round(x - W / 2), ly = Math.round(y - (q.size === 'W' ? 25 : 20) * s - h);
      g.globalAlpha = 1; g.fillStyle = 'rgba(22,25,27,.86)'; g.beginPath(); g.roundRect(lx, ly, W, h, 3); g.fill(); g.fillStyle = AIRLINES[f.airline].colour; g.fillRect(lx, ly + 3, 3, h - 6); g.fillStyle = '#fff'; g.fillText(name, lx + 7, ly + h / 2 + 1);
      if (sub) { g.fillStyle = waiting ? RED : YELLOW; g.beginPath(); g.roundRect(lx + w1 + 12, ly, w2, h, [0, 3, 3, 0]); g.fill(); g.fillStyle = waiting ? '#fff' : '#16191b'; g.fillText(sub, lx + w1 + 17, ly + h / 2 + 1); }
      if (picked) { g.strokeStyle = YELLOW; g.lineWidth = 2; g.beginPath(); g.ellipse(x, this.Y(q.p.y, q.p.z), G.span[q.size] * 0.62 * s, G.span[q.size] * 0.62 * s * SE, 0, 0, 7); g.stroke(); }
    }
    g.restore();
  }
}
