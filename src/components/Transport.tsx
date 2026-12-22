'use client';
import { useMemo, useRef } from 'react';
import { DAY_END, DAY_START } from '@/lib/sim/schedule';
import { DAY, SPEEDS, useBaand, useWorld } from '@/lib/store';
import { useText } from '@/lib/use-text';
import { Pause, Play } from './Icons';

const SPAN = DAY_END - DAY_START, pos = (t: number) => `${((t - DAY_START) / SPAN) * 100}%`;
/** Play, speed and the day bar. The hills show how many gates are taken; the bar can be dragged through the whole day. */
export function Transport({ onResize }: { onResize: (y: number) => void }) {
  const { d, n, at } = useText(), playing = useBaand((s) => s.playing), speed = useBaand((s) => s.speed), view = useBaand((s) => s.view), now = useBaand((s) => s.now), log = useBaand((s) => s.log), set = useBaand((s) => s.set), seek = useBaand((s) => s.seek), o = useWorld(), grip = useRef(false);
  const hill = useMemo(() => { const p: string[] = []; for (let t = DAY_START; t <= DAY_END; t += 10) { let c = 0; for (const f of DAY.flights) { const T = o.tracks.get(f.id)!; if (T.on <= t && T.push > t) c++; } p.push(`${(((t - DAY_START) / SPAN) * 1000).toFixed(1)},${(30 - (c / 22) * 28).toFixed(1)}`); } return `M0,30 L${p.join(' L')} L1000,30 Z`; }, [o]);
  return (
    <div className="transport">
      <div className="grip" onPointerDown={(e) => { grip.current = true; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => grip.current && onResize(e.clientY)} onPointerUp={() => (grip.current = false)} />
      <button type="button" className="play" aria-label={playing ? d.time.pause : d.time.play} title={playing ? d.time.pause : d.time.play} onClick={() => set({ playing: !playing })}>{playing ? <Pause /> : <Play />}</button>
      <span className="name" aria-hidden="true">{d.time.speed}</span>
      <div className="speeds" role="group" aria-label={d.time.speed}>{SPEEDS.map((s) => <button key={s} type="button" aria-pressed={speed === s} title={d.time.speedTip(n(s))} onClick={() => set({ speed: s, playing: true })}><span dir="ltr">{n(s)}×</span></button>)}</div>
      <span className="name" aria-hidden="true">{d.time.day}</span>
      <div className="day" dir="ltr" title={d.time.dayTip}>
        <svg viewBox="0 0 1000 30" preserveAspectRatio="none" aria-hidden="true"><path d={hill} /></svg>
        <span className="past" style={{ width: pos(now) }} />
        {log.map((e, i) => e.k === 'fog' ? <span key={i} className="f" style={{ left: pos(e.t), width: `${((Math.min(DAY_END, log.slice(i + 1).find((q) => q.k === 'clear')?.t ?? e.until, e.until) - e.t) / SPAN) * 100}%` }} /> : e.k === 'move' ? <span key={i} className="m" style={{ left: pos(e.t) }} /> : null)}
        {[360, 540, 720, 900, 1080, 1260].map((t) => <span key={t} className="h" style={{ left: pos(t) }}>{at(t)}</span>)}
        <input type="range" min={DAY_START} max={DAY_END} step={1} value={Math.round(view)} aria-label={d.time.day} aria-valuetext={at(view)} onChange={(e) => seek(Number(e.target.value))} style={{ '--p': pos(view) } as React.CSSProperties} />
      </div>
    </div>
  );
}
