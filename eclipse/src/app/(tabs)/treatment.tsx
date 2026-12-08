import { useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { Text } from "@/components/AppText";
import * as Clipboard from "expo-clipboard";
import { ChatBody, ChatBox, useSimpleChat } from "@/components/SimpleChat";
import { Page } from "@/components/Shell";
import { Card, Chip, Muted } from "@/components/kit";
import { useApi } from "@/lib/api";
import { useTheme } from "@/theme";

type Plan = { title: string; logline: string; audience: string; goal: string; tone: string; look: string; structure: string[]; notes: string };
const MODES = [{ id: "brief", label: "Brief", hint: "Paste your brief. I will pick out goals, audience and requirements, then suggest concepts." }, { id: "concept", label: "Concept", hint: "Shape and challenge an idea." }, { id: "guide", label: "Guide", hint: "I will guide you with one question at a time." }];

export default function Treatment() {
  const t = useTheme();
  const api = useApi();
  const [mode, setMode] = useState(MODES[0]);
  const [plan, setPlan] = useState<Plan | null>(null);
  const planRef = useRef<Plan | null>(null);
  const chat = useSimpleChat(async (h) => {
    const r = await api.post<{ text: string; treatment?: Plan }>("/api/treatment/chat", { mode: mode.id, messages: h.map((m) => ({ role: m.role, text: m.text })), treatment: planRef.current ?? undefined });
    if (r.treatment) { planRef.current = r.treatment; setPlan(r.treatment); }
    return r.text;
  });
  const copy = () => plan && Clipboard.setStringAsync([plan.title, plan.logline, `Audience: ${plan.audience}`, `Goal: ${plan.goal}`, `Tone: ${plan.tone}`, `Look: ${plan.look}`, ...plan.structure.map((s, i) => `${i + 1}. ${s}`), plan.notes].filter(Boolean).join("\n"));
  return (
    <Page title="Treatment" scroll={false} pad={false} footer={<ChatBox onSend={chat.send} busy={chat.busy} error={chat.error} placeholder="Paste your brief..." />}>
      <View style={{ paddingHorizontal: 16, paddingTop: 10, gap: 8 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{MODES.map((m) => <Chip key={m.id} label={m.label} active={m.id === mode.id} onPress={() => setMode(m)} />)}</ScrollView>
        <Muted>{mode.hint}</Muted>
      </View>
      <ChatBody msgs={chat.msgs} busy={chat.busy} empty={<Muted>Paste or write your brief, and the plan builds below the chat as we talk.</Muted>} />
      {plan && plan.title ? (
        <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
          <Card style={{ gap: 4 }}>
            <Text style={{ color: t.fg, fontSize: 18, fontWeight: "700" }}>{plan.title}</Text>
            {plan.logline ? <Muted>{plan.logline}</Muted> : null}
            {plan.structure.slice(0, 5).map((s, i) => <Text key={i} style={{ color: t.fg2 }}>{i + 1}. {s}</Text>)}
            <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}><Chip label="Copy plan" onPress={copy} /></View>
          </Card>
        </View>
      ) : null}
    </Page>
  );
}
