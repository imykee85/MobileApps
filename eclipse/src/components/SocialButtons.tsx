import { useRouter } from "expo-router";
import { useState } from "react";
import { Platform, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { useSSO } from "@clerk/expo/experimental";
import { useSignInWithApple } from "@clerk/expo/apple";
import { Body, Button } from "@/components/ui";

WebBrowser.maybeCompleteAuthSession();

// Google (opens the sign-in page in the phone's browser sheet) and Apple (the phone's own Sign in with Apple sheet, iPhone only).
// Both create the account when there is none yet, so this one pair of buttons serves sign-in and sign-up.
export function SocialButtons() {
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

  return (
    <View style={{ gap: 12 }}>
      <Body muted>or</Body>
      {Platform.OS === "ios" ? <Button secondary label="Continue with Apple" onPress={apple} busy={busy === "apple"} disabled={!!busy} /> : null}
      <Button secondary label="Continue with Google" onPress={google} busy={busy === "google"} disabled={!!busy} />
      {error ? <Body danger>{error}</Body> : null}
    </View>
  );
}

function messageOf(e: unknown, fallback: string): string {
  const x = e as { errors?: { longMessage?: string; message?: string }[]; message?: string };
  return x?.errors?.[0]?.longMessage || x?.errors?.[0]?.message || x?.message || fallback;
}
