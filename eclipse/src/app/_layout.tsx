import { reportTouch } from "@/lib/atlas/look";
import { ClerkProvider, useAuth } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, useFonts } from "@expo-google-fonts/inter";
import { useEffect, useRef } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { AlertHost } from "@/components/AppAlert";
import { ResumeRoute } from "@/components/ResumeRoute";
import { warmWhyEclipse } from "@/components/WhyEclipse";
import { RightsGateHost } from "@/components/RightsGate";
import { Text, TextInput } from "@/components/AppText";
import { Body, Screen, Title } from "@/components/ui";
import { CLERK_KEY } from "@/lib/config";
import { SCALE } from "@/lib/scale";
import { ScaleView } from "@/components/ScaleView";
import { ThemeProvider, useTheme } from "@/theme";

// The web app is set in Inter; the app uses the same font so text has the same width and weight.
const FAMILY: Record<string, string> = { "400": "Inter_400Regular", normal: "Inter_400Regular", "500": "Inter_500Medium", "600": "Inter_600SemiBold", "700": "Inter_700Bold", bold: "Inter_700Bold", "800": "Inter_700Bold", "900": "Inter_700Bold" };
function Routes() {
  const { isLoaded, isSignedIn } = useAuth();
  const t = useTheme();
  // Coming back from another app the session check can blink (not loaded, or briefly not signed in). Keep the last settled answer so the screens are not torn down and the person is not sent to the dashboard.
  const settled = useRef<boolean | null>(null);
  if (isLoaded && typeof isSignedIn === "boolean") settled.current = isSignedIn;
  if (settled.current !== null) {
    const signed = settled.current;
    return (
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }}>
        <Stack.Protected guard={signed}><Stack.Screen name="(tabs)" /><Stack.Screen name="onboarding" /></Stack.Protected>
        <Stack.Protected guard={!signed}><Stack.Screen name="(auth)" /></Stack.Protected>
      </Stack>
    );
  }
  if (!isLoaded) return <View style={{ flex: 1, backgroundColor: t.bg, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={t.accent} /></View>;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }}>
      <Stack.Protected guard={!!isSignedIn}><Stack.Screen name="(tabs)" /><Stack.Screen name="onboarding" /></Stack.Protected>
      <Stack.Protected guard={!isSignedIn}><Stack.Screen name="(auth)" /></Stack.Protected>
    </Stack>
  );
}

function Bar() { const t = useTheme(); return <StatusBar style={t.mode === "dark" ? "light" : "dark"} />; }

export default function RootLayout() {
  const [fontsReady] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  // A missing key shows a plain message instead of crashing the app on launch.
  if (!CLERK_KEY) return <Screen><Title>Setup needed</Title><Body muted>Set EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY in eclipse/.env (see .env.example), then restart.</Body></Screen>;
  useEffect(() => { warmWhyEclipse(); }, []);
  if (!fontsReady) return <View style={{ flex: 1, backgroundColor: "#000" }} />;
  return (
    <ThemeProvider>
      <ClerkProvider publishableKey={CLERK_KEY} tokenCache={tokenCache}>
        <Bar />
        <View style={{ flex: 1 }} onTouchStartCapture={(e) => reportTouch(e.nativeEvent.pageX, e.nativeEvent.pageY)} onTouchMoveCapture={(e) => reportTouch(e.nativeEvent.pageX, e.nativeEvent.pageY)}><ScaleView insets><Routes /><ResumeRoute /></ScaleView></View>
        <AlertHost />
        <RightsGateHost />
      </ClerkProvider>
    </ThemeProvider>
  );
}
