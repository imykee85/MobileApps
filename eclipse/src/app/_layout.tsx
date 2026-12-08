import { ClerkProvider, useAuth } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, useFonts } from "@expo-google-fonts/inter";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Body, Screen, Title } from "@/components/ui";
import { CLERK_KEY } from "@/lib/config";
import { ScaleView } from "@/components/ScaleView";
import { ThemeProvider, useTheme } from "@/theme";

// The web app is set in Inter; the app uses the same font so text has the same width and weight.
const FAMILY: Record<string, string> = { "400": "Inter_400Regular", normal: "Inter_400Regular", "500": "Inter_500Medium", "600": "Inter_600SemiBold", "700": "Inter_700Bold", bold: "Inter_700Bold", "800": "Inter_700Bold", "900": "Inter_700Bold" };
const T = Text as unknown as { render: (props: { style?: unknown }, ref: unknown) => unknown; __inter?: boolean };
if (!T.__inter && typeof T.render === "function") {
  T.__inter = true;
  const orig = T.render;
  T.render = function (props, ref) {
    const f = StyleSheet.flatten(props.style as never) as { fontFamily?: string; fontWeight?: string | number; fontSize?: number; lineHeight?: number } | undefined;
    if (f && f.fontFamily) return orig.call(this, props, ref);
    const fam = FAMILY[String(f?.fontWeight ?? "400")] ?? "Inter_400Regular";
    return orig.call(this, { ...props, style: [props.style, { fontFamily: fam, fontWeight: "normal" }, f && !f.lineHeight ? { lineHeight: Math.round((f.fontSize ?? 14) * 1.5) } : null] }, ref);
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
