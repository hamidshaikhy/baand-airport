'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
import { AIRLINES } from '@/lib/sim/schedule';
import { DAY, useBaand, useWorld } from '@/lib/store';
import { useAct } from '@/lib/use-act';
import { useText } from '@/lib/use-text';

/** What is this aircraft? Follows the mouse over the map and over the gate plan. */
export function Tip() {
  const { d, n, at, city } = useText(), id = useBaand((s) => s.hover), drag = useBaand((s) => s.drag), view = useBaand((s) => s.view), o = useWorld(), act = useAct(), ref = useRef<HTMLDivElement>(null), spot = useRef({ x: 0, y: 0 });
  const place = () => { const el = ref.current; if (!el) return; const { x, y } = spot.current, w = el.offsetWidth, h = el.offsetHeight; el.style.transform = `translate(${Math.max(8, Math.min(innerWidth - w - 8, x + 16))}px,${y + 20 + h > innerHeight - 8 ? y - h - 14 : y + 20}px)`; };
  useEffect(() => { const move = (e: PointerEvent) => { spot.current = { x: e.clientX, y: e.clientY }; place(); }; window.addEventListener('pointermove', move); return () => window.removeEventListener('pointermove', move); }, []);
  useEffect(place);
  if (!id || drag) return null;
  const f = DAY.byId.get(id)!, T = o.tracks.get(id)!, out = view >= T.on, wait = T.wait > 4 && !out && Number.isFinite(T.wait), late = f.std !== null && Number.isFinite(T.push) ? T.push - f.std : 0;
  return (
    <div ref={ref} className="tip" aria-hidden="true" style={{ '--c': AIRLINES[f.airline].colour } as CSSProperties}>
      <p><b>{d.plane.from(city(f.from))}</b> <bdi className="soft">{out ? f.dep : f.arr}</bdi></p>
      <p>{f.std === null ? d.tip.stays(city(f.from)) : d.tip.route(city(f.from), city(f.to))}</p>
      <p>{f.std === null ? d.tip.from(T.gate, at(T.on)) : f.sta === null ? d.tip.until(T.gate, at(T.push)) : d.tip.gate(T.gate, at(T.on), at(T.push))}</p>
      {wait && <p className="red">{d.tip.waits(n(T.wait))}</p>}
      {late > 4 && <p className="amber">{d.tip.late(n(late))}</p>}
      {act.canMove(id) && <p className="soft">{d.tip.drag}</p>}
    </div>
  );
}
