import { Text } from "@/components/AppText";
import { useSignUp } from "@clerk/expo";
import { Link, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useState } from "react";
import { View , Pressable } from "react-native";
import * as Linking from "expo-linking";
import { Eye, EyeOff } from "lucide-react-native";
import { AuthShell, Divider } from "@/components/AuthShell";
import { web, Body, Button, Field } from "@/components/ui";
import { API_URL } from "@/lib/config";
import { useTheme } from "@/theme";
import { SocialButtons } from "@/components/SocialButtons";

// the same background as the sign in screen
const PHOTO = require("../../../assets/signin/bg-1.png");

// Email and password, then the 6-digit code Clerk emails (the website's "check your inbox" step).
export default function SignUp() {
  const { signUp, fetchStatus } = useSignUp();
  const router = useRouter();
  const t = useTheme();
  const [show, setShow] = useState(false);
  const [emailAddress, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [needCode, setNeedCode] = useState(false);
  const [error, setError] = useState("");
  const busy = fetchStatus === "fetching";

  async function submit() {
    setError("");
    const r = await signUp.password({ emailAddress, password });
    if (r.error) { setError(r.error.longMessage || r.error.message || "Could not sign up."); return; }
    const s = await signUp.verifications.sendEmailCode();
    if (s.error) { setError(s.error.longMessage || s.error.message || "Could not send the code."); return; }
    setNeedCode(true);
  }
  async function verify() {
    setError("");
    const r = await signUp.verifications.verifyEmailCode({ code });
    if (r.error) { setError(r.error.longMessage || r.error.message || "That code did not work."); return; }
    if (signUp.status === "complete") { await SecureStore.setItemAsync("eclipse-onboarding-pending", "1").catch(() => {}); await signUp.finalize({ navigate: () => router.replace("/onboarding") }); }
  }

  const label = (text: string) => <Text style={[web(13, 500), { color: t.fg }]}>{text}</Text>;
  if (needCode) return (
    <AuthShell title="check your inbox" subtitle={`We sent a 6-digit code to ${emailAddress}.`} photo={PHOTO}>
      <Field value={code} onChangeText={setCode} placeholder="6-digit code" keyboardType="number-pad" />
      <Button label="Verify email" onPress={verify} busy={busy} disabled={code.length < 6} />
      {error ? <Body danger>{error}</Body> : null}
    </AuthShell>
  );
  return (
    <AuthShell title="create account" subtitle="Start creating with Eclipse. It only takes a minute." back photo={PHOTO}>
      <SocialButtons />
      <Divider label="or continue with email" />
      <View style={{ gap: 8 }}>{label("Email")}<Field value={emailAddress} onChangeText={setEmail} placeholder="you@studio.com" keyboardType="email-address" autoComplete="email" /></View>
      <View style={{ gap: 8 }}>
        {label("Password")}
        <View>
          <Field value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry={!show} autoComplete="new-password" style={{ paddingRight: 46 }} />
          <Pressable hitSlop={10} onPress={() => setShow((x) => !x)} style={{ position: "absolute", right: 14, top: 14 }}>{show ? <EyeOff size={20} color={t.muted} /> : <Eye size={20} color={t.muted} />}</Pressable>
        </View>
      </View>
      <Button label="Create account" onPress={submit} busy={busy} disabled={!emailAddress || password.length < 8} />
      <Text style={[web(13, 400, 19), { color: t.muted, textAlign: "center" }]}>By signing up, you agree to the <Text style={[web(13, 400, 19), { color: t.fg, textDecorationLine: "underline" }]} onPress={() => Linking.openURL(`${API_URL}/terms`)}>Terms of Use</Text> and <Text style={[web(13, 400, 19), { color: t.fg, textDecorationLine: "underline" }]} onPress={() => Linking.openURL(`${API_URL}/privacy`)}>Privacy Policy</Text>.</Text>
      {error ? <Body danger>{error}</Body> : null}
      <Link href="/sign-in" style={{ textAlign: "center" }}><Text style={[web(13), { color: t.muted }]}>Already have an account? <Text style={[web(14, 600), { color: t.fg, textDecorationLine: "underline" }]}>Sign in</Text></Text></Link>
    </AuthShell>
  );
}
