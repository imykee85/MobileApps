import { useState } from "react";
import { ScrollView, View } from "react-native";
import { ChatBody, ChatBox, useSimpleChat } from "@/components/SimpleChat";
import { Page } from "@/components/Shell";
import { Chip, Muted } from "@/components/kit";
import { useApi } from "@/lib/api";

const ENGINES = [{ id: "master", name: "AI Master Engine", hint: "Analyze pictures and write, improve and structure image prompts." }, { id: "kling", name: "Kling", hint: "One production-ready Kling video prompt." }, { id: "seedance", name: "Seedance", hint: "Seedance 2.5 storyboard director." }];

export default function Prompts() {
  const api = useApi();
  const [engine, setEngine] = useState(ENGINES[0]);
  const chat = useSimpleChat(async (h) => (await api.post<{ text: string }>("/api/prompts/chat", { engine: engine.id, messages: h.map((m) => ({ role: m.role, content: m.text })) })).text);
  return (
    <Page title="Prompts" scroll={false} pad={false} footer={<ChatBox onSend={chat.send} busy={chat.busy} error={chat.error} placeholder="Describe the idea..." />}>
      <View style={{ paddingHorizontal: 16, paddingTop: 10, gap: 8 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{ENGINES.map((e) => <Chip key={e.id} label={e.name} active={e.id === engine.id} onPress={() => { setEngine(e); chat.reset(); }} />)}</ScrollView>
        <Muted>{engine.hint}</Muted>
      </View>
      <ChatBody msgs={chat.msgs} busy={chat.busy} empty={<Muted>Try: a product photo of a perfume bottle on wet stone, soft window light, with the label kept exactly as in my picture.</Muted>} />
    </Page>
  );
}
