'use client';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import G from '@/lib/airport';
import { onFrame, setClock } from '@/lib/frame';
import type { Lang } from '@/lib/i18n';
import { overlap } from '@/lib/sim/advise';
import { closedAt } from '@/lib/sim/engine';
import { fits } from '@/lib/sim/ground';
import { advance, DAY, OPEN, time, undoable, useBaand, worldNow } from '@/lib/store';
import { useAct } from '@/lib/use-act';
import { LangContext, useText } from '@/lib/use-text';
import { Board } from './Board';
import { Header, useNumbers } from './Header';
import { Coach, HelpCard, IntroCard } from './Guide';
import { Undo } from './Icons';
import { map, MapStage } from './MapStage';
import { Panel } from './Panel';
import { Tip } from './Tip';
import { Transport } from './Transport';

export function App({ lang }: { lang: Lang }) { return <LangContext value={lang}><Room /></LangContext>; }

function Room() {
  const { d } = useText(), root = useRef<HTMLDivElement>(null), [split, setSplit] = useState<number | null>(null);
  useEffect(() => { setClock(advance); return onFrame(() => {}); }, []);
  const resize = useCallback((y: number) => { const r = root.current!.getBoundingClientRect(); setSplit(Math.max(150, Math.min(r.height - 260, r.bottom - y - 54))); }, []);
  useKeys(); useNews();
  return (
    <div ref={root} className="room" style={split ? ({ '--board': `${split}px` } as CSSProperties) : undefined}>
      <Header />
      <main><MapStage /><Panel /><Away /><Toast /></main>
      <Transport onResize={resize} />
      <Key />
      <Board />
      <Tip /><Coach /><IntroCard /><HelpCard /><EndCard />
    </div>
  );
}

/** What the colours of the gate plan mean. */
function Key() {
  const { d } = useText();
  return <div className="key"><p>{d.board.hint}</p><ul>{(['next', 'here', 'done', 'late', 'wait'] as const).map((k) => <li key={k}><i className={k} />{d.board.key[k]}</li>)}</ul></div>;
}

/** Nothing can be changed in the past or the forecast, so say where we are and offer the way back. */
function Away() {
  const { d, at } = useText(), mode = useBaand((s) => s.mode), view = useBaand((s) => s.view), toLive = useBaand((s) => s.toLive);
  return mode === 'live' ? null : <p className="away"><span>{mode === 'replay' ? d.time.past(at(view)) : d.time.future(at(view))}</span><button type="button" onClick={toLive}>{d.time.live}</button></p>;
}

/** Tells the person about new delays, the way a tower would hear about them. */
function useNews() {
  const now = useBaand((s) => s.now), act = useAct(), { d, n, city } = useText(), last = useRef(OPEN);
  useEffect(() => { if (now < last.current) last.current = now; for (const f of DAY.flights) if (f.late && f.lateKnown > last.current && f.lateKnown <= now) act.say(d.say.late(city(f.from), n(f.late))); last.current = now; }, [now, act, d, n, city]);
}

function useKeys() {
  const act = useAct();
  useEffect(() => {
    let tabbed = false; // did the person reach this button with the keyboard?
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Tab') tabbed = true;
      const s = useBaand.getState(), el = e.target as HTMLElement, typing = el.matches('input,select,textarea'), button = el.matches('button,a');
      if (s.intro) return;
      if (e.key === 'Escape') { if (s.drag) s.set({ drag: null }); else if (s.help) s.set({ help: false }); else if (s.step !== null) s.endTour(); else if (s.plan) s.set({ plan: null }); else s.select(null); return; }
      if (s.help) return;
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); act.undo(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space' && !(button && tabbed)) { e.preventDefault(); s.set({ playing: !s.playing }); return; }
      if (typing) return;
      if (e.code === 'KeyF') act.fog(); else if (e.code === 'KeyL') s.toLive(); else if (e.code === 'KeyP') s.suggest(); else if (e.key === '+' || e.key === '=') map.view?.zoom(1.4); else if (e.key === '-') map.view?.zoom(1 / 1.4);
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault(); const o = worldNow(), list = DAY.flights.filter((f) => o.tracks.get(f.id)!.push > time.view).sort((a, b) => o.tracks.get(a.id)!.want - o.tracks.get(b.id)!.want), i = list.findIndex((f) => f.id === s.selected), step = e.key === 'ArrowRight' ? 1 : -1, first = list.findIndex((f) => o.tracks.get(f.id)!.want > time.view);
        const next = list[i < 0 ? Math.max(0, first) : Math.max(0, Math.min(list.length - 1, i + step))]; if (next) s.select(next.id, true);
      } else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && s.selected) {
        e.preventDefault(); if (!act.canMove(s.selected)) { act.move(s.selected, ''); return; }
        const o = worldNow(), f = DAY.byId.get(s.selected)!, rows = [...G.stands].sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true })), i = rows.findIndex((r) => r.id === o.tracks.get(f.id)!.gate), step = e.key === 'ArrowDown' ? 1 : -1;
        for (let k = 1; k < rows.length; k++) { const r = rows[(i + step * k + rows.length * 2) % rows.length]; if (fits(f.size, r) && closedAt(s.log, r.id, time.live) < 0 && overlap(DAY, o, f.id, r.id) < 3) { act.move(f.id, r.id); break; } }
      }
    };
    // after a mouse click the button lets go, so Space keeps meaning play and pause
    const mouse = () => { tabbed = false; };
    const click = (e: MouseEvent) => { if (e.detail > 0 && (e.target as Element).closest('.room button') && !(e.target as Element).closest('dialog')) (document.activeElement as HTMLElement | null)?.blur(); };
    window.addEventListener('keydown', key); window.addEventListener('click', click); window.addEventListener('pointerdown', mouse); return () => { window.removeEventListener('pointerdown', mouse); window.removeEventListener('keydown', key); window.removeEventListener('click', click); };
  }, [act]);
}

function Toast() {
  const { d } = useText(), notice = useBaand((s) => s.notice), log = useBaand((s) => s.log), set = useBaand((s) => s.set), act = useAct();
  useEffect(() => { if (!notice) return; const t = setTimeout(() => set({ notice: null }), notice.undo ? 7000 : 5200); return () => clearTimeout(t); }, [notice, set]);
  return <div className="toast" role="status">{notice && <p key={notice.id}><span>{notice.text}</span>{notice.undo && undoable(log) && <button type="button" onClick={act.undo}><Undo />{d.undo}</button>}</p>}</div>;
}

function EndCard() {
  const { d, n, pct } = useText(), ended = useBaand((s) => s.ended), restart = useBaand((s) => s.restart), set = useBaand((s) => s.set), x = useNumbers(), ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const q = ref.current!; if (ended && !q.open) q.showModal(); if (!ended && q.open) q.close(); }, [ended]);
  let left = 0, good = 0; if (ended) { const o = worldNow(); for (const f of DAY.flights) if (f.std !== null) { left++; if (o.tracks.get(f.id)!.push - f.std <= 15) good++; } }
  return <dialog ref={ref} className="help end" onClose={() => set({ ended: false })}><div><h2>{d.end.title}</h2><p>{d.end.text(pct(left ? (100 * good) / left : 100), n(x.saved))}</p><button type="button" className="go" onClick={restart}>{d.end.again}</button></div></dialog>;
}
