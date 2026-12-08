import { ClerkProvider, useAuth } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Body, Screen, Title } from "@/components/ui";
import { CLERK_KEY } from "@/lib/config";
import { ScaleView } from "@/components/ScaleView";
import { ThemeProvider, useTheme } from "@/theme";

// One step bigger text everywhere: every Text gets +1 on its font size (and line height when set).
const TEXT_STEP = 1;
const T = Text as unknown as { render: (props: { style?: unknown }, ref: unknown) => unknown; __bumped?: boolean };
if (!T.__bumped && typeof T.render === "function") {
  T.__bumped = true;
  const orig = T.render;
  T.render = function (props, ref) {
    const f = StyleSheet.flatten(props.style as never) as { fontSize?: number; lineHeight?: number } | undefined;
    const next = f && f.fontSize ? { ...props, style: [props.style, { fontSize: f.fontSize + TEXT_STEP, ...(f.lineHeight ? { lineHeight: f.lineHeight + TEXT_STEP } : null) }] } : props;
    return orig.call(this, next, ref);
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
  // A missing key shows a plain message instead of crashing the app on launch.
  if (!CLERK_KEY) return <Screen><Title>Setup needed</Title><Body muted>Set EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY in eclipse/.env (see .env.example), then restart.</Body></Screen>;
  return (
    <ThemeProvider>
      <ClerkProvider publishableKey={CLERK_KEY} tokenCache={tokenCache}>
        <Bar />
        <ScaleView insets><Routes /></ScaleView>
      </ClerkProvider>
    </ThemeProvider>
  );
}
