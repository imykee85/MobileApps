import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";

// The four tabs of the web app's phone bar. Every other screen is a hidden tab of this group, so the bar stays on every page; the tab it belongs to stays lit.
export type TabName = "index" | "create" | "library" | "core";
export const TABS: { name: TabName; label: string; href: "/" | "/create" | "/library" | "/core"; paths: string[] }[] = [
  { name: "index", label: "Home", href: "/", paths: ["/", "/notifications", "/settings", "/academy", "/portfolio", "/certificates", "/motion", "/collection"] },
  { name: "create", label: "Create", href: "/create", paths: ["/create", "/image", "/video", "/audio", "/design", "/treatment", "/prompts", "/canvas", "/agents", "/gallery", "/assets", "/ingredients"] },
  { name: "library", label: "Library", href: "/library", paths: ["/library"] },
  { name: "core", label: "Core", href: "/core", paths: ["/core", "/skills", "/tools", "/memory", "/connectors"] },
];
/** The tab a screen belongs to, or null for one outside the bar (sign-in, onboarding). */
export const tabOf = (path: string): TabName | null => TABS.find((g) => g.paths.includes(path || "/"))?.name ?? null;

// The dashboard and the account pages (settings, portfolio, certificates, support, academy, motion) have no bottom bar on the web either.
const BARE = ["/", "/settings", "/paywall", "/portfolio", "/certificates", "/support", "/academy", "/manual"];
export const barHidden = (path: string): boolean => !path || BARE.includes(path) || path.startsWith("/motion/");

// The Create tab, copied from the website's CreateTab: a plus with "Create" on the chooser (and until a studio has been used); inside a studio it shows that studio's icon and name and keeps the last one on other pages.
export const SLOT_PATHS = ["/image", "/agents", "/canvas", "/ingredients", "/gallery", "/assets", "/treatment", "/prompts", "/video", "/audio", "/design"];
const SLOT_KEY = "eclipse-create-slot";
export function useCreateSlot(path: string): string | null {
  const [slot, setSlot] = useState<string | null>(null);
  useEffect(() => {
    if (SLOT_PATHS.includes(path)) { setSlot(path); SecureStore.setItemAsync(SLOT_KEY, path).catch(() => {}); return; }
    SecureStore.getItemAsync(SLOT_KEY).then((v) => { if (v && SLOT_PATHS.includes(v)) setSlot((c) => c ?? v); }).catch(() => {});
  }, [path]);
  return slot;
}

/** Which tab the phone's own bar should show: the one just tapped until its screen has opened, else the open screen's. */
export const litTab = (tapped: TabName | null, open: TabName | null, last: TabName): TabName => tapped ?? open ?? last;
/** The phone's own bar, in points: its height above the home bar, and the room above it for the glass that lifts out while it moves. */
export const NATIVE_BAR = 49, NATIVE_LIFT = 16;
