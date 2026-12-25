// The way back to the account panel: a page opened from it remembers the screen the panel was over, so Back returns there with the panel open again.
// A page opened from one of those pages (`panel` false) goes back to that page.
type Step = { from: string; to: string; panel: boolean };
let steps: Step[] = [];
let reopen: string | null = null;
const path = (href: string) => href.split("?")[0];

/** A page was opened from the panel that was over the screen `from`. */
export function leftPanel(from: string, to: string, panel = true): void { if (path(from) !== path(to)) steps = [...steps.filter((s) => path(s.to) !== path(to)), { from, to, panel }].slice(-10); }
/** The screen to go back to from `here`, or null when the panel did not lead to it. */
export function backToPanel(here: string): string | null {
  const last = steps[steps.length - 1];
  if (!last || path(last.to) !== path(here)) return null;
  steps = steps.slice(0, -1);
  if (last.panel) reopen = path(last.from);
  return last.from;
}
/** Asked by a screen as it shows: true once, when Back brought the person to it from one of the panel's pages. */
export function takeReopen(here: string): boolean { if (reopen !== path(here)) return false; reopen = null; return true; }
/** The person went somewhere another way: the remembered way back no longer fits. */
export function forgetPanel(): void { steps = []; reopen = null; }
