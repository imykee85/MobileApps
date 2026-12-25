// Bottom panels inside the bundled pages (ShotMap, Canvas): drag the panel's top downwards to close it, the same as pressing its X.
const SHEETS = ".ss-outliner,.ss-add,.ss-inspector,.ss-campop,.cv-dock .cv-pop";
const CLOSERS = 'button[aria-label^="Close"],button[aria-label^="Hide the scene"]';
let drag: { sheet: HTMLElement; x: number; y: number; dy: number; on: boolean } | null = null;
document.addEventListener("touchstart", (e) => {
  const t = e.touches[0], sheet = (e.target as Element | null)?.closest?.<HTMLElement>(SHEETS);
  drag = sheet && !sheet.scrollTop && t.clientY - sheet.getBoundingClientRect().top < 64 ? { sheet, x: t.clientX, y: t.clientY, dy: 0, on: false } : null;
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
  if (dy > 90) sheet.querySelector<HTMLButtonElement>(CLOSERS)?.click();
};
document.addEventListener("touchend", end);
document.addEventListener("touchcancel", end);
export {};
