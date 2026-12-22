import G from '../airport.ts';
import { closedAt, simulate, TURN } from './engine.ts';
import { fits, stand } from './ground.ts';
import type { Day, Entry, Outcome } from './types.ts';

export interface Option { gate: string; cost: number; saves: number; conflicts: number; remote: boolean; /** how long this flight would still wait */ wait: number; /** how many more other flights would have to wait */ others: number }
export interface Fix { moves: { f: string; from: string; to: string }[]; before: number; after: number; saved: number }

const AHEAD = 260; // how far the "what if" questions look, in minutes

/** Waiting and late departures from now on, in minutes. Lower is better. */
export function cost(day: Day, o: Outcome, now: number): number {
  let c = 0;
  for (const f of day.flights) {
    const T = o.tracks.get(f.id)!; if (T.push < now || T.want > now + AHEAD) continue;
    if (Number.isFinite(T.wait)) c += T.wait; else c += 200;
    if (f.std !== null && Number.isFinite(T.push)) c += Math.max(0, T.push - f.std - 3);
  }
  return c;
}
export const movable = (o: Outcome, id: string, now: number) => o.tracks.get(id)!.dock > now;

/** Minutes for which a gate is already taken while this flight would need it. */
export function overlap(day: Day, o: Outcome, id: string, gate: string): number {
  const T = o.tracks.get(id)!, f = day.byId.get(id)!, a = T.want - 3, b = Math.max(f.std ?? 1500, T.want + TURN[f.size]) + 4; let c = 0;
  for (const q of o.tracks.values()) if (q.id !== id && q.gate === gate) { const l = Math.min(b, q.push + 2), s = Math.max(a, Math.min(q.want, q.on)); if (l > s) c += l - s; }
  return c;
}
const candidates = (day: Day, o: Outcome, log: readonly Entry[], id: string, now: number, keep: number) => {
  const f = day.byId.get(id)!, T = o.tracks.get(id)!;
  return G.stands.filter((s) => s.id !== T.gate && fits(f.size, s) && closedAt(log, s.id, Math.max(now, T.want)) < 0)
    .map((s) => ({ s, c: overlap(day, o, id, s.id) + (s.bridge ? 0 : 6) + (f.size === 'N' && s.size === 'W' ? 3 : 0) })).sort((p, q) => p.c - q.c).slice(0, keep).map((q) => q.s);
};

/** The best other gates for one flight, tried out in the simulation rather than guessed. */
export function options(day: Day, log: readonly Entry[], id: string, now: number, keep = 7): Option[] {
  const o = simulate(day, log, now, now + AHEAD + 200), base = cost(day, o, now), rest = (q: Outcome) => q.conflicts.filter((c) => c !== id).length, home = stand(o.tracks.get(id)!.gate).bridge;
  return candidates(day, o, log, id, now, keep).map((s) => {
    const r = simulate(day, [...log, { t: now, k: 'move', f: id, g: s.id }], now, now + AHEAD + 200), c = cost(day, r, now) + (home && !s.bridge ? 5 : 0) + 1.5;
    return { gate: s.id, cost: c, saves: Math.round(base - c), conflicts: r.conflicts.length, remote: !s.bridge, wait: r.tracks.get(id)!.wait, others: rest(r) - rest(o) };
  }).sort((a, b) => a.cost - b.cost);
}

/** Clears as many conflicts as it can with as few moves as it can. Greedy: soonest conflict first, best move for it, repeat. */
export function solve(day: Day, log: readonly Entry[], now: number, limit = 16): Fix {
  let cur = [...log]; const moves: Fix['moves'] = [], given = new Set<string>(), run = (l: Entry[]) => simulate(day, l, now, now + AHEAD + 200);
  let o = run(cur); const before = o.conflicts.length, start = cost(day, o, now); let score = start;
  for (let i = 0; i < limit; i++) {
    const c = o.conflicts.find((id) => !given.has(id) && movable(o, id, now) && o.tracks.get(id)!.want < now + AHEAD); if (!c) break;
    const block = o.tracks.get(c)!.blocker, tries = [c, ...(block && movable(o, block, now) ? [block] : [])];
    let best: { l: Entry[]; o: Outcome; s: number; id: string; g: string } | null = null;
    for (const id of tries) for (const s of candidates(day, o, cur, id, now, 9)) {
      const l: Entry[] = [...cur.filter((e) => !(e.k === 'move' && e.f === id && e.t === now)), { t: now, k: 'move', f: id, g: s.id }], r = run(l);
      const v = cost(day, r, now) + (s.bridge ? 0 : 3) + 1; if (v < score && (!best || v < best.s)) best = { l, o: r, s: v, id, g: s.id };
    }
    if (!best) { given.add(c); continue; }
    const from = o.tracks.get(best.id)!.gate, old = moves.find((m) => m.f === best.id); if (old) old.to = best.g; else moves.push({ f: best.id, from, to: best.g });
    cur = best.l; o = best.o; score = cost(day, o, now);
  }
  return { moves: moves.filter((m) => m.from !== m.to), before, after: o.conflicts.length, saved: Math.round(start - score) };
}
