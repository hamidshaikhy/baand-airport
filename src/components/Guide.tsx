'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
import { onFrame } from '@/lib/frame';
import { fogAt } from '@/lib/sim/engine';
import { STEPS, useBaand } from '@/lib/store';
import { useAct } from '@/lib/use-act';
import { useText } from '@/lib/use-text';
import { useNumbers } from './Header';
import { Close } from './Icons';

/** The three things a newcomer has to know, drawn with the same strips the board uses. */
function Pictures() {
  const { d, n, city } = useText();
  const strip = (code: string, c: string, style: CSSProperties, cls = '') => <span className={`bar ${cls}`} style={{ '--c': c, ...style } as CSSProperties}>{code}</span>;
  return (
    <ul className="pictures">
      <li><div className="mini" aria-hidden="true" dir="ltr"><b>A4</b><p>{strip(`${city(1)} → ${city(10)}`, '#1f57b0', { left: '14%', width: '62%' })}</p></div><p>{d.guide.one}</p></li>
      <li><div className="mini" aria-hidden="true" dir="ltr"><b>A4</b><p><span className="red" style={{ left: '4%', width: '32%' }}><bdi>{d.board.waits(n(25))}</bdi></span>{strip(city(0), '#c9501f', { left: '36%', width: '60%' })}</p></div><p>{d.guide.two}</p></li>
      <li><div className="mini two" aria-hidden="true" dir="ltr"><b>A4</b><p>{strip(city(0), '#c9501f', { left: '12%', width: '58%' }, 'faded')}</p><b>A5</b><p>{strip(city(0), '#c9501f', { left: '12%', width: '58%' }, 'moved')}</p><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v17M6 14l6 6 6-6" /></svg></div><p>{d.guide.three}</p></li>
    </ul>
  );
}

function Card({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  const { d } = useText(), ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const q = ref.current!; if (open && !q.open) q.showModal(); if (!open && q.open) q.close(); }, [open]);
  return <dialog ref={ref} className="help" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}><div><button type="button" className="icon" aria-label={d.close} onClick={onClose}><Close /></button>{children}</div></dialog>;
}

/** Shown once, on the first visit. The clock stands still behind it. */
export function IntroCard() {
  const { d } = useText(), open = useBaand((s) => s.intro), set = useBaand((s) => s.set), tour = useBaand((s) => s.tour);
  useEffect(() => { let seen = false; try { seen = localStorage.getItem('baand-seen') === '2'; } catch { /* private mode */ } if (!seen && useBaand.getState().step === null) set({ intro: true }); }, [set]);
  const done = () => { if (!useBaand.getState().intro) return; try { localStorage.setItem('baand-seen', '2'); } catch { /* private mode */ } set({ intro: false }); };
  return (
    <Card open={open} onClose={done}>
      <h2>{d.guide.title}</h2><p>{d.guide.text}</p><Pictures />
      <div className="row"><button type="button" className="go" autoFocus onClick={() => { done(); tour(); }}>{d.guide.start}</button><button type="button" className="quiet" onClick={done}>{d.guide.alone}</button></div>
    </Card>
  );
}

export function HelpCard() {
  const { d } = useText(), open = useBaand((s) => s.help), set = useBaand((s) => s.set), tour = useBaand((s) => s.tour);
  return (
    <Card open={open} onClose={() => set({ help: false })}>
      <h2>{d.guide.title}</h2><p>{d.guide.text}</p><Pictures /><p>{d.helpText.c}</p>
      <div className="row"><button type="button" className="go" onClick={tour}>{d.guide.practise}</button></div><p className="foot">{d.guide.restarts}</p>
      <h3>{d.helpText.keysTitle}</h3>
      <dl>{d.helpText.keys.map(([k, t]) => <div key={k}><dt dir="ltr">{k.split(' ').map((x) => <kbd key={x}>{x}</kbd>)}</dt><dd>{t}</dd></div>)}</dl><p className="foot">{d.helpText.foot} <a href="https://hamidshaikhy.ir/" target="_blank" rel="noreferrer">{d.credit}</a></p>
    </Card>
  );
}

// ---- practice round: every step waits for the real thing to happen in the real interface
type Side = 'below' | 'above' | 'side';
const WHERE: Record<(typeof STEPS)[number], { find: string[]; put: Side[] }> = {
  read: { find: [], put: ['above', 'below'] },
  fog: { find: ['.tools .fog'], put: ['below'] },
  pick: { find: ['.decisions ol li button', '.panel .head .icon', '.decisions'], put: ['side', 'above', 'below'] },
  move: { find: ['.others', '.panel'], put: ['side', 'above', 'below'] },
  plan: { find: ['.plan .go', '.decisions .go', '.panel .head .icon', '.panel'], put: ['side', 'above', 'below'] },
  day: { find: ['.day'], put: ['above', 'below'] },
};
/** A parked aircraft whose whole strip is on screen. */
const example = () => {
  const box = document.querySelector('.lanes')?.getBoundingClientRect(); if (!box) return null;
  const all = [...document.querySelectorAll<HTMLElement>('.strip.here')].map((el) => ({ el, r: el.getBoundingClientRect() })).filter(({ r }) => r.top >= box.top && r.bottom <= innerHeight && r.width > 70);
  return (all.find(({ r }) => r.left >= box.left && r.right <= box.right) ?? all[0])?.el ?? null;
};

export function Coach() {
  const { d } = useText(), step = useBaand((s) => s.step), log = useBaand((s) => s.log), selected = useBaand((s) => s.selected), plan = useBaand((s) => s.plan), now = useBaand((s) => s.now), set = useBaand((s) => s.set), select = useBaand((s) => s.select), endTour = useBaand((s) => s.endTour), act = useAct(), { conflicts } = useNumbers();
  const ring = useRef<HTMLDivElement>(null), card = useRef<HTMLElement>(null), name = step === null ? null : STEPS[step];
  const moves = new Set(log.filter((e) => e.k === 'move').map((e) => e.b)).size, fog = !!fogAt(log, now), stuck = conflicts.length === 0;

  useEffect(() => {
    const go = (s: (typeof STEPS)[number]) => set({ step: STEPS.indexOf(s) });
    if (name === 'fog' && fog) go('pick');
    else if (name === 'pick') { if (selected && act.canMove(selected)) go('move'); else if (stuck) go(fog ? 'day' : 'fog'); }
    else if (name === 'move') { if (moves > 0) { select(null); go('plan'); } else if (!selected) go('pick'); }
    else if (name === 'plan' && (moves > 1 || stuck)) go('day');
  }, [name, fog, selected, moves, stuck, act, set, select]);

  useEffect(() => {
    if (!name) return; const { find, put } = WHERE[name]; let el: Element | null = null, seen: Element | null = null;
    return onFrame(() => {
      const r = ring.current, c = card.current; if (!r || !c) return;
      if (name === 'read') { if (!el?.isConnected) el = example(); } else { el = null; for (const q of find) if ((el = [...document.querySelectorAll(q)].find((x) => x.getClientRects().length) ?? null)) break; }
      r.hidden = !el; const W = innerWidth, H = innerHeight, w = c.offsetWidth, h = c.offsetHeight, m = 10, gap = 16; let x = (W - w) / 2, y = H - h - m;
      if (el) {
        if (el !== seen) { seen = el; if (name !== 'read') el.scrollIntoView({ block: 'nearest' }); }
        const q = el.getBoundingClientRect(), a = Math.max(4, q.left - 5), b = Math.max(4, q.top - 5), e = Math.min(W - 4, q.right + 5), f = Math.min(H - 4, q.bottom + 5);
        r.style.transform = `translate(${a}px,${b}px)`; r.style.width = `${e - a}px`; r.style.height = `${f - b}px`;
        const cx = Math.max(m, Math.min(W - w - m, (a + e - w) / 2)), cy = Math.max(m, Math.min(H - h - m, b));
        for (const s of put) {
          if (s === 'below' && f + gap + h < H - m) { x = cx; y = f + gap; break; }
          if (s === 'above' && b - gap - h > m) { x = cx; y = b - gap - h; break; }
          if (s === 'side') { if (e + gap + w < W - m) { x = e + gap; y = cy; break; } if (a - gap - w > m) { x = a - gap - w; y = cy; break; } }
        }
      }
      c.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`; c.style.visibility = 'visible';
    });
  }, [name]);

  if (!name || step === null) return null;
  const last = name === 'day', none = name === 'plan' && plan?.moves.length === 0, text = name === 'plan' && plan ? (none ? d.guide.steps.planNone : d.guide.steps.apply) : d.guide.steps[name];
  return (
    <>
      <div ref={ring} className={name === 'read' || name === 'fog' || last ? 'ring' : 'ring light'} hidden />
      <section ref={card} className="coach" aria-label={d.guide.practise}>
        <div aria-live="polite"><h2>{text[0]}</h2><p>{text[1]}</p></div>
        <footer>
          <span className="dots" role="img" aria-label={d.guide.of(step + 1, STEPS.length)}>{STEPS.map((s, i) => <i key={s} className={i <= step ? 'on' : ''} />)}</span>
          {!last && <button type="button" className="skip" onClick={endTour}>{d.guide.skip}</button>}
          {(name === 'read' || none) && <button type="button" className="go" onClick={() => set({ step: step + 1, plan: null })}>{d.guide.next}</button>}
          {last && <button type="button" className="go" onClick={endTour}>{d.guide.finish}</button>}
        </footer>
      </section>
    </>
  );
}
