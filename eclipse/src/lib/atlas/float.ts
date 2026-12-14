// The floating Atlas, like the website's AgentWidget button: it shows while a screen's Atlas switch is on and its panel is closed. A screen tells this small store
// when to show it and what a tap does; one component in the tab layout draws it above every screen.
import { useEffect, useSyncExternalStore } from "react";

type State = { on: boolean; press: () => void };
let state: State = { on: false, press: () => {} };
const listeners = new Set<() => void>();
const set = (next: State) => { state = next; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export const useFloatState = () => useSyncExternalStore(subscribe, () => state, () => state);

/** Call from a screen with its Atlas state: shows the floating figure while `on` is true; a tap runs `press`. */
export function useFloatingAtlas(on: boolean, press: () => void) {
  useEffect(() => {
    set({ on, press });
    return () => set({ on: false, press: () => {} });
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
}
