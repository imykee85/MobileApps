import { createContext } from "react";
/** Bumps while a page scrolls, so a clip can check whether it is near the screen. null outside a scrolling page (pop-ups): clips there always play. */
export const ScrollTickCtx = createContext<number | null>(null);
