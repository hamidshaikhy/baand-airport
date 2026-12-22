'use client';
import { createContext, use, useMemo } from 'react';
import { AIRLINES, CITIES } from './sim/schedule';
import { clock, DICT, digits, type Lang } from './i18n';

export const LangContext = createContext<Lang>('en');
export function useText() {
  const lang = use(LangContext);
  return useMemo(() => ({
    lang, d: DICT[lang],
    n: (x: number) => digits(Math.round(x), lang),
    pct: (x: number) => (lang === 'fa' ? `${digits(Math.round(x), lang)}٪` : `${Math.round(x)}%`),
    at: (t: number) => (Number.isFinite(t) ? clock(t, lang) : '–'),
    city: (i: number) => CITIES[i][lang],
    line: (i: number) => AIRLINES[i][lang],
  }), [lang]);
}
