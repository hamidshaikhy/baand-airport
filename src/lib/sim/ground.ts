import G, { type Stand } from '../airport.ts';
import { Path } from './path.ts';
import type { Runway } from './types.ts';

/** Speeds in metres per minute. The island is a little smaller than a real airport, so these are gentle. */
export const TAXI = 390;
export const PUSH = 92;
const TOUCH = 400;              // touchdown point, metres east of the middle
const FLARE = 1166;             // speed over the threshold
export const HOLD_Y = -165;     // where aircraft wait before the departure runway
export const GAP = 54;          // nose to nose distance in the queue
export const AIR = 0.52;        // minutes of visible approach before touchdown
export const START = 0.55;      // engines start after the pushback

export const STANDS = new Map<string, Stand>(G.stands.map((s) => [s.id, s]));
export const stand = (id: string): Stand => STANDS.get(id)!;
export const fits = (size: 'N' | 'W', s: Stand) => size === 'N' || s.size === 'W';

const memo = <T,>(make: (key: string) => T) => { const m = new Map<string, T>(); return (key: string) => { let v = m.get(key); if (v === undefined) m.set(key, (v = make(key))); return v; }; };

/** Rollout ends where the aircraft leaves the runway: the first exit for the gates, the second for the holding bay. */
export const exitX = (toBay: boolean) => (toBay ? G.xb : G.xw) + 28;
export const rollout = (toBay: boolean) => (2 * (TOUCH - exitX(toBay))) / (FLARE + TAXI);

const inPath = memo((key) => {
  const [rw, id] = key.split('|'); const s = stand(id), y = Number(rw) * G.rwy;
  return new Path([[exitX(false), y], [G.xw, y], [G.xw, s.side * G.outer], [s.x, s.side * G.outer], [s.x, s.y]], 27);
});
const bayIn = memo((key) => {
  const [rw, i] = key.split('|'); const [x, by] = G.bay[Number(i)], y = Number(rw) * G.rwy;
  return new Path([[exitX(true), y], [G.xb, y], [G.xb, by], [x, by]], 26);
});
const bayOut = memo((key) => {
  const [i, id] = key.split('|'); const s = stand(id), [x, by] = G.bay[Number(i)];
  return new Path([[x, by], [G.xw, by], [G.xw, s.side * G.outer], [s.x, s.side * G.outer], [s.x, s.y]], 26);
});
/** Pushback path, walked tail first. */
const pushPath = memo((id) => { const s = stand(id); return new Path([[s.x, s.y], [s.x, s.side * G.lane], [s.x - 46, s.side * G.lane]], 27); });
const outPath = memo((id) => { const s = stand(id); return new Path([[s.x - 46, s.side * G.lane], [G.xe, s.side * G.lane], [G.xe, HOLD_Y]], 28); });

export const paths = {
  in: (rw: Runway, gate: string) => inPath(`${rw}|${gate}`),
  bayIn: (rw: Runway, i: number) => bayIn(`${rw}|${i}`),
  bayOut: (i: number, gate: string) => bayOut(`${i}|${gate}`),
  push: pushPath,
  out: outPath,
  lineUp: new Path([[G.xe, HOLD_Y], [G.xe, -G.rwy], [G.xe - 40, -G.rwy]], 28),
};

const EASE = 60; // metres used to brake or to get going
/** Minutes to walk a path that ends (and maybe starts) standing still. */
export const travel = (len: number, fromStop: boolean, v = TAXI, ease = EASE) => (len + ease * (fromStop ? 2 : 1)) / v;
/** Distance walked after `t` minutes on such a path. */
export function walked(len: number, t: number, fromStop: boolean, v = TAXI, ease = EASE): number {
  const total = travel(len, fromStop, v, ease), k = (2 * ease) / v, acc = (v * v) / (2 * ease);
  if (t <= 0) return 0;
  if (t >= total) return len;
  if (total - t < k) return len - 0.5 * acc * (total - t) ** 2;
  if (fromStop && t < k) return 0.5 * acc * t * t;
  return fromStop ? v * t - ease : v * t;
}
export const pushTime = (gate: string) => travel(pushPath(gate).length, true, PUSH, 9);

/** Aircraft on the runway: x, height and nose angle after touchdown or brake release. */
export function landing(t: number, toBay: boolean) {
  const end = rollout(toBay), a = (FLARE - TAXI) / end;
  if (t < 0) { const x = TOUCH - FLARE * t; return { x, z: Math.max(0, (x - TOUCH) * 0.062), pitch: Math.min(4, 1.5 + (x - TOUCH) * 0.02) }; }
  const x = TOUCH - (FLARE * t - 0.5 * a * t * t);
  return { x, z: 0, pitch: Math.max(0, 3 - t * 20) };
}
export const LINE = paths.lineUp.length / TAXI;
const ACC = 2450, ROT = 560;
export function takeoff(t: number) {
  const d = 0.5 * ACC * t * t + TAXI * t * 0.4, x = G.xe - 40 - d, up = Math.max(0, d - ROT);
  return { x, z: up * up * 0.00016 + up * 0.03, pitch: Math.min(11, Math.max(0, d - ROT + 90) * 0.075) };
}
