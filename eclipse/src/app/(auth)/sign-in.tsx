import { useSignIn } from "@clerk/expo";
import { Link, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Body, Button, Field, Screen, Title } from "@/components/ui";
import { SocialButtons } from "@/components/SocialButtons";

// Email and password, plus the one-more-step email code Clerk asks for on a new device (the same flow as the website's sign-in card).
export default function SignIn() {
  const { signIn, fetchStatus } = useSignIn();
  const router = useRouter();
  const [emailAddress, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [needCode, setNeedCode] = useState(false);
  const [error, setError] = useState("");
  const busy = fetchStatus === "fetching";

  async function done() {
    if (signIn.status === "complete") await signIn.finalize({ navigate: () => router.replace("/") });
  }
  async function submit() {
    setError("");
    const r = await signIn.password({ emailAddress, password });
    if (r.error) { setError(r.error.longMessage || r.error.message || "Could not sign in."); return; }
    if (signIn.status === "needs_client_trust") { await signIn.mfa.sendEmailCode(); setNeedCode(true); return; }
    if (signIn.status === "needs_second_factor") { setError("This account needs a second step the app does not support yet. Sign in on the website."); return; }
    await done();
  }
  async function verify() {
    setError("");
    const r = await signIn.mfa.verifyEmailCode({ code });
    if (r.error) { setError(r.error.longMessage || r.error.message || "That code did not work."); return; }
    await done();
  }

  return (
    <Screen>
      <Title>{needCode ? "One more step" : "Welcome back"}</Title>
      {needCode ? (
        <View style={{ gap: 12 }}>
          <Body muted>We sent a code to your email.</Body>
          <Field value={code} onChangeText={setCode} placeholder="6-digit code" keyboardType="number-pad" />
          <Button label="Continue" onPress={verify} busy={busy} disabled={code.length < 6} />
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          <Field value={emailAddress} onChangeText={setEmail} placeholder="Email" keyboardType="email-address" autoComplete="email" />
          <Field value={password} onChangeText={setPassword} placeholder="Password" secureTextEntry autoComplete="password" />
          <Button label="Log in" onPress={submit} busy={busy} disabled={!emailAddress || !password} />
          <Link href="/sign-up"><Body muted>New here? Create an account</Body></Link>
          <SocialButtons />
        </View>
      )}
      {error ? <Body danger>{error}</Body> : null}
    </Screen>
  );
}
