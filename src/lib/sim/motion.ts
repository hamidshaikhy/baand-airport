import G from '../airport.ts';
import { AIR, GAP, LINE, PUSH, TAXI, landing, paths, pushTime, rollout, takeoff, travel, walked } from './ground.ts';
import type { Outcome, Track } from './types.ts';

export type Phase = 'inbound' | 'landing' | 'taxi-in' | 'bay' | 'gate' | 'push' | 'taxi-out' | 'queue' | 'takeoff' | 'gone';
export interface Pose { x: number; y: number; z: number; a: number; pitch: number; phase: Phase; v: number }

export function phaseAt(T: Track, t: number): Phase {
  if (t < T.down - AIR) return 'inbound';
  if (t < T.down + rollout(T.bay >= 0)) return 'landing';
  if (t < T.dock) return T.bay >= 0 && t > T.down + rollout(true) + travel(paths.bayIn(T.runway, T.bay).length, false) ? 'bay' : 'taxi-in';
  if (t < T.on) return 'taxi-in';
  if (t < T.push) return 'gate';
  if (t < T.roll) return 'push';
  if (t < T.off) return t < T.hold - 0.12 ? 'taxi-out' : 'queue';
  return t < T.off + 1.6 ? 'takeoff' : 'gone';
}

/** Metres left to the runway hold. Behind another aircraft it keeps a gap and follows with a short reaction time. */
function toHold(o: Outcome, T: Track, t: number, depth = 0): number {
  const len = paths.out(T.gate).length;
  if (t > T.off) return -(t - T.off) * TAXI;
  let d = len - walked(len, t - T.roll, true);
  const lead = T.ahead ? o.tracks.get(T.ahead)! : null;
  if (lead && depth < 9 && t - 0.1 < lead.off + 0.6 && lead.roll < t) d = Math.max(d, Math.min(len, toHold(o, lead, t - 0.1, depth + 1) + GAP));
  return d;
}

/** Where an aircraft is at minute `t`, or null while it is out of sight. A pure function, so time can run either way. */
export function pose(o: Outcome, T: Track, t: number): Pose | null {
  const phase = phaseAt(T, t), on = (s: { x: number; y: number; a: number }, v = 0): Pose => ({ ...s, z: 0, pitch: 0, phase, v });
  switch (phase) {
    case 'inbound': case 'gone': return null;
    case 'landing': { const l = landing(t - T.down, T.bay >= 0); return { x: l.x, y: T.runway * G.rwy, z: l.z, a: Math.PI, pitch: l.pitch, phase, v: 1 }; }
    case 'taxi-in': case 'bay': {
      if (T.bay >= 0 && t < T.dock) { const p = paths.bayIn(T.runway, T.bay); return on(p.at(walked(p.length, t - T.down - rollout(true), false)), phase === 'bay' ? 0 : 1); }
      const p = T.bay >= 0 ? paths.bayOut(T.bay, T.gate) : paths.in(T.runway, T.gate);
      return on(p.at(walked(p.length, t - T.dock, T.bay >= 0)), 1);
    }
    case 'gate': { const p = paths.push(T.gate).at(0); return on({ ...p, a: p.a + Math.PI }); }
    case 'push': { const p = paths.push(T.gate), s = p.at(walked(p.length, t - T.push, true, PUSH, 9)); return on({ ...s, a: s.a + Math.PI }, t < T.push + pushTime(T.gate) ? 0.3 : 0); }
    case 'taxi-out': case 'queue': { const p = paths.out(T.gate); return on(p.at(p.length - toHold(o, T, t)), 1); }
    case 'takeoff': {
      const d = t - T.off; if (d < LINE) return on(paths.lineUp.at(d * TAXI), 1);
      const k = takeoff(d - LINE); return { x: k.x, y: -G.rwy, z: k.z, a: Math.PI, pitch: k.pitch, phase, v: 2 };
    }
  }
}
