import G from '../airport.ts';
import { GAP, START, TAXI, fits, paths, pushTime, rollout, stand, travel } from './ground.ts';
import type { Day, Entry, Outcome, Runway, Track } from './types.ts';

export const TURN = { N: 34, W: 60 } as const;     // shortest possible turnaround
const NEVER = Number.POSITIVE_INFINITY;
const FOG_FACTOR = 2.5;
const QUEUE = 5;                                   // more than this and aircraft wait at the gate instead

/** Minutes between two uses of the same runway. */
const SEP = { aa: 2.1, ad: 1.1, da: 1.55, dd: 1.45 } as const;

type Job = { t: number; n: number; k: 'land' | 'dock' | 'push' | 'fly'; id: string };

class Heap {
  private a: Job[] = [];
  private less(i: number, j: number) { const p = this.a[i], q = this.a[j]; return p.t < q.t || (p.t === q.t && p.n < q.n); }
  private swap(i: number, j: number) { const t = this.a[i]; this.a[i] = this.a[j]; this.a[j] = t; }
  get size() { return this.a.length; }
  add(j: Job) { this.a.push(j); let i = this.a.length - 1; while (i && this.less(i, (i - 1) >> 1)) { this.swap(i, (i - 1) >> 1); i = (i - 1) >> 1; } }
  pop(): Job {
    const top = this.a[0], last = this.a.pop()!;
    if (this.a.length) { this.a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1; let m = i; if (l < this.a.length && this.less(l, m)) m = l; if (l + 1 < this.a.length && this.less(l + 1, m)) m = l + 1; if (m === i) break; this.swap(i, m); i = m; } }
    return top;
  }
}

/** Which gate a flight has at minute `t`. */
export function gateAt(day: Day, log: readonly Entry[], id: string, t: number): string {
  let g = day.byId.get(id)!.gate;
  for (const e of log) if (e.k === 'move' && e.f === id && e.t <= t) g = e.g;
  return g;
}
export function fogAt(log: readonly Entry[], t: number): { since: number; until: number } | null {
  let f: { since: number; until: number } | null = null;
  for (const e of log) { if (e.t > t) break; if (e.k === 'fog') f = { since: e.t, until: e.until }; else if (e.k === 'clear') f = null; }
  return f && t < f.until ? f : null;
}
export function closedAt(log: readonly Entry[], gate: string, t: number): number {
  let u = -1; for (const e of log) if (e.k === 'close' && e.g === gate && e.t <= t) u = e.until; return u > t ? u : -1;
}
const spans = (log: readonly Entry[]) => {   // fog as a list of intervals, each cut short by "clear"
  const out: [number, number][] = [];
  for (const e of log) { if (e.k === 'fog') { const l = out.at(-1); if (l && l[1] > e.t) l[1] = e.t; out.push([e.t, e.until]); } else if (e.k === 'clear') { const l = out.at(-1); if (l && l[1] > e.t) l[1] = e.t; } }
  return out;
};

/**
 * Plays the whole day once. Pure: the same schedule, log and "now" always give the same result, which is
 * what makes replay, undo and "what if" questions cheap. `now` only decides which delays are known yet.
 */
export function simulate(day: Day, log: readonly Entry[], now: number, horizon = NEVER): Outcome {
  const tracks = new Map<string, Track>(), heap = new Heap(); let n = 0;
  const moves = new Map<string, { t: number; g: string }[]>();
  for (const e of log) if (e.k === 'move') { const m = moves.get(e.f); if (m) m.push(e); else moves.set(e.f, [e]); }
  const gateOf = (id: string, t: number) => { let g = day.byId.get(id)!.gate; const m = moves.get(id); if (m) for (const e of m) if (e.t <= t) g = e.g; return g; };
  const fogs = spans(log), foggy = (t: number) => fogs.some(([a, b]) => t >= a && t < b);

  const owner = new Map<string, string>();                                   // gate -> flight that holds it
  const last: Record<string, { t: number; k: 'a' | 'd' }> = {};              // runway -> last movement
  const bay: (string | null)[] = G.bay.map(() => null);
  let crossings: { side: number; x: number; a: number; b: number }[] = []; // arrivals cutting the taxi lane
  let pushes: { side: number; x: number; a: number; b: number }[] = [];
  let rolling: { side: number; x: number; t: number }[] = [];
  let queue: string[] = [];                                                  // departures between roll and take-off
  let west = -NEVER; const outer = { 1: -NEVER, [-1]: -NEVER } as Record<number, number>;
  let lastQueued: string | null = null; const line: string[] = [];
  const conflicts: string[] = [];
  const inbound = new Map<string, number>();                                  // next landing attempt of everyone in the air
  const add = (t: number, k: Job['k'], id: string) => { if (t < NEVER) { heap.add({ t, n: n++, k, id }); if (k === 'land') inbound.set(id, t); } };

  for (const f of day.flights) {
    const late = f.lateKnown <= now ? f.late : 0;
    tracks.set(f.id, { id: f.id, gate: f.gate, runway: 1, down: NEVER, dock: NEVER, on: NEVER, bay: -1, want: NEVER, wait: 0, ready: NEVER, push: NEVER, roll: NEVER, hold: NEVER, off: NEVER, ahead: null, blocker: null });
    if (f.sta === null) {
      const T = tracks.get(f.id)!; T.on = T.want = -60; T.down = T.dock = -70; T.ready = f.std ?? NEVER; owner.set(f.gate, f.id); add(T.ready, 'push', f.id);
    } else add(f.sta + late - 3.4 - rollout(false), 'land', f.id);
  }

  const slot = (rw: Runway, k: 'a' | 'd', t: number) => {
    const l = last[rw]; if (!l) return t;
    const s = SEP[`${l.k}${k}` as keyof typeof SEP] * (foggy(t) ? FOG_FACTOR : 1);
    return Math.max(t, l.t + s);
  };
  const waiting = (t: number) => { let c = 0; for (const id of queue) { const q = tracks.get(id)!; if (q.roll <= t + 0.5 && !(q.off <= t)) c++; } return c; };
  const reach = (gate: string) => paths.out(gate).length;                    // metres from the gate to the runway hold
  const tail = (t: number) => waiting(t) * GAP;                              // how far back the queue stretches
  const passes = (side: number, x: number, a: number, b: number) => rolling.some((r) => r.side === side && r.x < x + 30 && (() => { const p = r.t + (x - r.x) / TAXI; return p > a && p < b; })());

  let swept = -NEVER;
  while (heap.size) {
    const { t, k, id } = heap.pop();
    if (t > horizon) break;
    if (t > swept + 4) {   // forget what can no longer matter
      swept = t; crossings = crossings.filter((c) => c.b > t - 1); pushes = pushes.filter((p) => p.b > t - 4); rolling = rolling.filter((q) => q.t > t - 5); queue = queue.filter((q) => !(tracks.get(q)!.off < t - 1));
    }
    const f = day.byId.get(id)!, T = tracks.get(id)!;

    if (k === 'land') {
      const rw: Runway = foggy(t) ? -1 : 1, s = slot(rw, 'a', t);
      if (s > t + 1e-6) { add(s, 'land', id); continue; }
      if (bay.every(Boolean)) { add(t + 1, 'land', id); continue; }          // nowhere to wait on the ground: hold in the air
      last[rw] = { t, k: 'a' }; T.runway = rw; T.down = t; inbound.delete(id);
      const gate = gateOf(id, t), exit = t + rollout(false), len = paths.in(rw, gate).length;
      T.gate = gate; T.want = exit + travel(len, false);
      const s0 = stand(gate), cross = T.want - (Math.abs(s0.y - s0.side * G.lane) + 60) / TAXI;
      const clear = !owner.has(gate) && closedAt(log, gate, exit) < 0 && fits(f.size, s0) && exit > west + 0.5 && exit > outer[s0.side] + 0.3
        && !passes(s0.side, s0.x, cross - 0.32, cross + 0.38) && !pushes.some((p) => p.side === s0.side && Math.abs(p.x - 20 - s0.x) < 62 && p.b > cross - 0.35 && p.a < cross + 0.3) && tail(exit) < reach(gate) - 62;
      if (clear) {
        T.dock = exit; T.on = T.want; owner.set(gate, id); west = exit + (s0.side === rw ? 0 : 0.5); outer[s0.side] = exit + (s0.side === rw ? 0 : 0.9);
        crossings.push({ side: s0.side, x: s0.x, a: cross - 0.3, b: cross + 0.3 });
        T.ready = f.std === null ? NEVER : Math.max(f.std, T.on + TURN[f.size]); add(T.ready, 'push', id);
      } else {
        const i = bay.indexOf(null); bay[i] = id; T.bay = i; T.blocker = owner.get(gate) ?? null;
        add(t + rollout(true) + travel(paths.bayIn(rw, i).length, false) + 0.15, 'dock', id);
      }
    } else if (k === 'dock') {
      const gate = gateOf(id, t), s0 = stand(gate); T.gate = gate;
      if (owner.has(gate)) T.blocker = owner.get(gate)!;
      if (owner.has(gate) || closedAt(log, gate, t) >= 0 || !fits(f.size, s0) || t < west + 0.5) { add(t + 0.25, 'dock', id); continue; }
      const path = paths.bayOut(T.bay, gate), on = t + travel(path.length, true), cross = on - (Math.abs(s0.y - s0.side * G.lane) + 60) / TAXI;
      if (t + 0.4 < outer[s0.side] + 0.35 || passes(s0.side, s0.x, cross - 0.32, cross + 0.38) || tail(t) >= reach(gate) - 62
        || pushes.some((p) => p.side === s0.side && Math.abs(p.x - 20 - s0.x) < 62 && p.b > cross - 0.35 && p.a < cross + 0.3)) { add(t + 0.25, 'dock', id); continue; }
      bay[T.bay] = null; T.dock = t; T.on = on; owner.set(gate, id); west = t + 0.15; outer[s0.side] = t + 0.5; T.wait = Math.max(0, on - T.want);
      crossings.push({ side: s0.side, x: s0.x, a: cross - 0.3, b: cross + 0.3 });
      T.ready = f.std === null ? NEVER : Math.max(f.std, T.on + TURN[f.size]); add(T.ready, 'push', id);
    } else if (k === 'push') {
      const s0 = stand(T.gate), len = pushTime(T.gate), end = t + len + START, x0 = s0.x - 46;
      const busy = waiting(t) >= (foggy(t) ? QUEUE - 1 : QUEUE) || tail(end) > reach(T.gate) - 74
        || passes(s0.side, x0, t - 0.2, end + 0.35) || passes(s0.side, s0.x, t - 0.1, end + 0.2)
        || pushes.some((p) => p.side === s0.side && p.b > t - 0.05 && (Math.abs(p.x - s0.x) < 108 || (p.x > s0.x && end + (p.x - 70 - x0) / TAXI < p.b + 0.35)))
        || crossings.some((c) => c.side === s0.side && c.b > t && ((c.x > x0 - 34 && c.x < s0.x + 34 && c.a < end + 0.15) || (c.x >= s0.x && (() => { const p = end + (c.x - x0) / TAXI; return p > c.a - 0.12 && p < c.b + 0.12; })())));
      if (busy) { add(t + 0.35, 'push', id); continue; }
      T.push = t; T.roll = end; T.hold = end + travel(reach(T.gate), true); owner.delete(T.gate);
      pushes.push({ side: s0.side, x: s0.x, a: t, b: end }); rolling.push({ side: s0.side, x: x0, t: end }); queue.push(id); add(T.hold, 'fly', id);
    } else {
      if (!line.includes(id)) line.push(id);
      if (line[0] !== id) continue;                                          // the aircraft ahead wakes this one up
      const s = slot(-1, 'd', t); if (s > t + 1e-6) { add(s, 'fly', id); continue; }
      if (foggy(t) && t < T.hold + 9) {   // on a shared runway arrivals go first, but nobody waits for ever
        let next = NEVER; for (const v of inbound.values()) if (v < next) next = v;
        if (next < t + SEP.da * FOG_FACTOR) { add(Math.max(next, t) + 0.05, 'fly', id); continue; }
      }
      T.off = t; last[-1] = { t, k: 'd' }; T.ahead = lastQueued; lastQueued = id; line.shift(); if (line.length) add(t + 0.01, 'fly', line[0]);
    }
  }
  for (const T of tracks.values()) {
    if (T.bay >= 0 && T.dock === NEVER) T.wait = NEVER;
    if (T.wait > 4) conflicts.push(T.id);
  }
  conflicts.sort((a, b) => tracks.get(a)!.want - tracks.get(b)!.want);
  return { tracks, conflicts };
}
