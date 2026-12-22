import G from '../airport.ts';
import type { Day, Flight } from './types.ts';

export interface Airline { code: string; en: string; fa: string; colour: string }
/** All airlines are invented. */
export const AIRLINES: Airline[] = [
  { code: 'SRV', en: 'Sarv Air', fa: 'سرو ایر', colour: '#1c7a52' },
  { code: 'NDA', en: 'Norda', fa: 'نوردا', colour: '#1f57b0' },
  { code: 'KSL', en: 'Kestrel', fa: 'کسترل', colour: '#c9501f' },
  { code: 'ORL', en: 'Oriole', fa: 'اوریول', colour: '#e2a100' },
  { code: 'HLN', en: 'Halcyon', fa: 'هالسیون', colour: '#12909b' },
  { code: 'MRA', en: 'Mira', fa: 'میرا', colour: '#96275f' },
];
export const CITIES: { en: string; fa: string; far?: boolean }[] = [
  { en: 'Istanbul', fa: 'استانبول' }, { en: 'Dubai', fa: 'دبی' }, { en: 'Doha', fa: 'دوحه' }, { en: 'Muscat', fa: 'مسقط' }, { en: 'Tehran', fa: 'تهران' }, { en: 'Shiraz', fa: 'شیراز' },
  { en: 'Athens', fa: 'آتن' }, { en: 'Tbilisi', fa: 'تفلیس' }, { en: 'Cairo', fa: 'قاهره' }, { en: 'Vienna', fa: 'وین' }, { en: 'Rome', fa: 'رم' }, { en: 'Berlin', fa: 'برلین' }, { en: 'Milan', fa: 'میلان' },
  { en: 'Mumbai', fa: 'بمبئی' }, { en: 'Delhi', fa: 'دهلی' }, { en: 'Yerevan', fa: 'ایروان' }, { en: 'Baku', fa: 'باکو' }, { en: 'Warsaw', fa: 'ورشو' }, { en: 'Zurich', fa: 'زوریخ' }, { en: 'Madrid', fa: 'مادرید' },
  { en: 'Paris', fa: 'پاریس', far: true }, { en: 'London', fa: 'لندن', far: true }, { en: 'Tokyo', fa: 'توکیو', far: true }, { en: 'Seoul', fa: 'سئول', far: true }, { en: 'Bangkok', fa: 'بانکوک', far: true },
  { en: 'Singapore', fa: 'سنگاپور', far: true }, { en: 'Nairobi', fa: 'نایروبی', far: true }, { en: 'Toronto', fa: 'تورنتو', far: true }, { en: 'Frankfurt', fa: 'فرانکفورت', far: true }, { en: 'Amsterdam', fa: 'آمستردام', far: true },
];

export const DAY_START = 330, DAY_END = 1440; // 05:30 to midnight

/** Small seeded generator, so everyone sees the same day. */
export function random(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** How busy the hour is, 0 to 1: a morning peak, a calm noon and a long evening peak. */
const demand = (t: number) => Math.min(1, 0.35 + 0.65 * Math.exp(-(((t - 510) / 95) ** 2)) + 0.95 * Math.exp(-(((t - 1095) / 170) ** 2)));

export function makeDay(seed = 600): Day {
  const r = random(seed), between = (a: number, b: number) => a + (b - a) * r(), flights: Flight[] = [];
  const numbers = new Set<string>();
  const number = (al: number) => { for (;;) { const c = `${AIRLINES[al].code} ${100 + Math.floor(r() * 880)}`; if (!numbers.has(c)) { numbers.add(c); return c; } } };
  const near = CITIES.map((c, i) => (c.far ? -1 : i)).filter((i) => i >= 0), far = CITIES.map((c, i) => (c.far ? i : -1)).filter((i) => i >= 0);
  const pick = (a: number[]) => a[Math.floor(r() * a.length)];
  const landings: number[] = [];

  for (const s of [...G.stands].sort((a, b) => a.x - b.x)) {
    const wide = s.size === 'W'; let t = DAY_START - 60, first = true;
    for (;;) {
      const al = r() < 0.34 ? 0 : 1 + Math.floor(r() * 5), pool = wide ? far : near, from = pick(pool); let to = pick(pool); r();
      if (to === from) to = pool[(pool.indexOf(from) + 1) % pool.length]; // we are a stop on the way: in from one city, out to another, home at the end
      const f: Flight = { id: '', airline: al, arr: number(al), dep: number(al), from, to, size: s.size, sta: null, std: null, pax: Math.round(wide ? between(196, 268) : between(118, 180)), gate: s.id, late: 0, lateKnown: 0 };
      if (first) { f.sta = null; f.std = Math.round(between(DAY_START + 20, DAY_START + (wide ? 190 : 150))); first = false; }
      else {
        let sta = Math.round(t + 8 + between(2, 9) + (1 - demand(t)) * between(16, 62));
        for (let tries = 0; tries < 12 && landings.some((q) => Math.abs(q - sta) < 2.2); tries++) sta += 1; // keep arrivals apart
        if (sta > DAY_END - 16) break;
        landings.push(sta); f.sta = sta;
        const stay = Math.round(wide ? between(80, 106) : between(47, 65)); f.std = sta + stay > DAY_END - 24 ? null : sta + stay;
        // Some flights are late, and the tower hears about it half an hour or more before they land.
        if (r() < 0.13 && f.std !== null && sta > 1078) { f.late = Math.round(between(18, 40)); f.lateKnown = sta - Math.round(between(32, 56)); }
      }
      flights.push(f); if (f.std === null) break; t = f.std;
    }
  }
  flights.sort((a, b) => (a.sta ?? a.std! - 400) - (b.sta ?? b.std! - 400));
  flights.forEach((f, i) => { f.id = `f${i + 1}`; });
  return { flights, byId: new Map(flights.map((f) => [f.id, f])) };
}
