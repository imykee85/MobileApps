// Eclipse colours, copied from the web app's --a-* variables (src/components/app-theme.css): dark is the default, light is the cream page.
import { useColorScheme } from "react-native";

export const ACCENT = "#c00707";

export const dark = {
  bg: "#000000", card: "#1a1a1a", input: "#121212", hover: "#151515", active: "#1f1f1f",
  fg: "#f2f2f2", fg2: "#d6d2cb", muted: "#a09b94", muted2: "#8a857e", placeholder: "#6f6b65",
  line: "rgba(255,255,255,0.1)", line2: "rgba(255,255,255,0.14)", disabled: "#3a3a3a",
  danger: "#ff6b6b", accent: ACCENT, onAccent: "#ffffff",
};
export const light: typeof dark = {
  bg: "#faf8f5", card: "#ffffff", input: "#f1ede7", hover: "#f1ede7", active: "#ece7e0",
  fg: "#141414", fg2: "#3b3833", muted: "#6b665f", muted2: "#7a756e", placeholder: "#9a958d",
  line: "rgba(0,0,0,0.1)", line2: "rgba(0,0,0,0.14)", disabled: "#dcd7cf",
  danger: "#c62828", accent: ACCENT, onAccent: "#ffffff",
};
export type Theme = typeof dark;

export function useTheme(): Theme {
  return useColorScheme() === "light" ? light : dark;
}
