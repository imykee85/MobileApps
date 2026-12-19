import { useFloatingAtlas } from "@/lib/atlas/float";
import { useFreshKeptLinks } from "@/lib/pick-refresh";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Brain, Check, ChevronDown, Clock, Gauge, Layers, Mic, Plug, Plus, Puzzle, SquarePen, Trash2, Wrench, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Image, Pressable, ScrollView, View, ActivityIndicator } from "react-native";
import { Text } from "@/components/AppText";
import { AtlasPanel } from "@/components/AtlasPanel";
import { BrandLogo } from "@/components/BrandLogo";
import { ChatView } from "@/components/ChatView";
import { AtlasPair, PromptDock, RoundBtn } from "@/components/PromptDock";
import { Page } from "@/components/Shell";
import { AttachmentViewer, type Viewed } from "@/components/AttachmentViewer";
import { VideoRefsSheet, type PicPick } from "@/components/VideoRefsSheet";
import { Muted, Row, Sheet } from "@/components/kit";
import { errText, useApi } from "@/lib/api";
import { API_URL } from "@/lib/config";
import type { ControlPatch } from "@/lib/atlas/store";
import { useAtlasHost } from "@/lib/atlas/store";
import { useCoreChat, type Att } from "@/lib/core-chat";
import { connectModels, useConnectModel } from "@/lib/connect-models";
import { Alert } from "@/components/AppAlert";
import { usePickPicture } from "@/lib/pick-upload";
import { attachFromDevice } from "@/lib/atlas/attach";
import type { Source } from "@/lib/device-pick";
import { useSession } from "@/lib/session";
import { useDictation } from "@/lib/use-dictation";
import { useDraftList, useDraftOne, useDraftText } from "@/lib/draft";
import { useTheme } from "@/theme";

const MAX_ATTACH = 50; // pictures riding with one message (the web's limit)
const MODELS = connectModels;

export default function Core() {
  const t = useTheme();
  const api = useApi();
  const router = useRouter();
  const pick = usePickPicture();
  const { current } = useSession();
  const chat = useCoreChat(current?.id);
  const [text, setText] = useDraftText("core");
  const { model, setModel } = useConnectModel();
  const [sheetKeep, setSheetKeep] = useDraftText("core-sheet");
  const sheet = sheetKeep as "" | "model" | "history" | "add";
  const setSheet = (v: "" | "model" | "history" | "add") => setSheetKeep(v);
  const [history, setHistory] = useState<{ id: string; title: string; updatedAt?: string }[]>([]);
  const [pics, setPics] = useDraftList<PicPick>("core-pics");
  useFreshKeptLinks(api, pics, setPics);
  const [picking, setPicking] = useState(false);
  // Add a file, like the website: a picture, a video (kept as one of your videos, watched by Core) or a text document (kept with the message, up to 4).
  const [docs, setDocs] = useDraftList<{ name: string; text: string }>("core-docs");
  const [clip, setClip] = useDraftOne<{ id: string; name: string }>("core-clip");
  const [viewing, setViewing] = useState<Viewed | null>(null);
  async function openClip() { if (!clip) return; const src = await api.authSource(`/api/generations/${clip.id}/file`); setViewing({ kind: "video", uri: src.uri, headers: src.headers as Record<string, string>, name: clip.name }); }
  const [uploading, setUploading] = useState(false);
  const [note, setNote] = useState("");
  const [agentOn, setAgentOn] = useState(false);
  const [atlasOpen, setAtlasOpen] = useState(false);
  useFloatingAtlas(agentOn && !atlasOpen, () => setAtlasOpen(true));
  const mic = useDictation(text, setText, setNote);
  useEffect(() => { if (sheet === "history") api.get<{ chats: { id: string; title: string; updatedAt?: string }[] }>("/api/connect/chats").then((r) => setHistory(r.chats ?? [])).catch(() => {}); }, [sheet, api]);
  const { start, chat: chatParam, attach } = useLocalSearchParams<{ start?: string; chat?: string; attach?: string }>();
  // Open an earlier chat (?chat=), or send a message handed over by Skills or Tools (?start=, with pictures picked there in ?attach=), once.
  const handled = useRef("");
  useEffect(() => {
    const key = `${chatParam ?? ""}|${start ?? ""}`;
    if (key === "|" || handled.current === key) return;
    handled.current = key;
    if (chatParam) void chat.open(chatParam).catch(() => setNote("That chat could not be opened."));
    else if (start && !chat.busy) { const ids = (attach ?? "").split(",").filter((x) => /^[\w-]{1,64}$/.test(x)).slice(0, MAX_ATTACH); chat.send(start, model.id, ids.map((x) => (x.startsWith("up_") ? `up:${x.slice(3)}` : x)), null, ids.map((x) => (x.startsWith("up_") ? { type: "upload" as const, id: x.slice(3), label: "Picture" } : { type: "render" as const, id: x, label: "Picture" }))); }
  }, [start, chatParam]); // eslint-disable-line react-hooks/exhaustive-deps
  // Pictures go to the assistant as ids: a finished render's id, or "up:<id>" for a picture added from the device.
  const ids = () => pics.map((p) => (p.type === "upload" ? `up:${p.id}` : p.id));
  const go = () => {
    const m = text.trim();
    if (m && !chat.busy) {
      const im = ids();
      const docText = docs.map((d) => `\n\n[Attached file: ${d.name}]\n${d.text}`).join("");
      const sentClip = clip?.id ?? null;
      setText(""); setPics([]); setDocs([]); setClip(null); setNote("");
      const attached: Att[] = [...pics.map((x) => ({ type: x.type === "upload" ? "upload" as const : "render" as const, id: x.id, label: x.label })), ...(clip ? [{ type: "video" as const, id: clip.id, label: clip.name }] : [])];
      chat.send(m + docText, model.id, im, sentClip, attached, docs.map((d) => d.name));
    }
  };
  async function addAny(src?: Source) {
    setNote(""); setUploading(true);
    try {
      const r = await attachFromDevice(api, current?.id, undefined, src);
      if (r?.att?.kind === "picture") setPics((l) => [...l, { type: "upload" as const, id: r.att!.id, label: r.att!.name, url: r.att!.url ?? "" }].slice(0, MAX_ATTACH));
      else if (r?.att) setClip({ id: r.att.id, name: r.att.name });
      else if (r?.doc) { if (r.doc.text === undefined) setNote("PDFs are read in Atlas, Prompts and Treatment for now."); else setDocs((d) => [...d, { name: r.doc!.name, text: r.doc!.text as string }].slice(-4)); }
      else if (r?.error) setNote(r.error);
    } catch (e) { setNote(errText(e)); } finally { setUploading(false); }
  }
  useAtlasHost({
    page: "core",
    context: () => ({ prompt: text, settings: [`Model: ${model.name}`, `Agent: Atlas (${agentOn ? "on" : "off"})`], screen: [chat.busy ? "Core is answering." : "Core is waiting.", chat.lines.length ? "A chat is open." : "No chat yet."], pictures: pics.map((p) => ({ type: p.type, id: p.id, role: p.type === "upload" ? "added from the device" : "attached from the Library" })) }),
    setPrompt: (v) => setText(v),
    generate: async () => { if (!text.trim()) return "Write a message first."; go(); return ""; },
    // Atlas can choose Core's model and fill the message box (free; sending stays the person's button).
    controls: {
      options: () => [`Core models (id = name): ${MODELS.map((m) => `${m.id} = ${m.name}`).join("; ")}`],
      apply: (p: ControlPatch) => {
        const set: string[] = [], refused: string[] = [];
        if (p.model) { const want = p.model.trim().toLowerCase(); const hit = MODELS.find((m) => m.id.toLowerCase() === want || m.name.toLowerCase() === want); if (hit) { setModel(hit.id); set.push(`Model ${hit.name}`); } else refused.push(`The model "${p.model}" isn't in the list.`); }
        if (p.prompt) { setText(p.prompt); set.push("Message"); }
        if (p.ratio || p.count != null || p.quality || p.duration != null || p.sound != null || p.fixed_seed != null) refused.push("Core has no such settings; only its model and message can be set.");
        return { set, refused };
      },
    },
    dom: () => [
      { name: "Model", kind: "select", value: model.name, options: MODELS.map((m) => m.name), run: (v) => { const hit = MODELS.find((m) => m.name === v); if (hit) setModel(hit.id); } },
      { name: "Message", kind: "field", value: text, run: (v) => setText(v ?? "") },
      { name: "Send", kind: "press", run: () => { if (text.trim()) go(); } },
    ],
  });

  // Editing a sent message: the thread is cut back before it, and its words and files go back into the box.
  async function editLine(index: number) {
    setNote("");
    const r = await chat.edit(index);
    if (typeof r === "string") { setNote(r); return; }
    setText(r.text);
    setPics(r.att.filter((a) => a.type !== "video").map((a) => ({ type: a.type === "upload" ? "upload" as const : "render" as const, id: a.id, label: a.label, url: `${API_URL}/api/${a.type === "upload" ? "uploads" : "generations"}/${a.id}/thumb` })));
    const v = r.att.find((a) => a.type === "video");
    setClip(v ? { id: v.id, name: v.label } : null);
  }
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
        {pics.length ? <View style={{ flexDirection: "row", gap: 8 }}>{pics.map((p) => (
          <View key={p.id} style={{ width: 52, height: 52 }}>
            <Pressable accessibilityLabel={`Open ${p.label}`} onPress={() => setViewing({ kind: "picture", uri: p.url, name: p.label })} style={{ width: 52, height: 52, borderRadius: 10, backgroundColor: t.card, overflow: "hidden" }}><View style={{ flex: 1, backgroundColor: t.input }} />{p.url ? <PicImg uri={p.url} /> : null}</Pressable>
            <Pressable accessibilityLabel={`Remove ${p.label}`} onPress={() => setPics(pics.filter((x) => x.id !== p.id))} hitSlop={6} style={{ position: "absolute", right: -4, top: -4, width: 20, height: 20, borderRadius: 10, backgroundColor: t.card, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><X size={12} color={t.fg} /></Pressable>
          </View>
        ))}</View> : null}
        {docs.length || clip || uploading ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {uploading ? <Muted>Adding the video…</Muted> : null}
            {clip ? (
              <View style={{ flexDirection: "row", alignItems: "center", minHeight: 36, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}>
                <Pressable accessibilityLabel={`Open video ${clip.name}`} onPress={() => void openClip()} style={{ flexDirection: "row", alignItems: "center", minHeight: 36, paddingLeft: 12, paddingRight: 4, maxWidth: 240 }}><Text style={{ color: t.fg, fontSize: 14 }} numberOfLines={1}>{`Video: ${clip.name}`}</Text></Pressable>
                <Pressable accessibilityLabel={`Remove ${clip.name}`} onPress={() => setClip(null)} hitSlop={6} style={{ paddingHorizontal: 10, minHeight: 36, justifyContent: "center" }}><X size={12} color={t.muted} /></Pressable>
              </View>
            ) : null}
            {docs.map((d, k) => (
              <View key={`${d.name}-${k}`} style={{ flexDirection: "row", alignItems: "center", minHeight: 36, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}>
                <Pressable accessibilityLabel={`Open ${d.name}`} onPress={() => setViewing({ kind: "text", uri: "", name: d.name, text: d.text })} style={{ flexDirection: "row", alignItems: "center", minHeight: 36, paddingLeft: 12, paddingRight: 4, maxWidth: 240 }}><Text style={{ color: t.fg, fontSize: 14 }} numberOfLines={1}>{d.name}</Text></Pressable>
                <Pressable accessibilityLabel={`Remove ${d.name}`} onPress={() => setDocs((l) => l.filter((_, n) => n !== k))} hitSlop={6} style={{ paddingHorizontal: 10, minHeight: 36, justifyContent: "center" }}><X size={12} color={t.muted} /></Pressable>
              </View>
            ))}
          </View>
        ) : null}
      </>}
      tools={<>
        <RoundBtn label="Add a file" onMenu={(src) => void addAny(src)}>{uploading ? <ActivityIndicator size="small" color={t.fg} /> : <Plus size={18} color={t.fg} />}</RoundBtn>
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
      <ChatView lines={chat.lines} busy={chat.busy} empty={empty} onEdit={editLine} />
      <Sheet open={sheet === "model"} onClose={() => setSheet("")} title="Choose a model">{MODELS.map((m) => <Row key={m.id} label={m.tag ? `${m.name} · ${m.tag}` : m.name} sub={m.blurb} selected={m.id === model.id} left={m.id === "auto" ? <Gauge size={20} color={t.fg} /> : <Text style={{ color: t.fg, fontWeight: "700", fontSize: 16, width: 20, textAlign: "center" }}>{m.vendor.slice(0, 1).toUpperCase()}</Text>} right={m.id === model.id ? <Check size={18} color={t.accent} /> : undefined} onPress={() => { setModel(m.id); setSheet(""); }} />)}</Sheet>
      <Sheet open={sheet === "history"} onClose={() => setSheet("")} title="History" tall>{history.length ? history.map((h) => <Row key={h.id} label={h.title || "Untitled chat"} sub={h.updatedAt ? new Date(h.updatedAt).toLocaleString() : undefined} onPress={() => { void chat.open(h.id); setSheet(""); }} right={<Pressable accessibilityLabel={`Delete ${h.title}`} hitSlop={8} onPress={() => Alert.alert(`Delete “${h.title}”?`, "This cannot be undone.", [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: () => { setHistory((l) => l.filter((x) => x.id !== h.id)); api.del(`/api/connect/chats/${h.id}`).catch(() => setNote("Could not delete that chat.")); } }])} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Trash2 size={16} color={t.muted} /></Pressable>} />) : <Muted>No chats yet. Start one from Core and it will be saved here.</Muted>}</Sheet>
      <AttachmentViewer item={viewing} onClose={() => setViewing(null)} />
      <VideoRefsSheet open={picking} onClose={() => setPicking(false)} title="Ingredients" projectId={current?.id} pics={pics} onPics={(l) => setPics(l.slice(0, MAX_ATTACH))} picMax={MAX_ATTACH} clips={[]} onClips={() => {}} clipMax={0} sounds={[]} onSounds={() => {}} soundMax={0} />
      <AtlasPanel open={atlasOpen} onClose={() => setAtlasOpen(false)} />
    </Page>
  );
}

function PicImg({ uri }: { uri: string }) {
  const api = useApi();
  const [headers, setHeaders] = useState<Record<string, string> | undefined>();
  const mine = uri.startsWith(API_URL);
  useEffect(() => { if (!mine) return; let live = true; api.getToken().then((tk) => { if (live && tk) setHeaders({ Authorization: `Bearer ${tk}` }); }).catch(() => {}); return () => { live = false; }; }, [api, mine]);
  if (mine && !headers) return null;
  return <Image source={mine ? { uri, headers } : { uri }} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />;
}
