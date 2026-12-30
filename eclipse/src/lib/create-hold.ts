import { useSyncExternalStore } from "react";

// Press and hold on Create, as on an app icon: hold still and the menu opens with a firm tap in the hand; without letting go, slide to a studio (a light tick for each one) and lift to open it.
// Lifting without sliding leaves the menu open for a tap. The bar that holds the Create tab sends the finger here; the menu itself is drawn over everything in app/_layout.tsx.
export const HOLD_MS = 380;
const STILL = 8; // points a finger may drift and still be holding
export const ROW = 52, PAD = 8, MENU_W = 260;

export type MenuBox = { left: number; top: number; width: number; height: number };
/** Where the menu stands on the screen, in points: above the bar, over the Create tab (the second of four). */
export function menuBox(screen: { width: number; height: number }, bottomInset: number, rows: number): MenuBox {
  const height = rows * ROW + PAD * 2;
  return { left: Math.max(12, screen.width * 0.375 - MENU_W / 2), top: screen.height - bottomInset - 66 - height, width: MENU_W, height };
}
/** The row under a finger, or -1. */
export function rowAt(box: MenuBox, x: number, y: number, rows: number): number {
  if (x < box.left || x > box.left + box.width) return -1;
  const i = Math.floor((y - box.top - PAD) / ROW);
  return i >= 0 && i < rows ? i : -1;
}

type State = { open: boolean; hot: number };
type Buzz = { ready?: () => void; open: () => void; tick: () => void };
/** One finger on the Create tab. `place` answers which row a point is on; `pick` opens that row. */
export function createHold(buzz: Buzz) {
  let state: State = { open: false, hot: -1 };
  let timer: ReturnType<typeof setTimeout> | null = null;
  let from: { x: number; y: number } | null = null; // the finger that is down
  let spent = false; // this touch opened the menu, so it must not also press the tab
  let place: (x: number, y: number) => number = () => -1;
  let pick: (row: number) => void = () => {};
  const heard = new Set<() => void>();
  const set = (s: State) => { state = s; heard.forEach((f) => f()); };
  const stop = () => { if (timer) clearTimeout(timer); timer = null; };
  return {
    state: () => state,
    subscribe: (f: () => void) => { heard.add(f); return () => { heard.delete(f); }; },
    menu: (p: typeof place, o: typeof pick) => { place = p; pick = o; },
    down(x: number, y: number) {
      stop(); spent = false; from = { x, y };
      buzz.ready?.();
      timer = setTimeout(() => { timer = null; spent = true; buzz.open(); set({ open: true, hot: -1 }); }, HOLD_MS);
    },
    move(x: number, y: number) {
      if (!from) return;
      if (!state.open) { if (Math.hypot(x - from.x, y - from.y) > STILL) stop(); return; }
      const hot = place(x, y);
      if (hot === state.hot) return;
      if (hot >= 0) buzz.tick();
      set({ open: true, hot });
    },
    up() {
      stop(); from = null;
      if (!state.open || state.hot < 0) return;
      const row = state.hot;
      set({ open: false, hot: -1 });
      pick(row);
    },
    /** The phone took the touch away: the menu stays, to be tapped. */
    lost() { stop(); from = null; if (state.hot >= 0) set({ open: state.open, hot: -1 }); },
    close() { stop(); set({ open: false, hot: -1 }); },
    /** A finger that came down on another tab. */
    clear() { stop(); from = null; spent = false; },
    spent: () => spent,
  };
}
export type CreateHold = ReturnType<typeof createHold>;
export const useHoldState = (h: CreateHold) => useSyncExternalStore(h.subscribe, h.state, h.state);
