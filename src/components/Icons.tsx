import type { ReactNode } from 'react';
const I = ({ children, s = 20 }: { children: ReactNode; s?: number }) => <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
export const Play = () => <I><path d="M7 5v14l12-7z" fill="currentColor" /></I>;
export const Pause = () => <I><path d="M8 5v14M16 5v14" strokeWidth="3.4" /></I>;
export const Fog = () => <I><path d="M3 9h12M18 9h3M5 13h14M3 17h4M10 17h11M7 5h9" /></I>;
export const Help = () => <I><circle cx="12" cy="12" r="9" /><path d="M9.6 9.4a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2.9-1.2 1.8M12 16.8v.1" /></I>;
export const Plus = () => <I><path d="M12 5v14M5 12h14" /></I>;
export const Minus = () => <I><path d="M5 12h14" /></I>;
export const Fit = () => <I><path d="M4 9V5h5M20 9V5h-5M4 15v4h5M20 15v4h-5" /></I>;
export const Close = () => <I><path d="M6 6l12 12M18 6L6 18" /></I>;
export const Undo = () => <I s={18}><path d="M9 8H5V4M5 8a8 8 0 1 1-1 7" /></I>;
export const Back = () => <I s={18}><path d="M15 5l-7 7 7 7" /></I>;
export const Follow = () => <I s={18}><circle cx="12" cy="12" r="3" /><path d="M12 3v4M12 17v4M3 12h4M17 12h4" /></I>;
/** Seen from above, nose up. */
export const Plane = ({ s = 18, turn = 0 }: { s?: number; turn?: number }) => <svg viewBox="0 0 24 24" width={s} height={s} aria-hidden="true" style={{ transform: `rotate(${turn}deg)` }}><path fill="currentColor" d="M12 1.6c.9 0 1.5 1.1 1.5 2.8v4.7l8.1 5v2.1l-8.1-2.5v4.6l2.4 1.8v1.7L12 20.7l-3.9 1.1v-1.7l2.4-1.8v-4.6l-8.1 2.5v-2.1l8.1-5V4.4c0-1.7.6-2.8 1.5-2.8z" /></svg>;
