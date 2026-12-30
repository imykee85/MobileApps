// Eclipse colours, copied from the web app's --a-* variables (src/components/app-theme.css): dark is the default, light is the cream page.
// The person's choice (Dark, Light or System) is kept on the phone and read by every screen through useTheme().
import * as SecureStore from "expo-secure-store";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import { ACCENTS, useAppearance } from "@/lib/appearance";

export const ACCENT = "#c00707";

export const dark = {
  bg: "#000000", card: "#1a1a1a", /** behind the tool panels: the app's own cream in light mode, with white options on it (owner 2026-12-25) */ panel: "#1a1a1a", chip: "transparent", /** behind the 3D views and pictures inside the tools: as it always was (owner 2026-12-25) */ stage: "#121212", input: "#121212", box: "#121212", hover: "#151515", active: "#1f1f1f", bubble: "#2c2c2e",
  fg: "#f2f2f2", fg2: "#d6d2cb", muted: "#a09b94", muted2: "#8a857e", placeholder: "#6f6b65",
  line: "rgba(255,255,255,0.1)", line2: "rgba(255,255,255,0.14)", disabled: "#3a3a3a",
  danger: "#ff6b6b", edge: 0, accent: ACCENT, onAccent: "#ffffff", mode: "dark" as "dark" | "light",
};
export const light: typeof dark = {
  bg: "#faf8f5", card: "#ffffff", panel: "#faf8f5", chip: "#ffffff", stage: "#f1ede7", input: "#ffffff", box: "rgba(255,255,255,0.88)", hover: "#ffffff", active: "#ebebeb", bubble: "#dedcda",
  fg: "#141414", fg2: "#3b3833", muted: "#6b665f", muted2: "#7a756e", placeholder: "#9a958d",
  line: "rgba(0,0,0,0.1)", line2: "rgba(0,0,0,0.14)", disabled: "#dddddd",
  danger: "#c62828", edge: 1, accent: ACCENT, onAccent: "#ffffff", mode: "light",
};
export type Theme = typeof dark;
export type ThemePref = "dark" | "light" | "system";

type Ctx = { theme: Theme; pref: ThemePref; setPref: (p: ThemePref) => void };
const ThemeCtx = createContext<Ctx>({ theme: dark, pref: "dark", setPref: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [pref, setPrefState] = useState<ThemePref>("dark");
  useEffect(() => { SecureStore.getItemAsync("eclipse-theme").then((v) => { if (v === "dark" || v === "light" || v === "system") setPrefState(v); }).catch(() => {}); }, []);
  const { accent } = useAppearance();
  const value = useMemo<Ctx>(() => {
    const base = pref === "light" || (pref === "system" && system === "light") ? light : dark;
    const pick = ACCENTS.find((a) => a.id === accent) ?? ACCENTS[0];
    const color = base.mode === "light" ? pick.light : pick.dark;
    const theme = { ...base, accent: color, onAccent: base.mode === "dark" && accent !== "red" ? (accent === "mono" ? "#111111" : "#0b0b0d") : "#ffffff" };
    return {
    theme,
    pref,
    setPref: (p) => { setPrefState(p); SecureStore.setItemAsync("eclipse-theme", p).catch(() => {}); },
  }; }, [pref, system, accent]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export const useTheme = (): Theme => useContext(ThemeCtx).theme;
export const useThemePref = () => { const c = useContext(ThemeCtx); return { pref: c.pref, setPref: c.setPref, theme: c.theme }; };

/** Draws its children in the dark theme with the Eclipse red, whatever the person chose (the sign-in screen is always black with the red Apple button). */
export function ForceDark({ children }: { children: ReactNode }) {
  const value = useMemo<Ctx>(() => ({ theme: { ...dark, accent: ACCENT, onAccent: "#ffffff" }, pref: "dark", setPref: () => {} }), []);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}
