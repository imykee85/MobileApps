// Bottom panels inside the bundled pages (ShotMap, Canvas): drag the panel down from anywhere on it to close it, the same as pressing its X.
const SHEETS = ".ss-outliner,.ss-add,.ss-inspector,.ss-campop,.cv-dock .cv-pop";
const CLOSERS = 'button[aria-label^="Close"],button[aria-label^="Hide the scene"]';
const BUSY = "input,textarea,select,canvas,[role=slider],[draggable=true]"; // a finger here is setting something
/** Whether nothing between the finger and the panel has been scrolled: a scrolled list goes back to its top first. */
const atTop = (from: Element | null, sheet: Element) => { for (let e = from; e; e = e === sheet ? null : e.parentElement) if (e.scrollTop > 0) return false; return true; };
let drag: { sheet: HTMLElement; x: number; y: number; dy: number; on: boolean } | null = null;
document.addEventListener("touchstart", (e) => {
  const t = e.touches[0], from = e.target as Element | null, sheet = from?.closest?.<HTMLElement>(SHEETS);
  drag = sheet && !from?.closest(BUSY) && atTop(from, sheet) ? { sheet, x: t.clientX, y: t.clientY, dy: 0, on: false } : null;
}, { passive: true });
document.addEventListener("touchmove", (e) => {
  if (!drag) return;
  const t = e.touches[0], dy = t.clientY - drag.y;
  if (!drag.on && (dy <= 8 || dy < Math.abs(t.clientX - drag.x))) return;
  drag.on = true;
  e.preventDefault();
  drag.dy = Math.max(0, dy);
  drag.sheet.style.transform = `translateY(${drag.dy}px)`;
}, { passive: false });
const end = () => {
  if (!drag) return;
  const { sheet, dy } = drag;
  drag = null;
  sheet.style.transform = "";
  if (dy > 60) sheet.querySelector<HTMLButtonElement>(CLOSERS)?.click();
};
document.addEventListener("touchend", end);
document.addEventListener("touchcancel", end);
export {};
