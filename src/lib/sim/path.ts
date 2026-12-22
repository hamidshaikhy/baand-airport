/** A line with round corners, walked by distance. */
export interface Spot { x: number; y: number; a: number }
type Seg = { l: number; x: number; y: number; a: number; r: number; turn: number };

export class Path {
  readonly length: number;
  private segs: Seg[] = [];

  constructor(pts: readonly (readonly [number, number])[], radius: number) {
    let [px, py] = pts[0];
    for (let i = 1; i < pts.length; i++) {
      const [x, y] = pts[i];
      const a = Math.atan2(y - py, x - px);
      const d = Math.hypot(x - px, y - py);
      const next = pts[i + 1];
      if (!next) { this.line(px, py, a, d); break; }
      const b = Math.atan2(next[1] - y, next[0] - x);
      let turn = b - a;
      while (turn > Math.PI) turn -= 2 * Math.PI;
      while (turn < -Math.PI) turn += 2 * Math.PI;
      const cut = Math.min(radius * Math.tan(Math.abs(turn) / 2), d, Math.hypot(next[0] - x, next[1] - y));
      const r = Math.abs(turn) < 1e-6 ? 0 : cut / Math.tan(Math.abs(turn) / 2);
      this.line(px, py, a, d - cut);
      const sx = x - Math.cos(a) * cut, sy = y - Math.sin(a) * cut;
      if (r > 0) this.segs.push({ l: r * Math.abs(turn), x: sx, y: sy, a, r, turn });
      px = x + Math.cos(b) * cut; py = y + Math.sin(b) * cut;
    }
    this.length = this.segs.reduce((s, g) => s + g.l, 0);
  }

  private line(x: number, y: number, a: number, l: number) { if (l > 1e-6) this.segs.push({ l, x, y, a, r: 0, turn: 0 }); }

  at(s: number): Spot {
    let d = Math.max(0, Math.min(this.length, s));
    for (let i = 0; i < this.segs.length; i++) {
      const g = this.segs[i];
      if (d > g.l && i < this.segs.length - 1) { d -= g.l; continue; }
      if (!g.r) return { x: g.x + Math.cos(g.a) * d, y: g.y + Math.sin(g.a) * d, a: g.a };
      const sign = Math.sign(g.turn), k = d / g.r, cx = g.x - Math.sin(g.a) * g.r * sign, cy = g.y + Math.cos(g.a) * g.r * sign;
      return { x: cx + Math.sin(g.a + sign * k) * g.r * sign, y: cy - Math.cos(g.a + sign * k) * g.r * sign, a: g.a + sign * k };
    }
    return { x: 0, y: 0, a: 0 };
  }

  /** Points for drawing the route. */
  trace(from = 0, step = 6): Spot[] {
    const out: Spot[] = [];
    for (let s = from; s < this.length; s += step) out.push(this.at(s));
    out.push(this.at(this.length));
    return out;
  }
}
