/** Where one choice sits inside the bar: its left edge and width. */
export type Slot = { x: number; w: number };
/** The choice nearest to a point along the bar (the middle of the glass when a finger lets go). -1 while nothing is measured. */
export function nearestSlot(slots: (Slot | undefined)[], at: number): number {
  let best = -1, far = Infinity;
  slots.forEach((s, i) => { if (!s) return; const d = Math.abs(s.x + s.w / 2 - at); if (d < far) { far = d; best = i; } });
  return best;
}
/** The glass under a finger: its middle stays on the bar, and its width changes smoothly from one choice's to the next one's. */
export function slotAt(slots: Slot[], at: number): Slot {
  const mid = (s: Slot) => s.x + s.w / 2;
  const first = slots[0], last = slots[slots.length - 1];
  const p = Math.max(mid(first), Math.min(mid(last), at));
  const i = Math.max(1, slots.findIndex((s) => mid(s) >= p));
  if (slots.length === 1) return first;
  const a = slots[i - 1], b = slots[i];
  const f = Math.max(0, Math.min(1, (p - mid(a)) / Math.max(1, mid(b) - mid(a))));
  const w = a.w + (b.w - a.w) * f;
  return { x: p - w / 2, w };
}
