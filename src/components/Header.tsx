'use client';
import Link from 'next/link';
import { useMemo } from 'react';
import { fogAt } from '@/lib/sim/engine';
import { DAY, saved, useBaand, useWorld } from '@/lib/store';
import { useText } from '@/lib/use-text';
import { useAct } from '@/lib/use-act';
import { Fog, Help, Plane } from './Icons';

export function useNumbers() {
  const o = useWorld(), view = useBaand((s) => s.view), log = useBaand((s) => s.log), now = useBaand((s) => s.now);
  return useMemo(() => {
    let left = 0, good = 0, ground = 0;
    for (const f of DAY.flights) { const T = o.tracks.get(f.id)!; if (T.down <= view && T.off > view) ground++; if (f.std !== null && f.std > view - 150 && f.std < view + 180) { left++; if (T.push - f.std <= 15) good++; } }
    return { onTime: left ? (100 * good) / left : 100, ground, conflicts: o.conflicts.filter((id) => { const T = o.tracks.get(id)!; return T.on > view && T.want < view + 260; }), saved: saved(log, now) };
  }, [o, view, log, now]);
}

export function Header() {
  const { d, n, pct, at, lang } = useText(), view = useBaand((s) => s.view), mode = useBaand((s) => s.mode), log = useBaand((s) => s.log), set = useBaand((s) => s.set), act = useAct(), x = useNumbers();
  const fog = fogAt(log, view), other = lang === 'en' ? 'fa' : 'en';
  return (
    <header className="sign">
      <h1><span className="mark"><Plane s={20} turn={90} /></span><b>{d.name}</b><span lang={other} className="alt">{d.other}</span></h1>
      <p className="place">{d.airport}</p>
      <p className="now"><time>{at(view)}</time><span className={`mode ${mode}`}>{mode === 'live' ? d.time.liveNow : d.time[mode]}</span></p>
      <dl>
        <div title={d.stats.onTimeTip}><dt>{d.stats.onTime}</dt><dd>{pct(x.onTime)}</dd></div>
        <div title={d.stats.conflictsTip} className={x.conflicts.length ? 'bad' : ''}><dt>{d.stats.conflicts}</dt><dd>{n(x.conflicts.length)}</dd></div>
        <div title={d.stats.groundTip} className="wide"><dt>{d.stats.ground}</dt><dd>{n(x.ground)}</dd></div>
        <div title={d.stats.savedTip} className="wide"><dt>{d.stats.saved}</dt><dd>{d.stats.min(n(x.saved))}</dd></div>
      </dl>
      <div className="tools">
        <button type="button" className={fog ? 'fog on' : 'fog'} aria-pressed={!!fog} title={fog ? undefined : d.fog.tip} disabled={mode !== 'live'} onClick={act.fog}><Fog />{fog ? d.fog.off : d.fog.on}</button>
        <Link href={`/${other}/`} lang={other} aria-label={d.langLabel} className="lang" onClick={() => { try { localStorage.setItem('baand-lang', other); } catch { /* private mode */ } }}>{d.lang}</Link>
        <button type="button" className="icon" aria-label={d.help} title={d.help} onClick={() => set({ help: true })}><Help /></button>
      </div>
    </header>
  );
}
