import { Text } from "@/components/AppText";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Platform, View , Pressable, ActivityIndicator } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { useSSO } from "@clerk/expo/experimental";
import { useSignInWithApple } from "@clerk/expo/apple";
import { Image } from "expo-image";
import { Body, useAuthLook, web } from "@/components/ui";
import { useTheme } from "@/theme";
import { pt, SCALE } from "@/lib/scale";

const GOOGLE_G = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>');
const APPLE = (c: string) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 512"><path fill="${c}" d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/></svg>`);

function Pill({ label, onPress, busy, disabled, icon }: { label: string; onPress: () => void; busy: boolean; disabled: boolean; icon: string }) {
  const t = useTheme();
  const auth = useAuthLook();
  return (
    <Pressable onPress={onPress} disabled={disabled} style={{ minHeight: auth ? 46 : 52, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.mode === "dark" ? "#1a1a1a" : "#ffffff", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, opacity: disabled && !busy ? 0.5 : 1 }}>
      {busy ? <ActivityIndicator color={t.fg} /> : <><Image source={{ uri: icon }} style={{ width: 20, height: 20 }} contentFit="contain" /><Text style={[{ color: t.fg }, auth ? web(15, 500) : { fontSize: pt(13), fontWeight: "500" }]}>{label}</Text></>}
    </Pressable>
  );
}

WebBrowser.maybeCompleteAuthSession();

// Google (opens the sign-in page in the phone's browser sheet) and Apple (the phone's own Sign in with Apple sheet, iPhone only).
// Both create the account when there is none yet, so this one pair of buttons serves sign-in and sign-up.
export function SocialButtons({ welcome }: { welcome?: boolean } = {}) {
  const t = useTheme();
  const router = useRouter();
  const { startSSOFlow } = useSSO();
  const { startAppleAuthenticationFlow } = useSignInWithApple();
  const [busy, setBusy] = useState<"" | "google" | "apple">("");
  const [error, setError] = useState("");

  async function google() {
    setError(""); setBusy("google");
    try {
      const r = await startSSOFlow({ strategy: "oauth_google" });
      if (r.createdSessionId) {
        // The session is activated by the hook; the signed-in screen takes over from here.
        router.replace("/");
      }
    } catch (e) {
      setError(messageOf(e, "Google sign-in did not work."));
    } finally { setBusy(""); }
  }
  async function apple() {
    setError(""); setBusy("apple");
    try {
      const { createdSessionId, setActive } = await startAppleAuthenticationFlow();
      if (createdSessionId && setActive) { await setActive({ session: createdSessionId }); router.replace("/"); }
    } catch (e) {
      // Closing the Apple sheet is not an error worth showing.
      if ((e as { code?: string })?.code === "ERR_REQUEST_CANCELED") return;
      setError(messageOf(e, "Sign in with Apple did not work."));
    } finally { setBusy(""); }
  }

  if (welcome) {
    const u = (n: number) => Math.round(n * SCALE * 10) / 10;
    const big = { borderRadius: u(43), flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "center" as const, gap: u(10) };
    return (
      <View style={{ gap: u(30) }}>
        {Platform.OS === "ios" ? (
          <Pressable onPress={apple} disabled={!!busy} style={[big, { height: u(85), backgroundColor: t.accent }]}>
            {busy === "apple" ? <ActivityIndicator color={t.onAccent} /> : <><Text style={{ color: t.onAccent, fontSize: u(23), fontFamily: "Inter_600SemiBold" }}>Continue with Apple</Text><Image source={{ uri: APPLE(t.onAccent) }} style={{ width: u(28), height: u(28) }} contentFit="contain" /></>}
          </Pressable>
        ) : null}
        <Pressable onPress={google} disabled={!!busy} style={[big, { height: u(85) }, t.mode === "dark" ? { backgroundColor: "rgba(255,255,255,0.14)", borderWidth: 1, borderColor: "rgba(255,255,255,0.22)" } : { backgroundColor: "#f1ede7", borderWidth: 1, borderColor: "rgba(0,0,0,0.1)" }]}>
          {busy === "google" ? <ActivityIndicator color={t.fg} /> : <><Image source={{ uri: GOOGLE_G }} style={{ width: u(34), height: u(34) }} contentFit="contain" /><Text style={{ color: t.fg, fontSize: u(23), fontFamily: "Inter_600SemiBold" }}>Continue with Google</Text></>}
        </Pressable>
        {error ? <Body danger>{error}</Body> : null}
      </View>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      {Platform.OS === "ios" ? <Pill label="Continue with Apple" onPress={apple} busy={busy === "apple"} disabled={!!busy} icon={APPLE(t.mode === "dark" ? "#ffffff" : "#000000")} /> : null}
      <Pill label="Continue with Google" onPress={google} busy={busy === "google"} disabled={!!busy} icon={GOOGLE_G} />
      {error ? <Body danger>{error}</Body> : null}
    </View>
  );
}

function messageOf(e: unknown, fallback: string): string {
  const x = e as { errors?: { longMessage?: string; message?: string }[]; message?: string };
  return x?.errors?.[0]?.longMessage || x?.errors?.[0]?.message || x?.message || fallback;
}
