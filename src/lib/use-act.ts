'use client';
import { useMemo } from 'react';
import { fits, stand } from './sim/ground';
import { closedAt, fogAt } from './sim/engine';
import { movable } from './sim/advise';
import { DAY, time, undoable, useBaand, worldNow } from './store';
import { useText } from './use-text';

let serial = 0;
/** Everything a person can do, with the sentence that confirms it. Buttons, drag and keyboard all come through here. */
export function useAct() {
  const { d, n, city } = useText();
  return useMemo(() => {
    const S = useBaand.getState, say = (text: string, undo = false) => S().set({ notice: { id: ++serial, text, undo } });
    return {
      say,
      canMove: (id: string) => S().mode === 'live' && movable(worldNow(), id, time.live),
      move(id: string, gate: string) {
        const s = S(), f = DAY.byId.get(id)!; if (s.mode !== 'live') { say(d.time.readOnly); return false; }
        if (!movable(worldNow(), id, time.live)) { say(d.panel.locked); return false; }
        if (!fits(f.size, stand(gate)) || closedAt(s.log, gate, time.live) > 0 || worldNow().tracks.get(id)!.gate === gate) return false;
        s.move(id, gate); say(d.say.moved(city(f.from), gate), true); return true;
      },
      fog() { const on = !fogAt(S().log, time.live); if (S().mode !== 'live') return; S().toggleFog(); say(on ? d.say.fog : d.say.clear); },
      gate(g: string) { if (S().mode !== 'live') { say(d.time.readOnly); return; } const was = closedAt(S().log, g, time.live) > 0; S().toggleGate(g); say(was ? d.say.opened(g) : d.say.closed(g), !was); },
      undo() { if (S().mode !== 'live') { say(d.time.readOnly); return; } if (undoable(S().log)) { S().undo(); say(d.say.undone); } },
      apply() { const p = S().plan; if (!p) return; S().apply(); say(d.say.planned(n(p.moves.length)), true); },
    };
  }, [d, n, city]);
}
