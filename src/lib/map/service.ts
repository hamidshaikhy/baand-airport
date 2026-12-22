import G from '../airport';
import { stand } from '../sim/ground';
import type { Flight, Track } from '../sim/types';

export type Task = 'deboard' | 'unload' | 'cater' | 'clean' | 'fuel' | 'load' | 'board' | 'close';
const PLAN: [Task, number, number][] = [['deboard', 0, 0.24], ['unload', 0.03, 0.3], ['clean', 0.24, 0.48], ['cater', 0.22, 0.46], ['fuel', 0.28, 0.62], ['load', 0.46, 0.86], ['board', 0.52, 0.93], ['close', 0.93, 1]];

/** What happens around the aircraft between on-block and pushback. A late turnaround is squeezed, not skipped. */
export function tasks(T: Track): { k: Task; a: number; b: number }[] {
  if (!Number.isFinite(T.on)) return [];
  const end = Number.isFinite(T.push) ? T.push : T.on + 60, from = Math.max(T.on, end - 100) + 1.6, span = end - 0.8 - from;
  return PLAN.map(([k, a, b]) => ({ k, a: from + a * span, b: from + b * span }));
}

export const KINDS = { tug: 0, fuel: 1, cater: 2, bags: 3, bus: 4, stairs: 5 } as const;
export interface Vehicle { kind: number; x: number; y: number; a: number }

/** Trucks around one aircraft at minute `t`. They come along the service road, park, and leave the same way. */
export function vehicles(T: Track, f: Flight, t: number, plane: { x: number; y: number; a: number } | null): Vehicle[] {
  const out: Vehicle[] = [], s = stand(T.gate), L = G.length[f.size], up = -s.side, wide = f.size === 'W'; // up: +1 when the nose points north
  if (t > T.on && t < T.push && T.on > 0) {
    const at = tasks(T), w = (k: Task) => at.find((q) => q.k === k)!;
    const jobs: [number, number, number, number, number, number][] = [ // kind, start, end, along the body, to the right of it, heading offset
      [KINDS.fuel, w('fuel').a, w('fuel').b, wide ? 3 : 1.5, wide ? 11.5 : 9, Math.PI],
      [KINDS.cater, w('cater').a, w('cater').b, L * 0.3, wide ? 8.4 : 7.4, Math.PI / 2],
      [KINDS.bags, w('unload').a, w('unload').b, -L * 0.2, wide ? 5.6 : 4.9, Math.PI],
      [KINDS.bags, w('load').a, w('load').b, -L * 0.24, wide ? 5.6 : 4.9, Math.PI],
      ...(s.bridge ? [] : [[KINDS.bus, w('deboard').a, w('deboard').b, L * 0.18, -12, Math.PI], [KINDS.stairs, w('deboard').a - 0.3, w('board').b, L * 0.33, -8.4, -Math.PI / 2], [KINDS.bus, w('board').a, w('board').b, L * 0.18, -12, Math.PI]] as [number, number, number, number, number, number][]),
    ];
    for (const [kind, a, b, u, v, off] of jobs) {
      const px = s.x + v * up, py = s.y + u * up, road = s.side * 22.6, lead = 1.5, dir = Math.sign(px - s.x) || 1;
      const way = (k: number) => { // 0 on the road far away, 1 parked
        const turn = px + dir * 0, d1 = 70, d2 = Math.abs(py - road), d = k * (d1 + d2);
        if (d < d1) return { x: turn - d1 + d, y: road, a: 0 };
        return { x: turn, y: road + (d - d1) * s.side, a: (s.side * Math.PI) / 2 };
      };
      if (t > a - lead && t < a) { const k = (t - a + lead) / lead, q = way(1 - (1 - k) ** 1.6); out.push({ kind, ...q }); }
      else if (t >= a && t <= b) out.push({ kind, x: px, y: py, a: (up > 0 ? Math.PI / 2 : -Math.PI / 2) + off });
      else if (t > b && t < b + lead) { const q = way(1 - ((t - b) / lead) ** 1.4); out.push({ kind, ...q, a: q.a + (q.y === road ? Math.PI : Math.PI) }); }
    }
    const tug = T.push - 5;
    if (t > tug) { const k = Math.min(1, (t - tug) / 1.4); out.push({ kind: KINDS.tug, x: s.x + (1 - k) * 34, y: s.y + up * (L / 2 + 4) + (1 - k) * 0, a: k < 1 ? Math.PI : up > 0 ? -Math.PI / 2 : Math.PI / 2 }); }
  }
  if (plane && t >= T.push && t < T.roll - 0.25) out.push({ kind: KINDS.tug, x: plane.x + Math.cos(plane.a) * (L / 2 + 4), y: plane.y + Math.sin(plane.a) * (L / 2 + 4), a: plane.a + Math.PI });
  return out;
}
/** Bridge position, 0 parked and 1 at the door. */
export function bridge(T: Track | undefined, t: number): number {
  if (!T || t < T.on || t > T.push) return 0;
  const ease = (k: number) => { const c = Math.max(0, Math.min(1, k)); return c * c * (3 - 2 * c); };
  return Math.min(T.on < 0 ? 1 : ease((t - T.on - 0.2) / 1.3), 1 - ease((t - T.push + 3.2) / 1.5));
}
