'use client';
import { useEffect, useRef, type PointerEvent } from 'react';
import G from '@/lib/airport';
import { calm, onFrame } from '@/lib/frame';
import { HOURS, light, type Hour } from '@/lib/map/light';
import { src } from '@/lib/map/sprites';
import { MapView } from '@/lib/map/view';
import { time, useBaand } from '@/lib/store';
import { useAct } from '@/lib/use-act';
import { useText } from '@/lib/use-text';
import { Fit, Minus, Plus } from './Icons';

const W = G.x1 - G.x0, H = (G.y1 - G.y0) * Math.sin((G.el * Math.PI) / 180);
export const map: { view: MapView | null } = { view: null };

export function MapStage() {
  const { d, city, lang } = useText(), act = useAct(), set = useBaand((s) => s.set), ready = useBaand((s) => s.ready);
  const root = useRef<HTMLDivElement>(null), base = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), drag = useRef<{ x: number; y: number; moved: boolean; two: number } | null>(null), touch = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => {
    const el = root.current!, v = new MapView(canvas.current!, base.current!, { city, to: (i) => d.plane.to(city(i)), font: lang === 'fa' ? "'Vazirmatn Variable', sans-serif" : 'B612, sans-serif' }); map.view = v;
    const pics = new Map<Hour, HTMLImageElement>(); base.current!.querySelectorAll('img').forEach((i) => pics.set(i.dataset.hour as Hour, i));
    const show = async (h: Hour) => { const i = pics.get(h)!; if (i.src) { if (!i.complete) await i.decode().catch(() => {}); return; } i.src = src(`map-${h}`); await i.decode().catch(() => {}); };
    const size = () => { const r = el.getBoundingClientRect(), p = document.querySelector('.panel')?.getBoundingClientRect(), side = p && r.width > 900 ? p.width + 28 : 0, rtl = document.documentElement.dir === 'rtl'; v.size(r.width, r.height, { l: rtl ? side : 0, r: rtl ? 0 : side, b: r.width <= 900 ? 58 : 0 }); };
    size(); const ro = new ResizeObserver(size); ro.observe(el);
    let alive = true; const m = light(time.view), need = [...new Set<Hour>([m.a, m.b])];
    Promise.all([v.art.start(need), ...need.map(show), document.fonts?.load('700 12px B612')]).then(async () => { if (!alive) return; set({ ready: true }); for (const h of ['dusk', 'night', 'day', 'dawn', 'gold'] as Hour[]) { if (!alive) return; await show(h); await v.art.hour(h); } });
    const still = calm(); let shown = '';
    const off = onFrame((ms) => {
      v.draw(ms, still); const { a, b, k } = v.mix, key = `${a}${b}${k.toFixed(3)}`;
      if (key !== shown) { shown = key; for (const h of HOURS) { const i = pics.get(h)!; i.style.opacity = h === a ? '1' : h === b ? String(k) : '0'; i.style.zIndex = h === b && a !== b ? '1' : '0'; i.style.visibility = h === a || (h === b && k > 0) ? 'visible' : 'hidden'; } if ((h => !pics.get(h)!.src)(b)) void show(b); }
    });
    const wheel = (e: WheelEvent) => { e.preventDefault(); const r = el.getBoundingClientRect(); v.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), e.clientX - r.left, e.clientY - r.top); useBaand.getState().set({ follow: false }); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => { alive = false; off(); ro.disconnect(); el.removeEventListener('wheel', wheel); map.view = null; };
  }, [set, city, d, lang]);

  const at = (e: PointerEvent) => { const r = root.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const down = (e: PointerEvent) => { if (e.button) return; touch.current.set(e.pointerId, at(e)); drag.current = { ...at(e), moved: false, two: 0 }; (e.target as Element).setPointerCapture?.(e.pointerId); };
  const move = (e: PointerEvent) => {
    const p = at(e), v = map.view!, q = drag.current;
    if (!q) { const id = v.hit(p.x, p.y); const spot = v.offer(p.x, p.y), s = useBaand.getState(); if ((spot ? null : id) !== s.hover) set({ hover: spot ? null : id }); if (s.offers.length && spot !== s.aim) set({ aim: spot }); root.current!.style.cursor = id || spot ? 'pointer' : ''; return; }
    touch.current.set(e.pointerId, p);
    if (touch.current.size === 2) { const [a, b] = [...touch.current.values()], l = Math.hypot(a.x - b.x, a.y - b.y); if (q.two) v.zoom(l / q.two, (a.x + b.x) / 2, (a.y + b.y) / 2); q.two = l; q.moved = true; return; }
    if (!q.moved && Math.hypot(p.x - q.x, p.y - q.y) < 5) return; if (!q.moved) set({ follow: false }); q.moved = true; v.pan(p.x - q.x, p.y - q.y); q.x = p.x; q.y = p.y;
  };
  const up = (e: PointerEvent) => { const q = drag.current, p = at(e); touch.current.delete(e.pointerId); if (touch.current.size) return; drag.current = null; if (!q || q.moved) return; const s = useBaand.getState(), spot = map.view!.offer(p.x, p.y); if (spot && s.selected) act.move(s.selected, spot); else s.select(map.view!.hit(p.x, p.y)); };

  return (
    <div ref={root} className={ready ? 'map ready' : 'map'} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={(e) => { touch.current.delete(e.pointerId); drag.current = null; }} onPointerLeave={() => set({ hover: null })}>
      <div ref={base} className="base" style={{ width: W, height: H }}>{HOURS.map((h) => <img key={h} data-hour={h} alt="" draggable={false} width={W} height={H} />)}</div>
      <canvas ref={canvas} role="img" aria-label={d.map.label} />
      <p className="plate">{d.airport}</p>
      {!ready && <p className="wait" role="status">{d.map.loading}</p>}
      <div className="zoom" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
        <button type="button" aria-label={d.map.in} title={d.map.in} onClick={() => map.view?.zoom(1.5)}><Plus /></button>
        <button type="button" aria-label={d.map.out} title={d.map.out} onClick={() => map.view?.zoom(1 / 1.5)}><Minus /></button>
        <button type="button" aria-label={d.map.fit} title={d.map.fit} onClick={() => { set({ follow: false }); map.view?.fit(); }}><Fit /></button>
      </div>
    </div>
  );
}
