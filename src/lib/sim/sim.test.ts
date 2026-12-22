import assert from 'node:assert/strict';
import { test } from 'node:test';
import G from '../airport.ts';
import { options, solve } from './advise.ts';
import { simulate, TURN } from './engine.ts';
import { fits, stand } from './ground.ts';
import { pose } from './motion.ts';
import { DAY_END, DAY_START, makeDay } from './schedule.ts';
import type { Entry, Outcome } from './types.ts';

const day = makeDay();
const foggy: Entry[] = [{ t: 1010, k: 'fog', until: 1100 }];
const tight: Entry[] = [{ t: 1020, k: 'fog', until: 1110 }, { t: 1030, k: 'close', g: 'A4', until: 1090 }, { t: 1031, k: 'close', g: 'B2', until: 1091 }];
const cases: [string, Entry[]][] = [['a normal day', []], ['fog', foggy], ['fog and two closed gates', tight]];

/** Every pair of aircraft on the ground, sampled every three seconds of the day. */
function closest(o: Outcome) {
  let best = 1e9, where = '';
  const all = [...o.tracks.values()];
  for (let t = DAY_START; t < DAY_END; t += 0.05) {
    const on = all.filter((T) => t > T.down - 1 && t < T.off + 2).map((T) => ({ T, p: pose(o, T, t) })).filter((q) => q.p && q.p.z < 4);
    for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
      const a = on[i].p!, b = on[j].p!; if (a.phase === 'gate' && b.phase === 'gate') continue;
      const d = Math.hypot(a.x - b.x, a.y - b.y); if (d < best) { best = d; where = `${on[i].T.id} ${a.phase} / ${on[j].T.id} ${b.phase} at ${t.toFixed(1)}`; }
    }
  }
  return { best, where };
}

for (const [name, log] of cases) {
  const o = simulate(day, log, DAY_END), all = [...o.tracks.values()];
  test(`${name}: one aircraft per gate`, () => {
    for (const s of G.stands) {
      const at = all.filter((T) => T.gate === s.id && Number.isFinite(T.on)).sort((a, b) => a.on - b.on);
      for (let i = 1; i < at.length; i++) assert.ok(at[i].on >= at[i - 1].push, `${at[i].id} reaches ${s.id} before ${at[i - 1].id} has left`);
    }
  });
  test(`${name}: aircraft fit their gate and turnarounds are never too short`, () => {
    for (const T of all) { const f = day.byId.get(T.id)!; assert.ok(fits(f.size, stand(T.gate))); if (f.sta !== null && Number.isFinite(T.push)) assert.ok(T.push - T.on >= TURN[f.size] - 1e-6); }
  });
  test(`${name}: runway spacing holds`, () => {
    const use = all.flatMap((T) => [...(Number.isFinite(T.down) && T.down > 0 ? [{ t: T.down, r: T.runway }] : []), ...(Number.isFinite(T.off) ? [{ t: T.off, r: -1 }] : [])]).sort((a, b) => a.t - b.t);
    for (const r of [1, -1]) { const q = use.filter((x) => x.r === r); for (let i = 1; i < q.length; i++) assert.ok(q[i].t - q[i - 1].t > 1.05, `gap of ${q[i].t - q[i - 1].t} at ${q[i].t}`); }
  });
  test(`${name}: nobody touches on the ground`, () => { const c = closest(o); assert.ok(c.best > 30, `${c.best.toFixed(1)} m: ${c.where}`); });
}

test('every flight goes on to another city', () => { for (const f of day.flights) assert.notEqual(f.from, f.to, f.id); });
test('the same log always gives the same day', () => {
  const a = simulate(day, tight, 1200), b = simulate(day, tight, 1200);
  assert.deepEqual([...a.tracks.values()], [...b.tracks.values()]);
});
test('a change never rewrites the past', () => {
  const before = simulate(day, foggy, 1060), id = before.conflicts.find((c) => before.tracks.get(c)!.dock > 1060)!, to = options(day, foggy, id, 1060)[0].gate;
  const after = simulate(day, [...foggy, { t: 1060, k: 'move', f: id, g: to }], 1060);
  for (const T of before.tracks.values()) for (const k of ['down', 'dock', 'on', 'push', 'off'] as const) if (T[k] < 1060) assert.equal(after.tracks.get(T.id)![k], T[k], `${T.id} ${k}`);
});
test('the suggested plan helps', () => {
  for (const t of [1012, 1030, 1050]) { const log: Entry[] = [{ t: t - 1, k: 'fog', until: t + 89 }], fix = solve(day, log, t); assert.ok(fix.after <= fix.before); assert.ok(fix.saved >= 0);
    const o = simulate(day, [...log, ...fix.moves.map((m) => ({ t, k: 'move', f: m.f, g: m.to }) as Entry)], t); assert.equal(o.conflicts.length, fix.after, 'applying the plan gives what it promised');
    for (const m of fix.moves) assert.ok(fits(day.byId.get(m.f)!.size, stand(m.to))); }
});
