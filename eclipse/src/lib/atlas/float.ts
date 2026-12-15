// The floating Atlas, like the website's AgentWidget button: it shows while a screen's Atlas switch is on and its panel is closed. A screen tells this small store
// when to show it and what a tap does; one component in the tab layout draws it above every screen.
import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useSyncExternalStore } from "react";

type State = { on: boolean; press: () => void };
let state: State = { on: false, press: () => {} };
const listeners = new Set<() => void>();
const set = (next: State) => { state = next; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export const useFloatState = () => useSyncExternalStore(subscribe, () => state, () => state);

/** Call from a screen with its Atlas state: shows the floating figure while `on` is true; a tap runs `press`. */
export function useFloatingAtlas(on: boolean, press: () => void) {
  // Tabs stay mounted when you leave them, so the figure is tied to the screen being in front: leaving a screen hides it, and it only shows again on a screen whose Atlas switch is on.
  const pressRef = useRef(press);
  pressRef.current = press;
  useFocusEffect(useCallback(() => {
    set({ on, press: () => pressRef.current() });
    return () => set({ on: false, press: () => {} });
  }, [on]));
}
