import { ClerkProvider, useAuth } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, useFonts } from "@expo-google-fonts/inter";
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from "react-native";
import { Body, Screen, Title } from "@/components/ui";
import { CLERK_KEY } from "@/lib/config";
import { SCALE } from "@/lib/scale";
import { ScaleView } from "@/components/ScaleView";
import { ThemeProvider, useTheme } from "@/theme";

// The web app is set in Inter; the app uses the same font so text has the same width and weight.
const FAMILY: Record<string, string> = { "400": "Inter_400Regular", normal: "Inter_400Regular", "500": "Inter_500Medium", "600": "Inter_600SemiBold", "700": "Inter_700Bold", bold: "Inter_700Bold", "800": "Inter_700Bold", "900": "Inter_700Bold" };
// Apple's standard text sizes (points on the real screen): Caption 2 11, Caption 1 12, Footnote 13, Subhead 15, Callout 16, Body/Headline 17, Title 3 20, Title 2 22, Title 1 28, Large Title 34.
// The app draws at SCALE, so each authored size snaps to the nearest standard size on screen and is divided by SCALE.
const APPLE = [11, 12, 13, 15, 16, 17, 20, 22, 28, 34];
const snap = (css: number) => { const s = css * SCALE; let best = APPLE[0]; for (const a of APPLE) if (Math.abs(a - s) < Math.abs(best - s)) best = a; return s > 34 ? css : best / SCALE; };
// Text stays at the app's own sizes whatever size the person sets on the phone (Settings, Display & Brightness, Text Size).
(TextInput as unknown as { defaultProps?: object }).defaultProps = { ...((TextInput as unknown as { defaultProps?: object }).defaultProps ?? {}), allowFontScaling: false };
const T = Text as unknown as { render: (props: { style?: unknown; allowFontScaling?: boolean }, ref: unknown) => unknown; __inter?: boolean };
if (!T.__inter && typeof T.render === "function") {
  T.__inter = true;
  const orig = T.render;
  T.render = function (props, ref) {
    const f = StyleSheet.flatten(props.style as never) as { fontFamily?: string; fontWeight?: string | number; fontSize?: number; lineHeight?: number } | undefined;
    if (f && f.fontFamily) return orig.call(this, props, ref);
    const fam = FAMILY[String(f?.fontWeight ?? "400")] ?? "Inter_400Regular";
    const size = snap(f?.fontSize ?? 14);
    return orig.call(this, { ...props, allowFontScaling: false, style: [props.style, { fontFamily: fam, fontWeight: "normal", fontSize: size, lineHeight: f?.lineHeight && f.fontSize ? Math.round(f.lineHeight * size / f.fontSize) : Math.round(size * 1.3) }] }, ref);
  };
}

function Routes() {
  const { isLoaded, isSignedIn } = useAuth();
  const t = useTheme();
  if (!isLoaded) return <View style={{ flex: 1, backgroundColor: t.bg, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={t.accent} /></View>;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }}>
      <Stack.Protected guard={!!isSignedIn}><Stack.Screen name="(tabs)" /></Stack.Protected>
      <Stack.Protected guard={!isSignedIn}><Stack.Screen name="(auth)" /></Stack.Protected>
    </Stack>
  );
}

function Bar() { const t = useTheme(); return <StatusBar style={t.mode === "dark" ? "light" : "dark"} />; }

export default function RootLayout() {
  const [fontsReady] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  // A missing key shows a plain message instead of crashing the app on launch.
  if (!CLERK_KEY) return <Screen><Title>Setup needed</Title><Body muted>Set EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY in eclipse/.env (see .env.example), then restart.</Body></Screen>;
  if (!fontsReady) return <View style={{ flex: 1, backgroundColor: "#000" }} />;
  return (
    <ThemeProvider>
      <ClerkProvider publishableKey={CLERK_KEY} tokenCache={tokenCache}>
        <Bar />
        <ScaleView insets><Routes /></ScaleView>
      </ClerkProvider>
    </ThemeProvider>
  );
}
