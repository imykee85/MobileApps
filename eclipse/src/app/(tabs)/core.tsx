import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowUp, Brain, Clock, Plug, Puzzle, SquarePen, Wrench } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { ChatView } from "@/components/ChatView";
import { Page } from "@/components/Shell";
import { Chip, IconButton, Muted, Row, Sheet } from "@/components/kit";
import { useApi } from "@/lib/api";
import { useCoreChat } from "@/lib/core-chat";
import { useSession } from "@/lib/session";
import { useTheme } from "@/theme";

const MODELS = [{ id: "auto", name: "Auto" }, { id: "claude-opus-5-5", name: "Core Max" }, { id: "claude-sonnet-5-5", name: "Core Pro" }, { id: "claude-haiku-5-5", name: "Core Lite" }];

export default function Core() {
  const t = useTheme();
  const api = useApi();
  const router = useRouter();
  const { current } = useSession();
  const chat = useCoreChat(current?.id);
  const [text, setText] = useState("");
  const [model, setModel] = useState(MODELS[0]);
  const [sheet, setSheet] = useState<"" | "model" | "history">("");
  const [history, setHistory] = useState<{ id: string; title: string }[]>([]);
  useEffect(() => { if (sheet === "history") api.get<{ chats: { id: string; title: string }[] }>("/api/connect/chats").then((r) => setHistory(r.chats ?? [])).catch(() => {}); }, [sheet, api]);
  const { start } = useLocalSearchParams<{ start?: string }>();
  useEffect(() => { if (start && !chat.busy && !chat.lines.length) chat.send(start, model.id); }, [start]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = () => { const m = text.trim(); if (m) { setText(""); chat.send(m, model.id); } };

  const empty = (
    <View style={{ alignItems: "center", gap: 10, paddingTop: 40 }}>
      <Text style={{ color: t.fg, fontSize: 28, fontWeight: "700", textAlign: "center" }}>Your creative computer</Text>
      <Muted style={{ textAlign: "center" }}>Ask for anything, run skills and tools, keep a memory of your work, and send it to your apps.</Muted>
    </View>
  );
  const footer = (
    <View style={{ padding: 12, gap: 8, borderTopWidth: 1, borderTopColor: t.line, backgroundColor: t.bg }}>
      {chat.error ? <Text style={{ color: t.danger, fontSize: 14 }}>{chat.error}</Text> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        <Chip label="Skills" icon={<Puzzle size={15} color={t.fg} />} onPress={() => router.push("/skills")} />
        <Chip label="Tools" icon={<Wrench size={15} color={t.fg} />} onPress={() => router.push("/tools")} />
        <Chip label="Memory" icon={<Brain size={15} color={t.fg} />} onPress={() => router.push("/memory")} />
        <Chip label="Connectors" icon={<Plug size={15} color={t.fg} />} onPress={() => router.push("/connectors")} />
      </ScrollView>
      <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 22, backgroundColor: t.input, padding: 10, gap: 8 }}>
        <TextInput value={text} onChangeText={setText} multiline placeholder="Ask for an image, run a skill, or send something to an app..." placeholderTextColor={t.placeholder} style={{ color: t.fg, fontSize: 16, maxHeight: 110, minHeight: 40 }} />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Chip label={model.name} onPress={() => setSheet("model")} />
          <View style={{ flex: 1 }} />
          <Pressable onPress={go} disabled={chat.busy || !text.trim()} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", opacity: chat.busy || !text.trim() ? 0.5 : 1 }}>
            {chat.busy ? <ActivityIndicator color={t.onAccent} /> : <ArrowUp size={20} color={t.onAccent} />}
          </Pressable>
        </View>
      </View>
    </View>
  );
  return (
    <Page title="Core" footer={footer} scroll={false} pad={false}>
      <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8, paddingHorizontal: 16, paddingTop: 10 }}>
        <IconButton label="History" onPress={() => setSheet("history")}><Clock size={18} color={t.fg} /></IconButton>
        <IconButton label="New chat" onPress={chat.reset}><SquarePen size={18} color={t.fg} /></IconButton>
      </View>
      <ChatView lines={chat.lines} busy={chat.busy} empty={empty} />
      <Sheet open={sheet === "model"} onClose={() => setSheet("")} title="Model">{MODELS.map((m) => <Row key={m.id} label={m.name} selected={m.id === model.id} onPress={() => { setModel(m); setSheet(""); }} />)}</Sheet>
      <Sheet open={sheet === "history"} onClose={() => setSheet("")} title="Chats" tall>{history.length ? history.map((h) => <Row key={h.id} label={h.title || "Untitled chat"} onPress={() => { chat.open(h.id); setSheet(""); }} />) : <Muted>No chats yet.</Muted>}</Sheet>
    </Page>
  );
}
