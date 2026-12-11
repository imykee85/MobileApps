import { pt } from "@/lib/scale";
import { useSignIn } from "@clerk/expo";
import { Link, useRouter } from "expo-router";
import { Eye, EyeOff } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { AuthShell, Divider } from "@/components/AuthShell";
import { SocialButtons } from "@/components/SocialButtons";
import { Body, Button, Field } from "@/components/ui";
import { useTheme } from "@/theme";

type Step = "form" | "code" | "forgot" | "reset-code" | "reset-new";

// The email sign-in background: one of these is picked at random each time the screen opens.
const PHOTOS = [require("../../../assets/signin/bg-1.png"), require("../../../assets/signin/bg-2.jpg"), require("../../../assets/signin/bg-3.png"), require("../../../assets/signin/bg-4.png"), require("../../../assets/signin/bg-5.png")];

// The website's sign-in card: Google first, then email and password, the one-more-step email code on a new device, and "Forgot password?".
export default function SignIn() {
  const t = useTheme();
  const { signIn, fetchStatus } = useSignIn();
  const router = useRouter();
  const [emailAddress, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [code, setCode] = useState("");
  const [step, setStep] = useState<Step>("form");
  const [photo] = useState(() => PHOTOS[Math.floor(Math.random() * PHOTOS.length)]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const busy = fetchStatus === "fetching";
  const msg = (e: { longMessage?: string; message?: string } | null | undefined, fb: string) => e?.longMessage || e?.message || fb;

  async function done() {
    if (signIn.status === "complete") await signIn.finalize({ navigate: () => router.replace("/") });
  }
  async function submit() {
    setError("");
    const r = await signIn.password({ emailAddress, password });
    if (r.error) { setError(msg(r.error, "Could not sign in.")); return; }
    if (signIn.status === "needs_client_trust") { await signIn.mfa.sendEmailCode(); setStep("code"); return; }
    if (signIn.status === "needs_second_factor") { setError("This account needs a second step the app does not support yet. Sign in on the website."); return; }
    await done();
  }
  async function verify() {
    setError("");
    const r = await signIn.mfa.verifyEmailCode({ code });
    if (r.error) { setError(msg(r.error, "That code did not work.")); return; }
    await done();
  }
  async function startReset() {
    setError(""); setNotice("");
    const c = await signIn.create({ identifier: emailAddress });
    if (c.error) { setError(msg(c.error, "We could not find that account.")); return; }
    const r = await signIn.resetPasswordEmailCode.sendCode();
    if (r.error) { setError(msg(r.error, "Could not send the code.")); return; }
    setCode(""); setStep("reset-code");
  }
  async function resetVerify() {
    setError("");
    const r = await signIn.resetPasswordEmailCode.verifyCode({ code });
    if (r.error) { setError(msg(r.error, "That code did not work.")); return; }
    setPassword(""); setStep("reset-new");
  }
  async function resetSubmit() {
    setError("");
    const r = await signIn.resetPasswordEmailCode.submitPassword({ password });
    if (r.error) { setError(msg(r.error, "Could not set the new password.")); return; }
    await done();
  }

  const label = (text: string) => <Text style={{ color: t.fg, fontSize: pt(15), fontWeight: "600" }}>{text}</Text>;
  const err = error ? <Body danger>{error}</Body> : null;

  if (step === "code") return (
    <AuthShell title="one more step" subtitle={`We sent a code to ${emailAddress || "your email"}.`}>
      <Field value={code} onChangeText={setCode} placeholder="6-digit code" keyboardType="number-pad" />
      <Button label="Continue" onPress={verify} busy={busy} disabled={code.length < 6} />
      {err}
    </AuthShell>
  );
  if (step === "forgot") return (
    <AuthShell title="forgot password" subtitle="Enter your email and we will send you a code." back>
      <View style={{ gap: 6 }}>{label("Email")}<Field value={emailAddress} onChangeText={setEmail} placeholder="you@studio.com" keyboardType="email-address" autoComplete="email" /></View>
      <Button label="Send the code" onPress={startReset} busy={busy} disabled={!emailAddress} />
      <Pressable onPress={() => setStep("form")}><Body muted>Back to sign in</Body></Pressable>
      {err}
    </AuthShell>
  );
  if (step === "reset-code") return (
    <AuthShell title="check your inbox" subtitle={`We sent a 6-digit code to ${emailAddress}.`}>
      <Field value={code} onChangeText={setCode} placeholder="6-digit code" keyboardType="number-pad" />
      <Button label="Continue" onPress={resetVerify} busy={busy} disabled={code.length < 6} />
      {err}
    </AuthShell>
  );
  if (step === "reset-new") return (
    <AuthShell title="new password" subtitle="Choose a new password for your account.">
      <Field value={password} onChangeText={setPassword} placeholder="New password (8 or more characters)" secureTextEntry autoComplete="new-password" />
      <Button label="Save and sign in" onPress={resetSubmit} busy={busy} disabled={password.length < 8} />
      {err}
    </AuthShell>
  );

  return (
    <AuthShell title="sign in" subtitle="Welcome back. Enter your credentials to continue." photo={photo}>
      <SocialButtons />
      <Divider label="or continue with email" />
      <View style={{ gap: 6 }}>{label("Email")}<Field value={emailAddress} onChangeText={setEmail} placeholder="you@studio.com" keyboardType="email-address" autoComplete="email" /></View>
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>{label("Password")}<Pressable onPress={() => { setError(""); setStep("forgot"); }}><Text style={{ color: t.muted, fontSize: pt(15) }}>Forgot password?</Text></Pressable></View>
        <View>
          <Field value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry={!show} autoComplete="password" style={{ paddingRight: 46 }} />
          <Pressable hitSlop={10} onPress={() => setShow((s) => !s)} style={{ position: "absolute", right: 14, top: 15 }}>{show ? <EyeOff size={20} color={t.muted} /> : <Eye size={20} color={t.muted} />}</Pressable>
        </View>
      </View>
      <Button label="Sign in" onPress={submit} busy={busy} disabled={!emailAddress || !password} />
      {notice ? <Body muted>{notice}</Body> : null}
      {err}
      <Link href="/sign-up" style={{ textAlign: "center" }}><Text style={{ color: t.muted, fontSize: pt(15) }}>Don&apos;t have an account? <Text style={{ color: t.fg, textDecorationLine: "underline", fontWeight: "600", fontSize: pt(15) }}>Create one</Text></Text></Link>
    </AuthShell>
  );
}
