import { reportTouch } from "@/lib/atlas/look";
import { ClerkProvider, useAuth } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, useFonts } from "@expo-google-fonts/inter";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { AlertHost } from "@/components/AppAlert";
import { CreateMenu } from "@/components/CreateMenu";
import { NativeTabBar, nativeTabBar } from "@/components/NativeTabBar";
import { ResumeRoute } from "@/components/ResumeRoute";
import { warmWhyEclipse } from "@/components/WhyEclipse";
import { RightsGateHost } from "@/components/RightsGate";
import { Body, Screen, Title } from "@/components/ui";
import { useOwnPhone } from "@/lib/account";
import { CLERK_KEY } from "@/lib/config";
import { ScaleView } from "@/components/ScaleView";
import { ThemeProvider, useTheme } from "@/theme";

// The web app is set in Inter; the app uses the same font so text has the same width and weight.
function Routes() {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const t = useTheme();
  // Coming back from another app the session check can blink. The last settled answer is kept meanwhile, so the screens are not torn down and the person is not sent to the dashboard.
  const [settled, setSettled] = useState<{ signed: boolean; user: string | null } | null>(null);
  const now = isLoaded && typeof isSignedIn === "boolean" ? { signed: isSignedIn, user: userId ?? null } : settled;
  if (now && (now.signed !== settled?.signed || now.user !== settled?.user)) setSettled(now);
  const own = useOwnPhone(now?.user); // the last person's things are gone before the screens open
  const inside = !!now?.signed && own;
  // The first screens wait for the answer. After that they stay up (someone signing in keeps the sign-in screen for the moment it takes).
  const [shown, setShown] = useState(false);
  if (!shown && now && now.signed === inside) setShown(true);
  if (!shown) return <View style={{ flex: 1, backgroundColor: t.bg, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={t.accent} /></View>;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }}>
      <Stack.Protected guard={inside}><Stack.Screen name="(tabs)" /><Stack.Screen name="onboarding" /></Stack.Protected>
      <Stack.Protected guard={!inside}><Stack.Screen name="(auth)" /></Stack.Protected>
    </Stack>
  );
}

/** The phone's own tab bar and the Create menu, over the screens of a signed-in person. */
function PhoneTabBar() { const { isSignedIn } = useAuth(); return isSignedIn ? <>{nativeTabBar ? <NativeTabBar /> : null}<CreateMenu /></> : null; }

function Bar() { const t = useTheme(); return <StatusBar style={t.mode === "dark" ? "light" : "dark"} />; }

export default function RootLayout() {
  const [fontsReady] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  useEffect(() => { if (CLERK_KEY) warmWhyEclipse(); }, []);
  // A missing key shows a plain message instead of crashing the app on launch.
  if (!CLERK_KEY) return <Screen><Title>Setup needed</Title><Body muted>Set EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY in eclipse/.env (see .env.example), then restart.</Body></Screen>;
  if (!fontsReady) return <View style={{ flex: 1, backgroundColor: "#000" }} />;
  return (
    <ThemeProvider>
      <ClerkProvider publishableKey={CLERK_KEY} tokenCache={tokenCache}>
        <Bar />
        <View style={{ flex: 1 }} onTouchStartCapture={(e) => reportTouch(e.nativeEvent.pageX, e.nativeEvent.pageY)} onTouchMoveCapture={(e) => reportTouch(e.nativeEvent.pageX, e.nativeEvent.pageY)}><ScaleView insets><Routes /><ResumeRoute /></ScaleView><PhoneTabBar /></View>
        <AlertHost />
        <RightsGateHost />
      </ClerkProvider>
    </ThemeProvider>
  );
}
