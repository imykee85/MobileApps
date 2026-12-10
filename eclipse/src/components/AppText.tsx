import { StyleSheet, Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps } from "react-native";
import { SCALE } from "@/lib/scale";

// Every Text and TextInput in the app comes from here. Text stays at the app's own sizes whatever size the person sets on the phone (Settings, Display & Brightness,
// Text Size), so scaling is switched off on every one, and the type is Inter at Apple's standard sizes.
// (React Native 0.88 draws Text with a plain function, so the old patch of Text.render did nothing on the phone and TextInput.defaultProps is ignored by React 19.)
// Apple's standard text sizes (points on the real screen): Caption 2 11, Caption 1 12, Footnote 13, Subhead 15, Callout 16, Body/Headline 17, Title 3 20, Title 2 22, Title 1 28, Large Title 34.
const APPLE = [11, 12, 13, 15, 16, 17, 20, 22, 28, 34];
const snap = (css: number) => { const s = css * SCALE; let best = APPLE[0]; for (const a of APPLE) if (Math.abs(a - s) < Math.abs(best - s)) best = a; return s > 34 ? css : best / SCALE; };
const FAMILY: Record<string, string> = { "400": "Inter_400Regular", normal: "Inter_400Regular", "500": "Inter_500Medium", "600": "Inter_600SemiBold", "700": "Inter_700Bold", bold: "Inter_700Bold", "800": "Inter_700Bold", "900": "Inter_700Bold" };

export function Text(props: TextProps) {
  const f = StyleSheet.flatten(props.style as never) as { fontFamily?: string; fontWeight?: string | number; fontSize?: number; lineHeight?: number } | undefined;
  const keep = { allowFontScaling: false, maxFontSizeMultiplier: 1 };
  if (f && f.fontFamily) return <RNText {...props} {...keep} />;
  const fam = FAMILY[String(f?.fontWeight ?? "400")] ?? "Inter_400Regular";
  const size = snap(f?.fontSize ?? 14);
  const line = f?.lineHeight && f.fontSize ? Math.round((f.lineHeight * size) / f.fontSize) : Math.round(size * 1.3);
  return <RNText {...props} {...keep} style={[props.style, { fontFamily: fam, fontWeight: "normal", fontSize: size, lineHeight: line }]} />;
}

export function TextInput(props: TextInputProps) {
  return <RNTextInput {...props} allowFontScaling={false} maxFontSizeMultiplier={1} />;
}
