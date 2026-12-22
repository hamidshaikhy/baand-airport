export const HOURS = ['night', 'dawn', 'day', 'gold', 'dusk'] as const;
export type Hour = (typeof HOURS)[number];

/** When each render is fully on. Between two marks they cross-fade. */
const MARKS: [number, Hour][] = [[0, 'night'], [335, 'night'], [385, 'dawn'], [430, 'dawn'], [560, 'day'], [905, 'day'], [990, 'gold'], [1050, 'gold'], [1112, 'dusk'], [1130, 'dusk'], [1182, 'night'], [1500, 'night']];
export interface Mix { a: Hour; b: Hour; k: number; dark: number }
export function light(t: number): Mix {
  let i = 0; while (i < MARKS.length - 2 && t >= MARKS[i + 1][0]) i++;
  const [ta, a] = MARKS[i], [tb, b] = MARKS[i + 1], q = Math.max(0, Math.min(1, (t - ta) / (tb - ta))), k = a === b ? 0 : q * q * (3 - 2 * q);
  const n = (h: Hour) => (h === 'night' ? 1 : h === 'dusk' ? 0.5 : h === 'dawn' ? 0.12 : 0);
  return { a, b, k, dark: n(a) * (1 - k) + n(b) * k };
}
/** Direction and height of the sun in each render, for shadows of aircraft in the air. */
export const SUN: Record<Hour, [number, number]> = { dawn: [102, 17], day: [222, 50], gold: [250, 22], dusk: [284, 14], night: [215, 46] };
