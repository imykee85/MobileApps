import { useAuth, useUser } from "@clerk/expo";
import * as Linking from "expo-linking";
import { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { Text } from "@/components/AppText";
import { Page } from "@/components/Shell";
import { Card, Chip, Heading, Label, Muted, Row } from "@/components/kit";
import { Button } from "@/components/ui";
import { useApi } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { credits } from "@/lib/hooks";
import type { Credits } from "@/lib/types";
import { useTheme, useThemePref } from "@/theme";

export default function Settings() {
  const t = useTheme();
  const api = useApi();
  const { user } = useUser();
  const { signOut } = useAuth();
  const { pref, setPref } = useThemePref();
  const [c, setC] = useState<Credits | null>(null);
  useEffect(() => { api.get<Credits>("/api/credits").then(setC).catch(() => {}); }, [api]);
  const web = (path: string) => Linking.openURL(`${API_URL}${path}`);
  return (
    <Page title="Settings">
      <Card style={{ gap: 4 }}><Text style={{ color: t.fg, fontSize: 18, fontWeight: "700" }}>{user?.fullName || user?.primaryEmailAddress?.emailAddress}</Text><Muted>{user?.primaryEmailAddress?.emailAddress}</Muted></Card>

      <Label>Appearance</Label>
      <View style={{ flexDirection: "row", gap: 8 }}>{(["dark", "light", "system"] as const).map((p) => <Chip key={p} label={p === "dark" ? "Dark" : p === "light" ? "Light" : "System"} active={pref === p} onPress={() => setPref(p)} />)}</View>

      <Label>Billing</Label>
      <Card style={{ gap: 6 }}>
        <Heading>{c ? credits(c.balance).toLocaleString("en-US") : "..."} credits</Heading>
        {c?.freeImages ? <Muted>{c.freeImages} free image generations left</Muted> : null}
        {c?.lockedTopup ? <Muted>{credits(c.lockedTopup)} top-up credits are saved. They unlock when you subscribe to a plan.</Muted> : null}
      </Card>
      <Row label="Manage plan and top up" sub="Plans, top-ups and payment methods are on the website." onPress={() => web("/settings?tab=billing")} />

      <Label>Account</Label>
      <Row label="Profile, security and team" sub="Change your name, password or team on the website." onPress={() => web("/settings")} />
      <Row label="API keys and connected apps" onPress={() => web("/settings?tab=api")} />
      <Row label="Terms of Use" onPress={() => web("/terms")} />
      <Row label="Privacy Policy" onPress={() => web("/privacy")} />
      <Button label="Log out" secondary onPress={() => signOut()} />
      <Button label="Delete account" secondary onPress={() => Alert.alert("Delete your account?", "This removes your projects, creations and credits for good. You will finish it on the website.", [{ text: "Cancel", style: "cancel" }, { text: "Continue", style: "destructive", onPress: () => web("/settings") }])} />
    </Page>
  );
}
