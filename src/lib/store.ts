'use client';
import { create } from 'zustand';
import { closedAt, fogAt, simulate } from './sim/engine';
import { solve, type Fix } from './sim/advise';
import { DAY_END, DAY_START, makeDay } from './sim/schedule';
import type { Entry, Outcome } from './sim/types';

export const DAY = makeDay();
export const OPEN = 1000; // the shift starts at 16:40, when the light is best
export const FOG_FOR = 90;
export const SPEEDS = [1, 12, 30, 60] as const;
/** The practice round, see components/Guide.tsx. */
export const STEPS = ['read', 'fog', 'pick', 'move', 'plan', 'day'] as const;

/** The clock runs outside React: the map reads it every frame, the interface a few times a second. */
export const time = { live: OPEN, view: OPEN };
export type Mode = 'live' | 'replay' | 'forecast';
export interface Drag { id: string; gate: string | null; x: number; y: number }
export interface Notice { id: number; text: string; undo?: boolean }

interface State {
  log: Entry[]; now: number; view: number; mode: Mode; playing: boolean; speed: number;
  selected: string | null; /** gate shown in the side panel */ gate: string | null; intro: boolean; /** good spots for the selected flight, shown green on the map and the board, and the one under the pointer */ offers: string[]; aim: string | null; /** step of the practice round */ step: number | null; hover: string | null; follow: boolean; drag: Drag | null; plan: Fix | null; help: boolean; notice: Notice | null; ready: boolean; ended: boolean;
  set: (p: Partial<State>) => void;
  select: (id: string | null, follow?: boolean) => void;
  move: (f: string, g: string) => void;
  toggleFog: () => void;
  toggleGate: (g: string) => void;
  undo: () => void;
  seek: (t: number) => void;
  toLive: () => void;
  suggest: () => void;
  apply: () => void;
  restart: () => void;
  tour: () => void;
  endTour: () => void;
}
let batch = 0;

export const useBaand = create<State>()((set, get) => {
  const push = (e: Entry[]) => { const b = ++batch; set((s) => ({ log: [...s.log, ...e.map((q) => ({ ...q, b }))], plan: null })); };
  const live = () => get().mode === 'live';
  return {
    log: [], now: OPEN, view: OPEN, mode: 'live', playing: true, speed: 12, selected: null, gate: null, intro: false, offers: [], aim: null, step: null, hover: null, follow: false, drag: null, plan: null, help: false, notice: null, ready: false, ended: false,
    set: (p) => set(p),
    select: (id, follow = false) => set({ selected: id, gate: null, follow: follow && !!id, plan: null }),
    move: (f, g) => { if (live()) push([{ t: time.live, k: 'move', f, g }]); },
    toggleFog: () => { if (live()) push([fogAt(get().log, time.live) ? { t: time.live, k: 'clear' } : { t: time.live, k: 'fog', until: time.live + FOG_FOR }]); },
    toggleGate: (g) => { if (live()) push([{ t: time.live, k: 'close', g, until: closedAt(get().log, g, time.live) > 0 ? time.live : time.live + 60 }]); },
    undo: () => { const l = undoable(get().log); if (l && live()) set((s) => ({ log: s.log.filter((e) => e.b !== l.b), plan: null })); },
    seek: (t) => { const v = Math.max(DAY_START, Math.min(DAY_END, t)); time.view = v; const near = Math.abs(v - time.live) < 1.2; if (near) time.view = time.live; set({ view: time.view, mode: near ? 'live' : v < time.live ? 'replay' : 'forecast', drag: null, plan: null }); },
    toLive: () => { time.view = time.live; set({ view: time.live, mode: 'live', playing: true }); },
    suggest: () => { if (live()) set({ plan: solve(DAY, get().log, time.live), selected: null, gate: null }); },
    apply: () => { const p = get().plan; if (p && live()) push(p.moves.map((m) => ({ t: time.live, k: 'move', f: m.f, g: m.to }) as Entry)); },
    restart: () => { time.live = time.view = OPEN; set({ log: [], now: OPEN, view: OPEN, mode: 'live', playing: true, ended: false, selected: null, gate: null, plan: null, drag: null, notice: null, follow: false, offers: [], aim: null }); },
    // always the same quiet afternoon, and slow enough to read along
    tour: () => { get().restart(); set({ step: 0, speed: 1, intro: false, help: false }); },
    endTour: () => { get().toLive(); set({ step: null, speed: 12, selected: null, gate: null, plan: null }); },
  };
});

/** The last change, if taking it back does not rewrite something that already happened. */
export function undoable(log: Entry[]): Entry | null {
  const l = log.at(-1); if (!l) return null;
  if (l.k !== 'move') return time.live - l.t < 1 ? l : null;
  const o = world(log, 'live', time.live, time.live);
  return log.every((e) => e.k !== 'move' || e.b !== l.b || o.tracks.get(e.f)!.dock > time.live) ? l : null;
}

/** Moves the clock. Called once per animation frame. */
let spoken = 0;
export function advance(ms: number) {
  const s = useBaand.getState();
  if (s.playing && s.ready && !s.drag && !s.intro && !s.help) {
    const d = (Math.min(ms, 120) / 60000) * s.speed;
    if (s.mode === 'live') { time.live = Math.min(DAY_END, time.live + d); time.view = time.live; }
    else { time.view = Math.min(DAY_END, time.view + d); if (s.mode === 'replay' && time.view >= time.live) { time.view = time.live; s.set({ mode: 'live' }); } }
  }
  const t = performance.now();
  if (t - spoken > 240) { spoken = t; if (s.now !== time.live || s.view !== time.view) s.set({ now: time.live, view: time.view, ...(time.live >= DAY_END && s.now < DAY_END ? { ended: true, playing: false } : {}) }); }
}

/** The day as it was known at the moment on screen. Replay leaves out everything that came later. */
const cache = new Map<string, Outcome>(); const ids = new WeakMap<Entry[], number>(); let serial = 0;
const lates = DAY.flights.filter((f) => f.late).map((f) => f.lateKnown).sort((a, b) => a - b);
const known = (t: number) => { let i = 0; while (i < lates.length && lates[i] <= t) i++; return i; };
export function world(log: Entry[], mode: Mode, view: number, live: number): Outcome {
  const at = mode === 'replay' ? view : live; let v = ids.get(log); if (v === undefined) ids.set(log, (v = ++serial));
  let n = log.length; if (mode === 'replay') { n = 0; while (n < log.length && log[n].t <= at) n++; }
  const key = `${v}:${n}:${known(at)}`; let o = cache.get(key);
  if (!o) { o = simulate(DAY, n === log.length ? log : log.slice(0, n), at); cache.set(key, o); if (cache.size > 40) cache.delete(cache.keys().next().value!); }
  return o;
}
export const worldNow = () => { const s = useBaand.getState(); return world(s.log, s.mode, time.view, time.live); };
export function useWorld(): Outcome {
  const log = useBaand((s) => s.log), mode = useBaand((s) => s.mode), view = useBaand((s) => (s.mode === 'replay' ? s.view : 0)), now = useBaand((s) => s.now);
  return world(log, mode, view, now);
}

/** Delay that the moves have avoided so far, compared with the same day and nobody at the desk. */
let savedKey = ''; let savedValue = 0;
export function saved(log: Entry[], now: number): number {
  const key = `${ids.get(log) ?? 0}:${known(now)}`; if (key === savedKey) return savedValue; savedKey = key;
  if (!log.some((e) => e.k === 'move')) return (savedValue = 0);
  const sum = (o: Outcome) => { let c = 0; for (const f of DAY.flights) { const T = o.tracks.get(f.id)!; if (Number.isFinite(T.wait)) c += T.wait; if (f.std !== null && Number.isFinite(T.push)) c += Math.max(0, T.push - f.std - 3); } return c; };
  return (savedValue = Math.max(0, Math.round(sum(simulate(DAY, log.filter((e) => e.k !== 'move'), now)) - sum(simulate(DAY, log, now)))));
}
