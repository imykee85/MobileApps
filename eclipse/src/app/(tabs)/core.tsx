import { useLocalSearchParams, useRouter } from "expo-router";
import { Brain, ChevronDown, Clock, Layers, Mic, Plug, Plus, Puzzle, SquarePen, Wrench } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/AppText";
import { AtlasPanel } from "@/components/AtlasPanel";
import { BrandLogo } from "@/components/BrandLogo";
import { ChatView } from "@/components/ChatView";
import { AtlasPair, PromptDock, RoundBtn } from "@/components/PromptDock";
import { Page } from "@/components/Shell";
import { VideoRefsSheet, type PicPick } from "@/components/VideoRefsSheet";
import { Muted, Row, Sheet } from "@/components/kit";
import { errText, useApi } from "@/lib/api";
import { useAtlasHost } from "@/lib/atlas/store";
import { useCoreChat } from "@/lib/core-chat";
import { usePickPicture } from "@/lib/pick-upload";
import { useSession } from "@/lib/session";
import { useDictation } from "@/lib/use-dictation";
import { useDraftText } from "@/lib/draft";
import { useTheme } from "@/theme";

const MODELS = [{ id: "auto", name: "Auto" }, { id: "claude-opus-5-5", name: "Core Max" }, { id: "claude-sonnet-5-5", name: "Core Pro" }, { id: "claude-haiku-5-5", name: "Core Lite" }];

export default function Core() {
  const t = useTheme();
  const api = useApi();
  const router = useRouter();
  const pick = usePickPicture();
  const { current } = useSession();
  const chat = useCoreChat(current?.id);
  const [text, setText] = useDraftText("core");
  const [model, setModel] = useState(MODELS[0]);
  const [sheet, setSheet] = useState<"" | "model" | "history">("");
  const [history, setHistory] = useState<{ id: string; title: string }[]>([]);
  const [pics, setPics] = useState<PicPick[]>([]);
  const [picking, setPicking] = useState(false);
  const [note, setNote] = useState("");
  const [agentOn, setAgentOn] = useState(false);
  const [atlasOpen, setAtlasOpen] = useState(false);
  const mic = useDictation(text, setText, setNote);
  useEffect(() => { if (sheet === "history") api.get<{ chats: { id: string; title: string }[] }>("/api/connect/chats").then((r) => setHistory(r.chats ?? [])).catch(() => {}); }, [sheet, api]);
  const { start } = useLocalSearchParams<{ start?: string }>();
  useEffect(() => { if (start && !chat.busy && !chat.lines.length) chat.send(start, model.id); }, [start]); // eslint-disable-line react-hooks/exhaustive-deps
  // Pictures go to the assistant as ids: a finished render's id, or "up:<id>" for a picture added from the device.
  const ids = () => pics.map((p) => (p.type === "upload" ? `up:${p.id}` : p.id));
  const go = () => { const m = text.trim(); if (m && !chat.busy) { const im = ids(); setText(""); setPics([]); setNote(""); chat.send(m, model.id, im.length ? im : undefined); } };
  async function addPicture() {
    setNote("");
    try { const u = await pick(current?.id, "asset"); if (u) setPics((l) => [...l, { type: "upload" as const, id: u.id, label: u.name, url: u.imageUrl }].slice(0, 4)); } catch (e) { setNote(errText(e)); }
  }
  useAtlasHost({
    page: "core",
    context: () => ({ prompt: text, settings: [`Model: ${model.name}`, `Agent: Atlas (${agentOn ? "on" : "off"})`], screen: [chat.busy ? "Core is answering." : "Core is waiting.", chat.lines.length ? "A chat is open." : "No chat yet."], pictures: pics.map((p) => ({ type: p.type, id: p.id, role: p.type === "upload" ? "added from the device" : "attached from the Library" })) }),
    setPrompt: (v) => setText(v),
    generate: async () => { if (!text.trim()) return "Write a message first."; go(); return ""; },
  });

  const chip = { height: 38, borderRadius: 19, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, paddingHorizontal: 14, flexDirection: "row" as const, alignItems: "center" as const, gap: 7 };
  const empty = (
    <View style={{ alignItems: "center", gap: 10, paddingTop: 24 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>{["tiktok", "instagram", "telegram", "slack", "youtube"].map((b) => <BrandLogo key={b} brand={b} size={48} />)}</View>
      <Text style={{ color: t.fg, fontSize: 28, fontWeight: "700", textAlign: "center", marginTop: 14 }}>Your creative computer</Text>
      <Muted style={{ textAlign: "center", maxWidth: 440, fontSize: 16, lineHeight: 24 }}>Ask for anything, run skills and tools, keep a memory of your work, and send it to your apps.</Muted>
    </View>
  );
  const footer = (
    <PromptDock text={text} onText={setText} placeholder={chat.lines.length ? "Reply…" : "Ask for an image, run a skill, or send something to an app..."} onSend={go} busy={chat.busy} error={chat.error || note}
      above={<>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, flexGrow: 1, justifyContent: "center" }}>
          <Pressable onPress={() => router.push("/skills")} style={chip}><Puzzle size={15} color={t.fg} /><Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>Skills</Text></Pressable>
          <Pressable onPress={() => router.push("/tools")} style={chip}><Wrench size={15} color={t.fg} /><Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>Tools</Text></Pressable>
          <Pressable onPress={() => router.push("/memory")} style={chip}><Brain size={15} color={t.fg} /><Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>Memory</Text></Pressable>
          <Pressable onPress={() => router.push("/connectors")} style={chip}>
            <View style={{ flexDirection: "row" }}>{["tiktok", "telegram", "youtube"].map((b, i) => <View key={b} style={{ marginLeft: i ? -6 : 0, borderRadius: 8, borderWidth: 2, borderColor: t.card }}><BrandLogo brand={b} size={24} /></View>)}</View>
            <Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>Connectors</Text>
          </Pressable>
        </ScrollView>
        {pics.length ? <View style={{ flexDirection: "row", gap: 8 }}>{pics.map((p) => <Pressable key={p.id} onPress={() => setPics(pics.filter((x) => x.id !== p.id))}><View style={{ width: 52, height: 52, borderRadius: 10, backgroundColor: t.card, overflow: "hidden" }}><View style={{ flex: 1, backgroundColor: t.input }} />{p.url ? <PicImg uri={p.url} /> : null}</View></Pressable>)}</View> : null}
      </>}
      tools={<>
        <RoundBtn label="Add a picture" onPress={addPicture}><Plus size={18} color={t.fg} /></RoundBtn>
        <RoundBtn label={mic.listening ? "Stop voice input" : "Voice input"} onPress={() => mic.toggle()} on={mic.listening}><Mic size={16} color={t.fg} /></RoundBtn>
        <RoundBtn label={`Ingredients${pics.length ? ` (${pics.length})` : ""}`} onPress={() => setPicking(true)} on={pics.length > 0}><Layers size={17} color={t.fg} /></RoundBtn>
        <Pressable onPress={() => setSheet("model")} style={[chip, { backgroundColor: t.input }]}><Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>{model.name}</Text><ChevronDown size={14} color={t.muted} /></Pressable>
        <AtlasPair on={agentOn} onChip={() => { setAgentOn(true); setAtlasOpen(true); }} onSwitch={() => { const on = !agentOn; setAgentOn(on); if (on) setAtlasOpen(true); }} />
      </>}
    />
  );
  const round = { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, alignItems: "center" as const, justifyContent: "center" as const };
  return (
    <Page title="Core" footer={footer} scroll={false} pad={false}>
      <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8, paddingHorizontal: 18, paddingTop: 8 }}>
        <Pressable accessibilityLabel="History" onPress={() => setSheet("history")} style={round}><Clock size={18} color={t.fg} /></Pressable>
        <Pressable accessibilityLabel="New chat" onPress={chat.reset} style={round}><SquarePen size={18} color={t.fg} /></Pressable>
      </View>
      <ChatView lines={chat.lines} busy={chat.busy} empty={empty} />
      <Sheet open={sheet === "model"} onClose={() => setSheet("")} title="Model">{MODELS.map((m) => <Row key={m.id} label={m.name} selected={m.id === model.id} onPress={() => { setModel(m); setSheet(""); }} />)}</Sheet>
      <Sheet open={sheet === "history"} onClose={() => setSheet("")} title="Chats" tall>{history.length ? history.map((h) => <Row key={h.id} label={h.title || "Untitled chat"} onPress={() => { chat.open(h.id); setSheet(""); }} />) : <Muted>No chats yet.</Muted>}</Sheet>
      <VideoRefsSheet open={picking} onClose={() => setPicking(false)} title="Ingredients" projectId={current?.id} pics={pics} onPics={(l) => setPics(l.slice(0, 4))} picMax={4} clips={[]} onClips={() => {}} clipMax={0} sounds={[]} onSounds={() => {}} soundMax={0} />
      <AtlasPanel open={atlasOpen} onClose={() => setAtlasOpen(false)} />
    </Page>
  );
}

function PicImg({ uri }: { uri: string }) {
  return <Image source={{ uri }} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />;
}
