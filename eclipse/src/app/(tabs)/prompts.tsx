import { pickDocsFromSource, type Source } from "@/lib/device-pick";
import { useFreshKeptLinks, withFreshLinks } from "@/lib/pick-refresh";
import * as Clipboard from "expo-clipboard";
import { File as FsFile } from "expo-file-system";
import { Check, Clapperboard, Mic, Clock, Copy, Layers, Pencil, Play, Plus, RotateCcw, SquarePen, Trash2, X } from "lucide-react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { handOver, takeHandoff } from "@/lib/handoff";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { ImageStudioIcon } from "@/components/NavIcons";
import { PromptDock, RoundBtn } from "@/components/PromptDock";
import { AttachTile } from "@/components/AttachTile";
import { AttachmentViewer, type Viewed } from "@/components/AttachmentViewer";
import { Page } from "@/components/Shell";
import { VideoRefsSheet, type PicPick } from "@/components/VideoRefsSheet";
import { API_URL } from "@/lib/config";
import { errText, useApi, pictureSource, useAuthHeaders } from "@/lib/api";
import { askRights } from "@/components/RightsGate";
import { readKey, writeKey } from "@/lib/chat-sync";
import { kindOf, uploadAsset, uploadPicture } from "@/lib/asset-upload";
import { useSession } from "@/lib/session";
import { useDictation } from "@/lib/use-dictation";
import { useDraftList, useDraftOne, useDraftText } from "@/lib/draft";
import { useTheme } from "@/theme";
import { newId } from "@/lib/id";

type Engine = { id: "master" | "kling" | "seedance"; name: string; blurb: string; forModel: "image" | "video" };
// The engine names and blurbs are the web's (src/lib/prompt-engines.ts); the instructions themselves live on the server.
const ENGINES: Engine[] = [
  { id: "master", name: "AI Master Engine", forModel: "image", blurb: "Expert in helping you analyze images and write, improve, and structure prompts for AI image generation and editing." },
  { id: "kling", name: "Kling", forModel: "video", blurb: "One production-ready Kling 4 video prompt: ultra-realistic UGC, with or without a start frame." },
  { id: "seedance", name: "Seedance", forModel: "video", blurb: "Seedance 2.5 storyboard director: intake, storyboards, character sheets, then the Seedance prompts, step by step with your approval." },
];
type Msg = { id: string; role: "user" | "assistant"; text: string; pics?: { type: "upload" | "render"; id: string; label: string; url?: string }[]; clip?: { id: string; label: string }; docs?: { name: string; text?: string }[]; error?: boolean };
type Past = { id: string; at: number; title: string; messages: Msg[] };
const MAX_PICS = 50; // the web's limit (MAX_ATTACH)

// An answer is split into the prompts to copy (fenced code blocks; for a one-prompt engine the whole answer) and the words around them.
function parts(engine: Engine, text: string): { kind: "prompt" | "text"; text: string }[] {
  const fenced = [...text.matchAll(/```[a-zA-Z]*\n?([\s\S]*?)```/g)];
  if (fenced.length) {
    const out: { kind: "prompt" | "text"; text: string }[] = [];
    let at = 0;
    for (const m of fenced) {
      const before = text.slice(at, m.index).trim();
      if (before) out.push({ kind: "text", text: before });
      out.push({ kind: "prompt", text: m[1].trim() });
      at = (m.index ?? 0) + m[0].length;
    }
    const rest = text.slice(at).trim();
    if (rest) out.push({ kind: "text", text: rest });
    return out;
  }
  return [{ kind: engine.id === "kling" ? "prompt" : "text", text: text.trim() }];
}

const titleOf = (l: Msg[]) => (l.find((m) => m.role === "user")?.text ?? "Chat").replace(/\s+/g, " ").trim().slice(0, 60) || "Chat";
/** The chat on the screen, put at the top of the earlier ones. */
const filed = (cur: Msg[], list: Past[]): Past[] => (cur.length ? [{ id: newId(), at: Date.now(), title: titleOf(cur), messages: cur }, ...list].slice(0, 30) : list);

export default function Prompts() {
  const t = useTheme();
  const api = useApi();
  const authHeaders = useAuthHeaders();
  const router = useRouter();
  const { current } = useSession();
  const [engineId, setEngineId] = useState<Engine["id"]>("master");
  const engine = ENGINES.find((e) => e.id === engineId)!;
  const [chats, setChats] = useState<Record<string, Msg[]>>({});
  const [pastBy, setPastBy] = useState<Record<string, Past[]>>({});
  const msgs = chats[engineId] ?? [];
  const past = pastBy[engineId] ?? [];
  const [text, setText] = useDraftText("prompts");
  const [pics, setPics] = useDraftList<PicPick>("prompts-pics");
  useFreshKeptLinks(api, pics, setPics);
  const [docs, setDocs] = useDraftList<{ name: string; text?: string; pdf?: string }>("prompts-docs");
  const [clip, setClip] = useDraftOne<{ id: string; label: string }>("prompts-clip");
  const [viewing, setViewing] = useState<Viewed | null>(null);
  function openDoc(d: { name: string; text?: string; pdf?: string }) {
    if (d.pdf) { setViewing({ kind: "pdf", uri: `data:application/pdf;base64,${d.pdf}`, name: d.name }); return; }
    setViewing({ kind: "text", uri: "", name: d.name, text: d.text ?? "" });
  }
  async function openSentClip(c: { id: string; label: string }) { const s = await api.authSource(`/api/generations/${c.id}/file`); setViewing({ kind: "video", uri: s.uri, headers: s.headers as Record<string, string>, name: c.label }); }
  async function openSentPic(p: { type: "upload" | "render"; id: string; label: string }) {
    const src = await api.authSource(`/api/${p.type === "upload" ? "uploads" : "generations"}/${p.id}/file`);
    setViewing({ kind: "picture", uri: src.uri, headers: src.headers as Record<string, string>, name: p.label });
  }
  async function openClip() { if (!clip) return; const s = await api.authSource(`/api/generations/${clip.id}/file`); setViewing({ kind: "video", uri: s.uri, headers: s.headers as Record<string, string>, name: clip.label }); }
  const [clipBusy, setClipBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState("");
  const [picking, setPicking] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const mic = useDictation(text, setText, setNote);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useFocusEffect(useCallback(() => {
    const h = takeHandoff("prompts");
    if (h?.prompt) setText(h.prompt.slice(0, 4000));
    if (h?.pictures?.length) void withFreshLinks(api, h.pictures).then((l) => setPics(l.map((p) => ({ ...p, url: p.url ?? "" }))));
  }, [api, setText, setPics]));
  const loaded = useRef(new Set<string>());
  const [settled, setSettled] = useState<Record<string, boolean>>({}); // the saved chat has arrived, or could not be fetched
  // The chat and the earlier chats of an engine come back from the account the first time the engine is opened.
  useEffect(() => {
    if (loaded.current.has(engineId)) return;
    loaded.current.add(engineId);
    const id = engineId;
    // What was sent while the saved chat was still on its way comes after it.
    const clean = (l: Msg[] | null) => (Array.isArray(l) ? l.filter((x) => x && typeof x.text === "string") : []);
    void readKey<Msg[]>(api, `eclipse-prompts-${id}`, []).then((m) => { setSettled((s) => ({ ...s, [id]: true })); if (!m) { loaded.current.delete(id); return; } setChats((c) => ({ ...c, [id]: [...clean(m), ...(c[id] ?? [])].slice(-40) })); });
    void readKey<Past[]>(api, `eclipse-prompts-history-${id}`, []).then((p) => { if (Array.isArray(p) && p.length) setPastBy((c) => ({ ...c, [id]: [...(c[id] ?? []), ...p].slice(0, 30) })); });
  }, [api, engineId]);
  const commit = (list: Msg[]) => { setChats((c) => ({ ...c, [engineId]: list })); writeKey(api, `eclipse-prompts-${engineId}`, list.slice(-40)); };
  const savePast = (list: Past[]) => { setPastBy((p) => ({ ...p, [engineId]: list })); writeKey(api, `eclipse-prompts-history-${engineId}`, list.slice(0, 30)); };

  async function ask(history: Msg[], pdfs: { name: string; pdf?: string }[] = [], video?: { id: string }) {
    commit(history); setBusy(true);
    try {
      const r = await api.post<{ text?: string }>("/api/prompts/chat", { engine: engineId, documents: pdfs, messages: history.map((m) => ({ role: m.role, text: m.text })), images: history[history.length - 1]?.pics?.map((p) => ({ type: p.type, id: p.id })), video });
      commit([...history, { id: newId(), role: "assistant", text: String(r.text ?? "") }]);
    } catch (e) { commit([...history, { id: newId(), role: "assistant", text: errText(e), error: true }]); } finally { setBusy(false); }
  }
  async function send() {
    const v = text.trim();
    if (!v || busy) return;
    if (!settled[engineId]) { setNote("Your earlier chat is still loading. Try again in a moment."); return; } // sent now, the answer would replace it
    setNote("");
    const docText = docs.filter((d) => d.text).map((d) => `\n\n--- ${d.name} ---\n${d.text?.slice(0, 8000)}`).join("");
    const sent: Msg = { id: newId(), role: "user", text: v + docText, pics: pics.map((p) => ({ type: p.type, id: p.id, label: p.label, url: p.url })), clip: clip ? { id: clip.id, label: clip.label } : undefined, docs: docs.map((d) => ({ name: d.name, text: d.text })) };
    const pdfs = docs.filter((d) => d.pdf).map((d) => ({ name: d.name, pdf: d.pdf }));
    const sentClip = clip;
    setText(""); setPics([]); setDocs([]); setClip(null);
    await ask([...msgs, sent], pdfs, sentClip ? { id: sentClip.id } : undefined);
  }
  async function addFile(src: Source) {
    setNote("");
    const r = await pickDocsFromSource(src, { type: "*/*", copyToCacheDirectory: true, multiple: true }).catch(() => null);
    if (!r || r.canceled) return;
    const next = [...docs];
    for (const a of r.assets) {
      try {
        if (/\.pdf$/i.test(a.name)) { if ((a.size ?? 0) > 3 * 1048576) { setNote(`${a.name} is larger than 3 MB.`); continue; } next.push({ name: a.name, pdf: new FsFile(a.uri).base64Sync() }); }
        else if (/\.(txt|md|csv|json)$/i.test(a.name)) next.push({ name: a.name, text: new FsFile(a.uri).textSync().slice(0, 60000) });
        else if (kindOf(a.name, a.mimeType ?? "") === "video") {
          if (!(await askRights())) continue;
          setClipBusy(true);
          try { const r = await uploadAsset(api, { uri: a.uri, name: a.name, size: a.size ?? 0, mime: a.mimeType ?? "", kind: "video" }, a.name.replace(/\.[^.]+$/, "").slice(0, 80) || "Video", current?.id ?? null); if (r && r.id) setClip({ id: r.id, label: a.name }); else setNote("The video could not be added."); } catch (e) { setNote(errText(e)); } finally { setClipBusy(false); }
        }
        else if (kindOf(a.name, a.mimeType ?? "") === "picture") {
          if (!(await askRights())) continue;
          if (pics.length >= MAX_PICS) { setNote(`You can add up to ${MAX_PICS} pictures.`); continue; }
          setClipBusy(true);
          try { const u = await uploadPicture(api, a.uri, a.name, "asset", current?.id ?? null); setPics((l) => [...l, { type: "upload" as const, id: u.id, label: u.name, url: u.imageUrl }].slice(0, MAX_PICS)); } catch (e) { setNote(errText(e)); } finally { setClipBusy(false); }
        }
        else setNote("This kind of file cannot be added here.");
      } catch { setNote(`Could not read ${a.name}.`); }
    }
    setDocs(next.slice(0, 6));
  }
  const retry = (at: number) => { if (busy) return; const before = msgs.slice(0, at); if (before[before.length - 1]?.role === "user") void ask(before); };
  const resend = () => {
    if (!editing || busy) return;
    const at = msgs.findIndex((m) => m.id === editing.id); const v = editing.text.trim();
    setEditing(null);
    if (at < 0 || !v) return;
    void ask([...msgs.slice(0, at), { ...msgs[at], text: v }]);
  };
  const newChat = () => { if (busy) return; savePast(filed(msgs, past)); commit([]); setNote(""); setEditing(null); setShowPast(false); };
  const openPast = (id: string) => { if (busy) return; const hit = past.find((c) => c.id === id); if (!hit) return; savePast(filed(msgs, past.filter((c) => c.id !== id))); commit(hit.messages); setShowPast(false); };
  const copy = (id: string, v: string) => { Clipboard.setStringAsync(v); setCopied(id); setTimeout(() => setCopied(""), 1400); };
  // The prompt goes to its studio with the pictures (and the video) it was written about.
  const carry = (v: string, at: number) => {
    const sent = msgs.slice(0, at).filter((m) => m.role === "user"), video = engine.forModel === "video";
    handOver(video ? "video" : "image", { prompt: v, pictures: sent.findLast((m) => m.pics?.length)?.pics ?? [], clip: video ? sent.findLast((m) => m.clip)?.clip : undefined });
    router.push(video ? "/video" : "/image");
  };
  const round = { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: t.line2, alignItems: "center" as const, justifyContent: "center" as const };

  return (
    <Page title="Prompts" scroll={false} pad={false} footer={
      <PromptDock text={text} onText={setText} placeholder={engine.forModel === "video" ? "Describe the video you want..." : "Describe the image you want..."} onSend={send} busy={busy} error={note}
        inside={(pics.length || docs.length || clip) ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {pics.map((p) => (
              <AttachTile key={p.id} uri={p.url} label={p.label} onOpen={() => setViewing({ kind: "picture", uri: p.url, name: p.label })} onRemove={() => setPics(pics.filter((x) => x.id !== p.id))} />
            ))}
            {clip ? (
              <View style={{ flexDirection: "row", alignItems: "center", height: 30, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.input }}>
                <Pressable accessibilityLabel={`Open video ${clip.label}`} onPress={() => void openClip()} style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 30, paddingLeft: 10, paddingRight: 4, maxWidth: 240 }}><Text style={{ color: t.fg2, fontSize: 13 }} numberOfLines={1}>Video: {clip.label}</Text></Pressable>
                <Pressable accessibilityLabel="Remove the video" onPress={() => setClip(null)} hitSlop={6} style={{ paddingHorizontal: 8, height: 30, justifyContent: "center" }}><X size={13} color={t.muted} /></Pressable>
              </View>
            ) : null}
            {docs.map((d, i) => <View key={d.name + i} style={{ flexDirection: "row", alignItems: "center", height: 30, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.input }}><Pressable accessibilityLabel={`Open ${d.name}`} onPress={() => openDoc(d)} style={{ flexDirection: "row", alignItems: "center", height: 30, paddingLeft: 10, paddingRight: 4, maxWidth: 240 }}><Text style={{ color: t.fg2, fontSize: 13 }} numberOfLines={1}>{d.name}</Text></Pressable><Pressable accessibilityLabel={`Remove ${d.name}`} onPress={() => setDocs(docs.filter((_, j) => j !== i))} hitSlop={6} style={{ paddingHorizontal: 8, height: 30, justifyContent: "center" }}><X size={13} color={t.muted} /></Pressable></View>)}
          </View>
        ) : null}
        tools={<>
          <RoundBtn label="Add a file" onMenu={(src) => void addFile(src)}>{clipBusy ? <ActivityIndicator size="small" color={t.fg} /> : <Plus size={18} color={t.fg} />}</RoundBtn>
          <RoundBtn label={mic.listening ? "Stop voice input" : "Voice input"} onPress={() => mic.toggle()} on={mic.listening}><Mic size={16} color={t.fg} /></RoundBtn>
          <RoundBtn label={`Ingredients${pics.length ? ` (${pics.length})` : ""}`} onPress={() => setPicking(true)} on={pics.length > 0}><Layers size={16} color={t.fg} /></RoundBtn>
        </>}
      />
    }>
      <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 16 }} onContentSizeChange={() => msgs.length && scroller.current?.scrollToEnd({ animated: true })} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24, marginTop: 10 }}>Describe the idea, add reference pictures if you have them, and get a production-ready prompt back.</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 14 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ gap: 8 }}>
            {ENGINES.map((e) => { const on = e.id === engineId; return (
              <Pressable key={e.id} onPress={() => { setEngineId(e.id); setShowPast(false); setNote(""); }} style={{ height: 40, borderRadius: 20, borderWidth: 1, borderColor: on ? t.accent : t.line2, backgroundColor: t.card, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 7 }}>
                {e.forModel === "video" ? <Clapperboard size={14} color={t.fg} /> : <ImageStudioIcon size={14} color={t.fg} />}
                <Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>{e.name}</Text>
              </Pressable>
            ); })}
          </ScrollView>
          <Pressable accessibilityLabel="Chat history" onPress={() => setShowPast((v) => !v)} style={[round, showPast && { borderColor: t.accent }]}><Clock size={15} color={t.fg} /></Pressable>
          <Pressable accessibilityLabel="New chat" onPress={newChat} disabled={busy || msgs.length === 0} style={[round, (busy || !msgs.length) && { opacity: 0.45 }]}><SquarePen size={15} color={t.fg} /></Pressable>
        </View>
        {showPast ? (
          <View style={{ marginTop: 10, borderWidth: 1, borderColor: t.line2, borderRadius: 18, backgroundColor: t.card, padding: 8 }}>
            {past.length === 0 ? <Text style={{ color: t.muted, fontSize: 14, padding: 10 }}>No earlier chats yet. Press New chat to keep this one and start another.</Text> : past.map((c) => (
              <View key={c.id} style={{ flexDirection: "row", alignItems: "center" }}>
                <Pressable onPress={() => openPast(c.id)} style={{ flex: 1, padding: 10 }}><Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }} numberOfLines={1}>{c.title}</Text><Text style={{ color: t.muted2, fontSize: 12 }}>{new Date(c.at).toLocaleDateString(undefined, { day: "numeric", month: "short" })} · {c.messages.filter((m) => m.role === "user").length} message{c.messages.filter((m) => m.role === "user").length === 1 ? "" : "s"}</Text></Pressable>
                <Pressable accessibilityLabel={`Delete ${c.title}`} onPress={() => savePast(past.filter((x) => x.id !== c.id))} hitSlop={8} style={{ padding: 10 }}><Trash2 size={14} color={t.muted} /></Pressable>
              </View>
            ))}
          </View>
        ) : null}
        <Text style={{ color: t.muted, fontSize: 13, lineHeight: 19, marginTop: 12 }}>{engine.blurb}</Text>
        {msgs.length === 0 ? (
          <View style={{ marginTop: 16, padding: 18, borderWidth: 1, borderStyle: "dashed", borderColor: t.line2, borderRadius: 18 }}>
            <Text style={{ color: t.muted, fontSize: 14, lineHeight: 21 }}>{engine.forModel === "video" ? "Try: a selfie video of someone showing a new skincare product, with a short line of dialogue." : "Try: a product photo of a perfume bottle on wet stone, soft window light, with the label kept exactly as in my picture."}</Text>
          </View>
        ) : msgs.map((m, at) => (
          <View key={m.id} style={{ marginTop: 16, alignItems: m.role === "user" ? "flex-end" : "flex-start", gap: 6 }}>
            {m.role === "user" ? (
              editing?.id === m.id ? (
                <View style={{ alignSelf: "stretch", gap: 8 }}>
                  <TextInput value={editing.text} onChangeText={(v) => setEditing({ id: m.id, text: v })} multiline autoFocus style={{ color: t.fg, fontSize: 15, lineHeight: 22, minHeight: 70, padding: 12, borderWidth: 1, borderColor: t.accent, borderRadius: 16, backgroundColor: t.input }} />
                  <View style={{ flexDirection: "row", gap: 8, justifyContent: "flex-end" }}>
                    <Pressable onPress={() => setEditing(null)} style={{ height: 36, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.fg }}>Cancel</Text></Pressable>
                    <Pressable onPress={resend} disabled={!editing.text.trim()} style={{ height: 36, paddingHorizontal: 16, borderRadius: 999, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", opacity: editing.text.trim() ? 1 : 0.5 }}><Text style={{ color: t.onAccent, fontWeight: "600" }}>Send</Text></Pressable>
                  </View>
                </View>
              ) : (
                <View style={{ maxWidth: "88%", backgroundColor: t.card, borderRadius: 22, paddingVertical: 14, paddingHorizontal: 16, gap: 8 }}>
                  {m.pics?.length ? <View style={{ flexDirection: "row", gap: 6 }}>{m.pics.map((p, i) => <Pressable key={p.id + i} accessibilityLabel={`Open ${p.label}`} onPress={() => void openSentPic(p)}><Image source={pictureSource(p.url ?? `${API_URL}/api/${p.type === "upload" ? "uploads" : "generations"}/${p.id}/thumb`, authHeaders)} style={{ width: 52, height: 52, borderRadius: 10 }} /></Pressable>)}</View> : null}
                  {m.clip ? <Pressable accessibilityLabel={`Open video ${m.clip.label}`} onPress={() => void openSentClip(m.clip!)} style={{ width: 52, height: 52, borderRadius: 10, backgroundColor: t.input, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><Play size={18} color={t.fg} /></Pressable> : null}
                  {m.docs?.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{m.docs.map((d, i) => <Pressable key={d.name + i} accessibilityLabel={`Open ${d.name}`} onPress={() => setViewing({ kind: "text", uri: "", name: d.name, text: d.text ?? "This document was attached by name only. Its text was not kept." })} style={{ height: 30, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: t.line2, justifyContent: "center" }}><Text style={{ color: t.fg2, fontSize: 13 }} numberOfLines={1}>{d.name}</Text></Pressable>)}</View> : null}
                  <Text style={{ color: t.fg, fontSize: 17, lineHeight: 24 }} selectable>{m.text}</Text>
                </View>
              )
            ) : m.error ? <Text style={{ color: t.danger, fontSize: 17, lineHeight: 24 }}>{m.text}</Text> : (
              <View style={{ alignSelf: "stretch", gap: 10 }}>
                {parts(engine, m.text).map((part, i) => part.kind === "prompt" ? (
                  <View key={i} style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 16, backgroundColor: t.card, overflow: "hidden" }}>
                    <Text selectable style={{ color: t.fg, fontSize: 17, lineHeight: 24, padding: 14 }}>{part.text}</Text>
                    <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 10, paddingBottom: 10 }}>
                      <Pressable onPress={() => copy(`${m.id}-${i}`, part.text)} style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: t.line2 }}>{copied === `${m.id}-${i}` ? <Check size={14} color={t.fg} /> : <Copy size={14} color={t.fg} />}<Text style={{ color: t.fg, fontSize: 13, fontWeight: "500" }}>{copied === `${m.id}-${i}` ? "Copied" : "Copy"}</Text></Pressable>
                      <Pressable onPress={() => carry(part.text, at)} style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: t.line2 }}>{engine.forModel === "video" ? <Clapperboard size={14} color={t.fg} /> : <ImageStudioIcon size={14} color={t.fg} />}<Text style={{ color: t.fg, fontSize: 13, fontWeight: "500" }}>Use in {engine.forModel === "video" ? "Video Studio" : "Image Studio"}</Text></Pressable>
                    </View>
                  </View>
                ) : <Text key={i} selectable style={{ color: t.fg, fontSize: 17, lineHeight: 24 }}>{part.text}</Text>)}
              </View>
            )}
            {!busy && editing?.id !== m.id ? (m.role === "user"
              ? <Pressable accessibilityLabel="Edit and resend" onPress={() => setEditing({ id: m.id, text: m.text })} hitSlop={8} style={{ padding: 4 }}><Pencil size={14} color={t.muted} /></Pressable>
              : (m.error || at === msgs.length - 1) ? <Pressable accessibilityLabel="Try again" onPress={() => retry(at)} hitSlop={8} style={{ padding: 4 }}><RotateCcw size={14} color={t.muted} /></Pressable> : null) : null}
          </View>
        ))}
        {busy ? <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 16 }}><ActivityIndicator size="small" color={t.muted} /><Text style={{ color: t.muted, fontSize: 15 }}>Writing your prompt…</Text></View> : null}
      </ScrollView>
      <AttachmentViewer item={viewing} onClose={() => setViewing(null)} />
      <VideoRefsSheet open={picking} onClose={() => setPicking(false)} title="Ingredients" projectId={current?.id} pics={pics} onPics={(l) => setPics(l.slice(0, MAX_PICS))} picMax={MAX_PICS} clips={[]} onClips={() => {}} clipMax={0} sounds={[]} onSounds={() => {}} soundMax={0} />
    </Page>
  );
}
