// Where the finger last touched the screen, so Atlas's eyes can follow it (the web's eyes follow the pointer).
type Fn = (x: number, y: number) => void;
const subs = new Set<Fn>();
export let lastTouchAt = 0;
export function reportTouch(x: number, y: number) { lastTouchAt = Date.now(); subs.forEach((f) => f(x, y)); }
export function onTouchPoint(f: Fn) { subs.add(f); return () => { subs.delete(f); }; }
