import { useSyncExternalStore, type ReactNode } from "react";
// A screen's docked bar can be owned by a child (the Motion editor owns its edit box): the child sets it here and the screen shows it as its footer.
let node: ReactNode = null;
const subs = new Set<() => void>();
export const setDock = (n: ReactNode) => { node = n; subs.forEach((f) => f()); };
export const useDock = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => node, () => node);
