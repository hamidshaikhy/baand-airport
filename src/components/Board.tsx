'use client';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import G from '@/lib/airport';
import { onFrame } from '@/lib/frame';
import { overlap } from '@/lib/sim/advise';
import { closedAt } from '@/lib/sim/engine';
import { fits } from '@/lib/sim/ground';
import { AIRLINES, DAY_END, DAY_START } from '@/lib/sim/schedule';
import type { Flight, Track } from '@/lib/sim/types';
import { DAY, time, useBaand, useWorld, worldNow } from '@/lib/store';
import { useAct } from '@/lib/use-act';
import { useText } from '@/lib/use-text';
import { Minus, Plus } from './Icons';

const ROWS = [...G.stands].sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
const ROW = new Map(ROWS.map((s, i) => [s.id, i]));
const A = DAY_START - 40, B = DAY_END + 40;
const range = (f: Flight, T: Track): [number, number] => { const a = Math.max(A, Number.isFinite(T.on) ? T.on : T.want), b = f.std === null ? B : Number.isFinite(T.push) ? T.push : a + 60; return [a, Math.max(b, a + 6)]; };

export function Board() {
  const { d, n, at, city } = useText(), act = useAct(), o = useWorld();
  const view = useBaand((s) => s.view), log = useBaand((s) => s.log), mode = useBaand((s) => s.mode), selected = useBaand((s) => s.selected), drag = useBaand((s) => s.drag), plan = useBaand((s) => s.plan), gate = useBaand((s) => s.gate), offers = useBaand((s) => s.offers), aim = useBaand((s) => s.aim), set = useBaand((s) => s.set), select = useBaand((s) => s.select);
  const spans = useRef<{ el: HTMLElement; a: number; b: number; cut: number }[]>([]);
  const root = useRef<HTMLDivElement>(null), lanes = useRef<HTMLDivElement>(null), sheet = useRef<HTMLDivElement>(null), nowLine = useRef<HTMLDivElement>(null), ruler = useRef<HTMLDivElement>(null);
  const [ppm, setPpm] = useState(3.3), left = useRef(940), follow = useRef(true), [following, setFollowing] = useState(true), scale = useRef(ppm);
  useEffect(() => { scale.current = ppm; }, [ppm]);

  useEffect(() => onFrame((ms) => {
    if (!sheet.current || !ruler.current || !nowLine.current) return;
    const w = lanes.current?.clientWidth ?? 1000, k = scale.current, span = w / k;
    if (follow.current && !useBaand.getState().drag) { const goal = time.view - Math.min(70, span * 0.18); left.current += (goal - left.current) * (Math.abs(goal - left.current) > 400 ? 1 : 1 - Math.exp(-ms / 160)); }
    left.current = Math.max(A, Math.min(B - span, left.current));
    for (const q of spans.current) {   // names stay readable while the start of a strip is off screen
      const cut = q.a < left.current && q.b > left.current ? Math.round((left.current - q.a) * k) : 0; if (cut !== q.cut) { q.cut = cut; q.el.style.setProperty('--cut', `${cut}px`); }
    }
    const x = `translate3d(${(A - left.current) * k}px,0,0)`; sheet.current.style.transform = x; ruler.current.style.transform = x; nowLine.current.style.transform = `translate3d(${(time.view - left.current) * k}px,0,0)`;
  }), []);
  useEffect(() => { spans.current = [...sheet.current!.querySelectorAll<HTMLElement>('[data-flight]')].map((el) => { const id = el.dataset.flight!, [a, b] = range(DAY.byId.get(id)!, o.tracks.get(id)!); el.style.removeProperty('--cut'); return { el, a, b, cut: 0 }; }); }, [o, ppm]);
  const practising = useBaand((s) => s.step !== null);
  useEffect(() => { follow.current = true; setFollowing(true); }, [mode, practising]);
  const free = useCallback(() => { if (follow.current) { follow.current = false; setFollowing(false); } }, []);
  useEffect(() => {
    const el = root.current!; const wheel = (e: WheelEvent) => {
      if (e.ctrlKey) { e.preventDefault(); setPpm((p) => Math.max(1.6, Math.min(9, p * Math.exp(-e.deltaY * 0.004)))); return; }
      const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0; if (dx) { e.preventDefault(); free(); left.current += dx / scale.current; }
    };
    el.addEventListener('wheel', wheel, { passive: false }); return () => el.removeEventListener('wheel', wheel);
  }, [free]);
  // bring a flight that was picked on the map or in the list into view
  useEffect(() => {
    if (!selected) return; const T = worldNow().tracks.get(selected)!, [a, b] = range(DAY.byId.get(selected)!, T), w = (lanes.current?.clientWidth ?? 1000) / scale.current;
    if (a > left.current + w - 30 || b < left.current + 10) { free(); left.current = a - w * 0.3; }
    document.getElementById(`lane-${T.gate}`)?.scrollIntoView({ block: 'nearest' });
  }, [selected, free]);

  // ---- drag a strip to another lane
  const hold = useRef<{ id: string; x: number; y: number; on: boolean; pan: boolean; start: number } | null>(null);
  const laneAt = (y: number) => { const r = sheet.current!.getBoundingClientRect(), i = Math.floor(((y - r.top) / r.height) * ROWS.length); return i >= 0 && i < ROWS.length ? ROWS[i].id : null; };
  const down = (e: PointerEvent) => {
    if (e.button) return; const strip = (e.target as Element).closest<HTMLElement>('[data-flight]');
    hold.current = { id: strip?.dataset.flight ?? '', x: e.clientX, y: e.clientY, on: false, pan: !strip, start: left.current }; (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const h = hold.current;
    if (!h) { if (e.pointerType === 'mouse') { const id = (e.target as Element).closest<HTMLElement>('[data-flight]')?.dataset.flight ?? null; if (id !== useBaand.getState().hover) set({ hover: id }); } return; }
    if (h.pan) { if (Math.abs(e.clientX - h.x) > 4) { free(); left.current = h.start - (e.clientX - h.x) / scale.current; } return; }
    if (!h.on) {
      if (Math.hypot(e.clientX - h.x, e.clientY - h.y) < 5) return;
      if (!act.canMove(h.id)) { act.say(mode === 'live' ? d.panel.locked : d.time.readOnly); h.pan = true; h.start = left.current; return; }
      h.on = true; set({ selected: h.id, gate: null, follow: false, plan: null });
    }
    set({ drag: { id: h.id, gate: laneAt(e.clientY), x: e.clientX, y: e.clientY } });
  };
  const up = () => {
    const h = hold.current; hold.current = null; if (!h) return; const q = useBaand.getState().drag;
    if (h.on) { set({ drag: null }); if (q?.gate) act.move(h.id, q.gate); } else if (h.id) select(h.id, true);
  };
  const cancel = () => { hold.current = null; set({ drag: null }); };
  useEffect(() => { if (!drag) hold.current && (hold.current.on = false, hold.current.pan = true); }, [drag]);

  const hints = useMemo(() => {
    if (!drag) return null; const f = DAY.byId.get(drag.id)!;
    return new Map(ROWS.map((s) => [s.id, !fits(f.size, s) ? -1 : closedAt(log, s.id, time.live) > 0 ? -2 : Math.round(overlap(DAY, o, drag.id, s.id))]));
  }, [drag?.id, o, log]); // eslint-disable-line react-hooks/exhaustive-deps
  const word = (v: number) => (v === -1 ? d.board.small : v === -2 ? d.board.closed : v < 3 ? d.board.free : d.board.busy(n(v)));

  const fogs = useMemo(() => { const out: [number, number][] = []; for (const e of log) { if (e.k === 'fog') out.push([e.t, e.until]); else if (e.k === 'clear' && out.length && out.at(-1)![1] > e.t) out.at(-1)![1] = e.t; } return out; }, [log]);
  const hours = useMemo(() => Array.from({ length: 20 }, (_, i) => 300 + i * 60).filter((t) => t >= A && t <= B), []);
  const S = selected ? o.tracks.get(selected)! : null, focus = !drag && !!S && S.wait > 4 && S.on > view, blocker = focus && S!.blocker && o.tracks.get(S!.blocker)!.gate === S!.gate ? S!.blocker : null;
  const px = (t: number) => (t - A) * ppm, minute = Math.floor(view);
  const ghost = (id: string, gate: string, cls: string, name: string, label = '') => { const f = DAY.byId.get(id)!, T = o.tracks.get(id)!, a = T.want, b = f.std === null ? B : Math.max(f.std, a + 34); return <div key={cls + id} className={`ghost ${cls}`} style={{ left: px(a), width: (b - a) * ppm, top: `calc(${ROW.get(gate)} * var(--row))` }}><bdi>{name}</bdi>{label && <bdi>{label}</bdi>}</div>; };

  return (
    <section ref={root} className={drag ? 'board dragging' : 'board'} aria-label={d.board.label} dir="ltr" style={{ '--ppm': ppm } as CSSProperties}>
      <div className="corner">
        <button type="button" aria-label={d.board.zoomOut} title={d.board.zoomOut} onClick={() => setPpm((p) => Math.max(1.6, p / 1.35))}><Minus /></button>
        <button type="button" aria-label={d.board.zoomIn} title={d.board.zoomIn} onClick={() => setPpm((p) => Math.min(9, p * 1.35))}><Plus /></button>
      </div>
      <div className="ruler"><div ref={ruler} style={{ width: px(B) }}>{hours.map((t) => <span key={t} style={{ left: px(t) }}>{at(t)}</span>)}{fogs.map(([a, b]) => <i key={a} className="fogtag" style={{ left: px(a), width: (b - a) * ppm }}>{d.fog.band}</i>)}</div></div>
      <ul className="gates">
        {ROWS.map((s) => {
          const shut = closedAt(log, s.id, view) > 0, h = hints?.get(s.id);
          return <li key={s.id} id={`lane-${s.id}`} className={`${s.size === 'W' ? 'big' : ''} ${shut ? 'shut' : ''} ${h === undefined ? (offers.includes(s.id) ? 'yes' : '') : h < 0 ? 'no' : h < 3 ? 'yes' : 'busy'} ${drag?.gate === s.id || gate === s.id ? 'over' : ''}`}><button type="button" title={`${s.id}${s.size === 'W' ? `, ${d.board.wide}` : ''}${s.bridge ? '' : `, ${d.board.bus}`}. ${d.board.gateTip}`} aria-pressed={gate === s.id} onClick={() => { const same = gate === s.id; select(null); set({ gate: same ? null : s.id }); }}>{s.id}</button></li>;
        })}
      </ul>
      <div ref={lanes} className="lanes" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onPointerLeave={() => set({ hover: null })}>
        <div ref={sheet} className="sheet" style={{ width: px(B) }}>
          {ROWS.map((s, i) => { const h = hints?.get(s.id); return <div key={s.id} className={`lane ${s.size === 'W' ? 'big' : ''} ${i && ROWS[i - 1].id[0] !== s.id[0] ? 'edge' : ''} ${h === undefined ? (offers.includes(s.id) ? 'yes' : '') : h < 0 ? 'no' : h < 3 ? 'yes' : ''}`} style={{ top: `calc(${i} * var(--row))` }} />; })}
          {hours.map((t) => <div key={t} className="hour" style={{ left: px(t) }} />)}
          {fogs.map(([a, b]) => <div key={a} className="fogband" style={{ left: px(a), width: (b - a) * ppm }} />)}
          {log.map((e, i) => e.k === 'close' && e.until > e.t && log.findLastIndex((q) => q.k === 'close' && q.g === e.g) === i ? <div key={`c${i}`} className="closed" style={{ left: px(e.t), width: (e.until - e.t) * ppm, top: `calc(${ROW.get(e.g)} * var(--row))` }}>{d.board.closed}</div> : null)}
          {DAY.flights.map((f) => {
            const T = o.tracks.get(f.id)!, [a, b] = range(f, T), wait = T.wait > 2 && T.on > T.want;
            return <Strip key={f.id} id={f.id} row={ROW.get(T.gate)!} x={px(a)} w={(b - a) * ppm} wait={wait ? Math.min((T.on - T.want) * ppm, 2400) : 0} minutes={wait && Number.isFinite(T.wait) ? d.board.waits(n(T.wait)) : ''} over={f.std !== null && T.push - f.std > 4 ? (T.push - Math.max(f.std, a)) * ppm : 0}
              state={minute >= T.push ? 'done' : minute >= T.on ? 'here' : 'next'} hot={T.wait > 4 && T.on > view} picked={selected === f.id} lifted={drag?.id === f.id} colour={AIRLINES[f.airline].colour} faded={focus && f.id !== selected && f.id !== blocker} blocks={f.id === blocker} name={city(f.from)} place={f.std === null ? '' : city(f.to)} code={minute >= T.on ? f.dep : f.arr} label={`${city(f.from)}${f.std === null ? '' : ` → ${city(f.to)}`}, ${f.arr}, ${T.gate}, ${at(a)} – ${f.std === null ? '' : at(b)}`} />;
          })}
          {plan?.moves.map((m) => ghost(m.f, m.to, 'planned', city(DAY.byId.get(m.f)!.from)))}
          {drag?.gate && ghost(drag.id, drag.gate, (hints?.get(drag.gate) ?? 0) < 0 || (hints?.get(drag.gate) ?? 0) >= 3 ? 'bad' : 'good', city(DAY.byId.get(drag.id)!.from), word(hints?.get(drag.gate) ?? 0))}
          {!drag && aim && selected && ghost(selected, aim, offers.includes(aim) ? 'good' : 'planned', city(DAY.byId.get(selected)!.from))}
        </div>
        <div ref={nowLine} className="nowline"><span>{at(view)}</span></div>
      </div>
      {!following && <button type="button" className="tonow" onClick={() => { follow.current = true; setFollowing(true); }}>{d.board.now}</button>}
    </section>
  );
}

interface StripProps { id: string; row: number; x: number; w: number; wait: number; minutes: string; over: number; state: string; hot: boolean; picked: boolean; faded: boolean; blocks: boolean; lifted: boolean; colour: string; name: string; place: string; code: string; label: string }
const Strip = memo(function Strip(p: StripProps) {
  return (
    <div data-flight={p.id} role="button" tabIndex={p.picked ? 0 : -1} aria-label={p.label} aria-pressed={p.picked} className={`strip ${p.state}${p.hot ? ' hot' : ''}${p.picked ? ' picked' : ''}${p.lifted ? ' lifted' : ''}${p.faded ? ' faded' : ''}${p.blocks ? ' blocks' : ''}`} style={{ left: p.x, width: p.w, top: `calc(${p.row} * var(--row))`, '--c': p.colour } as CSSProperties}>
      {p.wait > 0 && <span className="waiting" style={{ width: p.wait }}>{p.wait > 74 ? <bdi>{p.minutes}</bdi> : null}</span>}
      <span className="in"><b><bdi>{p.name}</bdi></b>{p.place && p.w > 112 && <span className="to">→ <bdi>{p.place}</bdi></span>}{p.w > 215 && <bdi className="code">{p.code}</bdi>}{p.over > 3 && <i style={{ width: Math.min(p.over, p.w - 5) }} />}</span>
    </div>
  );
});
