import { useEffect, useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/AppText";
import * as SecureStore from "expo-secure-store";
import { Page } from "@/components/Shell";
import { Card, Chip, Heading, Muted, Row, Spinner } from "@/components/kit";
import { useApi } from "@/lib/api";
import { useTheme } from "@/theme";

type Agent = { id: string; name: string; role: string };
const EFFORTS = [{ id: "lite", label: "Lite" }, { id: "pro", label: "Pro" }, { id: "max", label: "Max" }];

export default function Agents() {
  const t = useTheme();
  const api = useApi();
  const [mine, setMine] = useState<Agent[] | null>(null);
  const [effort, setEffort] = useState("pro");
  useEffect(() => { SecureStore.getItemAsync("eclipse-agent-effort").then((v) => v && setEffort(v)).catch(() => {}); api.get<{ items: Agent[] }>("/api/user-agents").then((r) => setMine(r.items ?? [])).catch(() => setMine([])); }, [api]);
  return (
    <Page title="Agents">
      <Muted>Pick the agent you want to work with.</Muted>
      <Text style={{ color: t.muted2, fontSize: 12, fontWeight: "700", letterSpacing: 1.1 }}>EFFORT</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>{EFFORTS.map((e) => <Chip key={e.id} label={e.label} active={effort === e.id} onPress={() => { setEffort(e.id); SecureStore.setItemAsync("eclipse-agent-effort", e.id).catch(() => {}); }} />)}</View>
      <Card style={{ borderColor: t.accent }}><Heading>Atlas</Heading><Muted>Your creative partner. It brainstorms ideas, writes detailed prompts and checks your plans.</Muted></Card>
      {mine === null ? <Spinner /> : mine.map((a) => <Row key={a.id} label={a.name} sub={a.role} />)}
      <Muted>Create your own agents on the website.</Muted>
    </Page>
  );
}
