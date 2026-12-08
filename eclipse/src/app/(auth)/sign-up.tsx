import { useSignUp } from "@clerk/expo";
import { Link, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Body, Button, Field, Screen, Title } from "@/components/ui";
import { SocialButtons } from "@/components/SocialButtons";

// Email and password, then the 6-digit code Clerk emails (the website's "check your inbox" step).
export default function SignUp() {
  const { signUp, fetchStatus } = useSignUp();
  const router = useRouter();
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
    if (signUp.status === "complete") await signUp.finalize({ navigate: () => router.replace("/") });
  }

  return (
    <Screen>
      <Title>{needCode ? "Check your inbox" : "Create your account"}</Title>
      {needCode ? (
        <View style={{ gap: 12 }}>
          <Body muted>We sent a 6-digit code to {emailAddress}.</Body>
          <Field value={code} onChangeText={setCode} placeholder="6-digit code" keyboardType="number-pad" />
          <Button label="Verify email" onPress={verify} busy={busy} disabled={code.length < 6} />
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          <Field value={emailAddress} onChangeText={setEmail} placeholder="Email" keyboardType="email-address" autoComplete="email" />
          <Field value={password} onChangeText={setPassword} placeholder="Password (8 or more characters)" secureTextEntry autoComplete="new-password" />
          <Button label="Sign up" onPress={submit} busy={busy} disabled={!emailAddress || password.length < 8} />
          <Link href="/sign-in"><Body muted>Already have an account? Log in</Body></Link>
          <SocialButtons />
        </View>
      )}
      {error ? <Body danger>{error}</Body> : null}
    </Screen>
  );
}
