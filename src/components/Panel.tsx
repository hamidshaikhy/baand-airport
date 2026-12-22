'use client';
import { useEffect, useMemo, useState } from 'react';
import { stand } from '@/lib/sim/ground';
import { tasks } from '@/lib/map/service';
import { movable, options, type Option } from '@/lib/sim/advise';
import { closedAt } from '@/lib/sim/engine';
import { phaseAt } from '@/lib/sim/motion';
import { AIRLINES } from '@/lib/sim/schedule';
import { DAY, time, useBaand, useWorld } from '@/lib/store';
import { useAct } from '@/lib/use-act';
import { useText } from '@/lib/use-text';
import { Close, Follow, Plane } from './Icons';
import { useNumbers } from './Header';

export function Panel() { const id = useBaand((s) => s.selected), gate = useBaand((s) => s.gate); return <aside className="panel" onPointerDown={(e) => e.stopPropagation()}>{id ? <Detail key={id} id={id} /> : gate ? <Gate id={gate} /> : <Decisions />}</aside>; }

/** Says in plain words why a flight has to wait. */
function useReason() {
  const { d, at, city } = useText(), o = useWorld(), log = useBaand((s) => s.log), t = d.plane;
  return (id: string) => {
    const f = DAY.byId.get(id)!, T = o.tracks.get(id)!, B = T.blocker ? o.tracks.get(T.blocker)! : null; if (!B || B.gate !== T.gate) return (closedAt(log, T.gate, T.want) > 0 ? t.shut : t.queue)(at(T.want), T.gate);
    const b = DAY.byId.get(B.id)!; return `${t.taken(at(T.want), T.gate, b.from === f.from ? t.another : t.that(city(b.from)))}${Number.isFinite(B.push) ? ` ${t.leaves(at(B.push))}` : ''}`;
  };
}

/** A gate: who is there, who comes next, and closing it. */
function Gate({ id }: { id: string }) {
  const { d, at, city } = useText(), o = useWorld(), view = useBaand((s) => s.view), log = useBaand((s) => s.log), mode = useBaand((s) => s.mode), select = useBaand((s) => s.select), act = useAct(), s = stand(id), shut = closedAt(log, id, view);
  const all = [...o.tracks.values()].filter((T) => T.gate === id && T.push > view).sort((a, b) => Math.min(a.on, a.want) - Math.min(b.on, b.want)), here = all.find((T) => T.on <= view), next = all.find((T) => T.on > view);
  const row = (name: string, T: typeof here, empty: string, time: (T: NonNullable<typeof here>) => string) => <li><span>{name}</span>{T ? <button type="button" onClick={() => select(T.id)}><b>{city(DAY.byId.get(T.id)!.from)}</b><span>{time(T)}</span></button> : <span>{empty}</span>}</li>;
  const until = (T: NonNullable<typeof here>) => (Number.isFinite(T.push) ? `${d.panel.departure} ${at(T.push)}` : d.panel.overnight);
  return (
    <div className="detail">
      <div className="head"><span className="gate">{id}</span><div><b>{s.size === 'W' ? d.panel.gateWide : d.panel.gateNarrow}</b><span>{s.bridge ? d.panel.bridge : d.panel.byBus}</span></div><button type="button" className="icon" aria-label={d.panel.back} title={d.panel.back} onClick={() => select(null)}><Close /></button></div>
      {shut > 0 && <p className="state bad">{d.panel.isShut(at(shut))}</p>}
      <ul className="who">{row(d.panel.nowHere, here, d.panel.nobody, until)}{row(d.panel.nextHere, next, d.panel.none, (T) => `${d.panel.arrival} ${at(T.on)}`)}</ul>
      {mode === 'live' && <div className="shut"><button type="button" className="quiet" onClick={() => act.gate(id)}>{shut > 0 ? d.panel.open : d.panel.shut}</button>{shut <= 0 && <p>{d.panel.shutText}</p>}</div>}
    </div>
  );
}

function Decisions() {
  const { d, n, at, city } = useText(), o = useWorld(), view = useBaand((s) => s.view), tour = useBaand((s) => s.tour), step = useBaand((s) => s.step), { conflicts } = useNumbers(), plan = useBaand((s) => s.plan), set = useBaand((s) => s.set), select = useBaand((s) => s.select), mode = useBaand((s) => s.mode), act = useAct(), [busy, setBusy] = useState(false);
  const suggest = () => { setBusy(true); setTimeout(() => { useBaand.getState().suggest(); setBusy(false); }, 30); };
  const next = DAY.flights.filter((f) => f.sta !== null && o.tracks.get(f.id)!.on > view && Number.isFinite(o.tracks.get(f.id)!.on)).sort((a, b) => o.tracks.get(a.id)!.on - o.tracks.get(b.id)!.on).slice(0, 3);
  if (!conflicts.length) return <div className="calm"><Plane s={26} /><h2>{d.panel.calm}</h2>{mode === 'live' && <p>{d.panel.calmText}</p>}{next.length > 0 && <div className="soon"><h3>{d.plane.next}</h3><ol>{next.map((f) => { const T = o.tracks.get(f.id)!; return <li key={f.id}><button type="button" onClick={() => select(f.id)}><time>{at(T.on)}</time><b>{city(f.from)}</b><span>{d.plane.goes(T.gate)}</span></button></li>; })}</ol></div>}{mode === 'live' && <button type="button" className="go" onClick={act.fog}>{d.fog.on}</button>}{mode === 'live' && step === null && <button type="button" className="quiet" onClick={tour}>{d.guide.practise}</button>}</div>;
  return (
    <div className="decisions">
      <h2>{d.panel.attention}<b>{n(conflicts.length)}</b></h2>
      {plan ? (
        <div className="plan">
          <h3>{plan.moves.length === 0 ? d.panel.planNone : plan.moves.length === 1 ? d.panel.planOne : d.panel.plan(n(plan.moves.length))}</h3>
          {plan.moves.length > 0 && <><p>{d.panel.planText(n(plan.before), n(plan.after), n(plan.saved))}</p><ul>{plan.moves.map((m) => <li key={m.f}><button type="button" onClick={() => select(m.f)}><bdi>{d.plane.from(city(DAY.byId.get(m.f)!.from))}</bdi><span dir="ltr"><s>{m.from}</s><b>{m.to}</b></span></button></li>)}</ul></>}
          <div className="row">{plan.moves.length > 0 && <button type="button" className="go" onClick={act.apply}>{d.panel.apply}</button>}<button type="button" className="quiet" onClick={() => set({ plan: null })}>{d.panel.dismiss}</button></div>
        </div>
      ) : (
        <>
          <p className="more">{d.panel.attentionText}</p>
          <ol>{conflicts.slice(0, 4).map((id) => { const T = o.tracks.get(id)!, f = DAY.byId.get(id)!; return <li key={id}><button type="button" onClick={() => select(id, false)}><span className="gate">{T.gate}</span><span><b>{d.plane.from(city(f.from))}</b><span>{d.plane.short(at(T.want))}{Number.isFinite(T.wait) && <em>{d.board.waits(n(T.wait))}</em>}</span></span></button></li>; })}</ol>
          {conflicts.length > 4 && <p className="more">{d.panel.more(n(conflicts.length - 4))}</p>}
          {mode === 'live' && <button type="button" className="go" disabled={busy} onClick={suggest}>{busy ? d.panel.solving : d.panel.solve}</button>}
        </>
      )}
    </div>
  );
}

function Detail({ id }: { id: string }) {
  const reason = useReason(), { conflicts } = useNumbers();
  const { d, n, at, city, line, lang } = useText(), o = useWorld(), view = useBaand((s) => s.view), log = useBaand((s) => s.log), mode = useBaand((s) => s.mode), follow = useBaand((s) => s.follow), set = useBaand((s) => s.set), select = useBaand((s) => s.select), drag = useBaand((s) => s.drag), act = useAct();
  const f = DAY.byId.get(id)!, T = o.tracks.get(id)!, ph = phaseAt(T, view), jobs = useMemo(() => tasks(T), [T]), can = mode === 'live' && movable(o, id, time.live), [opts, setOpts] = useState<Option[] | null>(null);
  useEffect(() => { if (!can || drag) return; setOpts(null); const t = setTimeout(() => setOpts(options(DAY, log, id, time.live)), 60); return () => clearTimeout(t); }, [id, log, can, !!drag]); // eslint-disable-line react-hooks/exhaustive-deps
  const row = (name: string, plan: number | null, real: number) => <tr className={plan !== null && real - plan > 4 ? 'late' : ''}><th scope="row">{name}</th><td>{plan === null ? d.panel.sinceNight : at(plan)}</td><td>{plan === null && real < 0 ? '' : at(real)}</td></tr>;
  const good = (q: Option) => q.wait <= 4 || q.wait < T.wait - 3, wait = T.wait, aim = useBaand((s) => s.aim), stuck = can && T.wait > 4;
  useEffect(() => { set({ offers: stuck && opts ? opts.slice(0, 4).filter((q) => q.wait <= 4 || q.wait < wait - 3).map((q) => q.gate) : [], aim: null }); return () => set({ offers: [], aim: null }); }, [opts, stuck, wait, set]);
  const t = d.plane.trip, stop = view < T.down ? 0 : view < T.off ? 1 : 2; // where on its trip the plane is now
  const waits = T.wait > 4 && view < T.on, others = conflicts.filter((c) => c !== id && movable(o, c, time.live)), solved = mode === 'live' && !waits && others.length > 0;
  const a = jobs[0]?.a ?? 0, b = jobs.at(-1)?.b ?? 1;
  return (
    <div className="detail" style={{ '--c': AIRLINES[f.airline].colour } as React.CSSProperties}>
      <div className="head"><span className="gate">{T.gate}</span><div><b>{d.plane.from(city(f.from))}</b><span>{d.panel.line(line(f.airline), ph === 'gate' || view >= T.push ? f.dep : f.arr)}</span></div><button type="button" className="icon" aria-label={d.panel.back} title={d.panel.back} onClick={() => select(null)}><Close /></button></div>
      {!waits && <p className="state">{d.phase[ph]}</p>}
      {waits && <><p className="why">{reason(id)}</p><p className="cost">{Number.isFinite(T.wait) ? d.plane.cost(n(T.wait)) : d.plane.forever}</p></>}
      {solved && <button type="button" className="go next" onClick={() => select(others[0])}>{d.panel.next(n(others.length))}</button>}
      {can && (
        <div className="others"><h3>{!opts ? d.plane.looking : waits ? d.plane.ask : d.panel.other}</h3>{waits && opts && !opts.slice(0, 4).some(good) && <p>{d.plane.none}</p>}
          <ul>{(opts ?? Array.from({ length: 4 }, () => null)).slice(0, 4).map((q, i) => q ? <li key={q.gate}><button type="button" className={`${good(q) ? 'fits' : ''} ${aim === q.gate ? 'aim' : ''}`} onPointerEnter={() => set({ aim: q.gate })} onPointerLeave={() => set({ aim: null })} onFocus={() => set({ aim: q.gate })} onBlur={() => set({ aim: null })} onClick={() => act.move(id, q.gate)}><b className="gate">{q.gate}</b><span>{q.wait > 4 ? d.plane.still(n(q.wait)) : d.plane.free}<small>{[q.saves > 0 ? d.panel.saves(n(q.saves)) : q.saves < 0 ? d.panel.costs(n(-q.saves)) : d.panel.same, q.others > 0 && d.plane.others, q.remote && d.plane.bus].filter(Boolean).join(lang === 'fa' ? '، ' : ', ')}</small></span>{i === 0 && q.saves > 0 && <em>{d.panel.best}</em>}</button></li> : <li key={i} className="blank" />)}</ul>
        </div>
      )}
      <ol className="trip">{(f.std === null ? [t.from(city(f.from)), t.here, t.night] : [t.from(city(f.from)), t.here, t.to(city(f.to)), t.home(city(f.from))]).map((x, i) => <li key={x} className={i < stop ? 'past' : i === stop ? 'on' : ''} aria-current={i === stop ? 'step' : undefined}>{x}</li>)}</ol>
      <table><thead><tr><td /><th scope="col">{d.panel.planned}</th><th scope="col">{d.panel.expected}</th></tr></thead><tbody>{row(d.panel.arrival, f.sta, T.on)}{f.std !== null && row(d.panel.departure, f.std, T.push)}</tbody></table>
      <p className="facts"><span>{f.size === 'W' ? d.panel.wideBody : d.panel.narrow}</span><span>{n(f.pax)} {d.panel.pax}</span></p>
      {!can && ph !== 'gone' && jobs.length > 0 && view < T.push + 4 && (
        <div className="jobs"><h3>{d.panel.turn}</h3>{jobs.map((j) => <div key={j.k} className={view > j.b ? 'ok' : view > j.a ? 'doing' : ''}><span>{d.task[j.k]}</span><i dir="ltr"><u style={{ left: `${((j.a - a) / (b - a)) * 100}%`, width: `${((j.b - j.a) / (b - a)) * 100}%` }}><em style={{ width: `${Math.max(0, Math.min(1, (view - j.a) / (j.b - j.a))) * 100}%` }} /></u></i></div>)}</div>
      )}
      {ph !== 'gone' && ph !== 'inbound' && <button type="button" className="quiet follow" aria-pressed={follow} onClick={() => set({ follow: !follow })}><Follow />{follow ? d.panel.unfollow : d.panel.follow}</button>}
    </div>
  );
}
