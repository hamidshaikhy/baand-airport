/** One animation loop for the whole app. The clock moves first, then everyone who listens draws. */
type Listener = (ms: number) => void;
const listeners = new Set<Listener>(); let running = false; let last = 0; let first: Listener = () => {};
function step(t: number) {
  if (!listeners.size) { running = false; last = 0; return; }
  requestAnimationFrame(step); // asked for first, so one failing listener cannot stop the clock
  const ms = last ? t - last : 16; last = t; first(ms); for (const l of [...listeners]) l(ms);
}
export const setClock = (l: Listener) => { first = l; };
export function onFrame(l: Listener) { listeners.add(l); if (!running) { running = true; requestAnimationFrame(step); } return () => { listeners.delete(l); }; }
export const calm = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
