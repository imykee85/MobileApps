import { AttachmentViewer, type Viewed } from "@/components/AttachmentViewer";
import { ReportLink } from "@/components/ReportLink";
import { Image } from "expo-image";
import * as Clipboard from "expo-clipboard";
import * as Speech from "expo-speech";
import { AlertCircle, Brain, Check, Copy, Film, Folder, Image as ImageIcon, Pencil, Puzzle, Send, Square, Volume2, Wrench } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/AppText";
import { Muted } from "@/components/kit";
import { useRouter } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import { AudioRow } from "@/components/AudioRow";
import { useApi, useAuthHeaders } from "@/lib/api";
import { API_URL } from "@/lib/config";
import type { Att, Line, Part } from "@/lib/core-chat";
import type { AudioItem, Render } from "@/lib/types";
import { useTheme } from "@/theme";

// The Core thread, copied from the web's ChatThread: the person's message with its attached pictures, tool chips, renders the assistant started (with progress), the
// confirm-before-send card, an edit pencil, the error line, "Working", and a read-aloud button.
const TOOL_LABEL: Record<string, string> = {
  generate_image: "Started a render", check_render: "Checked a render", list_recent_renders: "Looked at recent renders", list_projects: "Looked at your projects", search_library: "Searched your Library", view_render: "Looked at a render", list_image_models: "Looked up image models",
  remember: "Saved to memory", recall: "Read your memory", forget: "Removed from memory", list_skills: "Looked at skills", use_skill: "Followed a skill",
  make_video: "Prepared a video", make_voice: "Prepared a voiceover", make_music: "Prepared music", make_sfx: "Prepared a sound", make_3d: "Prepared a 3D model", list_video_models: "Looked at the video models", check_started: "Checked what was started", list_assets: "Looked at your Assets",
  list_connected_apps: "Checked connected apps", send_to_app: "Prepared a message",
};
const toolIcon = (name: string, c: string) => (name.includes("render") || name === "generate_image" || name === "search_library" || name === "list_image_models" ? <ImageIcon size={14} color={c} />
  : name === "make_video" || name === "list_video_models" ? <Film size={14} color={c} /> : name === "make_voice" || name === "make_music" || name === "make_sfx" ? <Volume2 size={14} color={c} /> : name === "list_projects" ? <Folder size={14} color={c} /> : name === "remember" || name === "recall" || name === "forget" ? <Brain size={14} color={c} />
  : name === "list_skills" || name === "use_skill" ? <Puzzle size={14} color={c} /> : name === "list_connected_apps" || name === "send_to_app" ? <Send size={14} color={c} /> : <Wrench size={14} color={c} />);

function RenderCard({ id }: { id: string }) {
  const [full, setFull] = useState(false);
  const api = useApi();
  const t = useTheme();
  const [r, setR] = useState<Render | null>(null);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const item = await api.get<Render>(`/api/generations/${id}/status`);
        if (stop) return;
        setR(item);
        if (item.status !== "pending") return;
      } catch (e) { if ((e as { status?: number })?.status === 404) { setGone(true); return; } }
      if (!stop) timer = setTimeout(poll, 3000);
    };
    void poll();
    return () => { stop = true; clearTimeout(timer); };
  }, [id, api]);
  const note = (icon: React.ReactNode, text: string) => <View style={{ flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: t.line2, borderRadius: 14, padding: 12, backgroundColor: t.card }}>{icon}<Text style={{ color: t.fg, fontSize: 15, flexShrink: 1 }}>{text}</Text></View>;
  if (gone) return note(<AlertCircle size={16} color={t.fg} />, "This render was deleted.");
  if (!r || r.status === "pending") return note(<ActivityIndicator size="small" color={t.accent} />, `Rendering${r?.prompt ? `: ${r.prompt.slice(0, 80)}` : "…"}`);
  if (r.status === "failed") return note(<AlertCircle size={16} color={t.fg} />, r.error ?? "This render could not be made.");
  const ratio = (() => { const [a, b] = (r.aspectRatio ?? "1:1").split(":").map(Number); return a > 0 && b > 0 ? a / b : 1; })();
  if (r.kind === "video" && r.imageUrl) return <ClipPlayer uri={r.imageUrl} ratio={ratio} />;
  return (
    <>
      <AttachmentViewer item={full && r.imageUrl ? { kind: "picture", uri: r.imageUrl, name: r.prompt } : null} onClose={() => setFull(false)} />
      <Pressable onPress={() => { if (r.imageUrl) setFull(true); }} style={{ width: 260, maxWidth: "100%", aspectRatio: ratio, borderRadius: 14, overflow: "hidden", backgroundColor: t.card, borderWidth: 1, borderColor: t.line }} accessibilityLabel={r.prompt}>
        <Image source={{ uri: r.imageUrl ?? "" }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
      </Pressable>
    </>
  );
}

// A video Core made, playing where it was asked for.
function ClipPlayer({ uri, ratio }: { uri: string; ratio: number }) {
  const player = useVideoPlayer(uri, (p) => { p.loop = true; });
  return <VideoView player={player} style={{ width: 260, maxWidth: "100%", aspectRatio: ratio, borderRadius: 14, backgroundColor: "#000" }} nativeControls contentFit="cover" />;
}

type Made = { kind: "image" | "video" | "audio" | "model3d"; id: string };
// What a started card is making, on the card itself.
function MadeCard({ made }: { made: Made }) {
  const api = useApi();
  const t = useTheme();
  const router = useRouter();
  const own = made.kind === "audio" || made.kind === "model3d";
  const [item, setItem] = useState<AudioItem | null>(null);
  const [state, setState] = useState<{ status: string; error?: string | null }>({ status: "pending" });
  useEffect(() => {
    if (!own) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const d = await api.get<{ item?: AudioItem } & AudioItem>(made.kind === "audio" ? `/api/audio/${made.id}` : `/api/design/3d/${made.id}`);
        const one = d.item ?? d;
        if (stop) return;
        if (made.kind === "audio") setItem(one);
        setState({ status: one.status, error: one.error });
        if (one.status === "completed" || one.status === "failed") return;
      } catch (e) { if ((e as { status?: number })?.status === 404) { setState({ status: "failed", error: "This was deleted." }); return; } }
      if (!stop) timer = setTimeout(poll, 4000);
    };
    void poll();
    return () => { stop = true; clearTimeout(timer); };
  }, [api, made.id, made.kind, own]);
  if (!own) return <RenderCard id={made.id} />;
  if (state.status === "failed") return <Text style={{ color: t.danger }}>{state.error ?? "This could not be made."}</Text>;
  if (state.status !== "completed") return <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><ActivityIndicator size="small" color={t.accent} /><Muted>Making it…</Muted></View>;
  if (item) return <AudioRow item={item} />;
  return <Pressable onPress={() => router.push({ pathname: "/design", params: { tab: "3d", open: made.id } })} hitSlop={8}><Text style={{ color: t.fg, textDecorationLine: "underline" }}>Open the 3D model</Text></Pressable>;
}

type SendInfo = { made?: Made | null; id?: string; isJob?: boolean; appName: string; destination: string; text: string; hasPicture: boolean; status: string; error?: string | null };
// A message the assistant prepared for a connected app. Nothing leaves until the person presses Send here (the server enforces it).
function SendCard({ id }: { id: string }) {
  const api = useApi();
  const t = useTheme();
  const [s, setS] = useState<SendInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { api.get<SendInfo>(`/api/connect/sends/${id}`).then(setS).catch(() => {}); }, [id, api]);
  if (!s) return <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><ActivityIndicator size="small" color={t.accent} /><Muted>Preparing a message…</Muted></View>;
  const decide = async (action: "send" | "cancel") => {
    setBusy(true); setErr("");
    try {
      const d = await api.post<{ status?: string; error?: string | null; made?: Made | null }>(`/api/connect/sends/${id}`, { action });
      setS((i) => (i ? { ...i, status: d.status ?? i.status, error: d.error ?? null, made: d.made ?? i.made } : i));
    } catch (e) {
      const d = (e as { data?: { status?: string; error?: string } })?.data;
      if (d?.status) setS((i) => (i ? { ...i, status: d.status!, error: d.error ?? null } : i));
      setErr(e instanceof Error ? e.message : "That did not work. Please try again.");
    }
    setBusy(false);
  };
  const where = s.destination ? `${s.appName} (${s.destination})` : s.appName;
  const head = s.isJob
    ? (s.status === "sent" ? "Started" : s.status === "canceled" ? "Canceled: not started" : s.status === "expired" ? "Expired: not started" : s.status === "failed" ? "Could not start" : "Start this job?")
    : (s.status === "sent" ? `Sent to ${where}` : s.status === "canceled" ? `Canceled: not sent to ${where}` : s.status === "expired" ? `Expired: not sent to ${where}` : s.status === "failed" ? `Could not send to ${where}` : `Send to ${where}?`);
  return (
    <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 14, padding: 12, gap: 8, backgroundColor: t.card }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Send size={14} color={t.muted} /><Text style={{ color: t.muted, fontSize: 13, fontWeight: "600" }}>{head}</Text></View>
      <Text style={{ color: t.fg, fontSize: 16 }}>{s.text}</Text>
      {s.hasPicture ? <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><ImageIcon size={13} color={t.muted} /><Muted>A picture is attached</Muted></View> : null}
      {err || (s.status === "failed" && s.error) ? <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><AlertCircle size={15} color={t.danger} /><Text style={{ color: t.danger, flexShrink: 1 }}>{err || s.error}</Text></View> : null}
      {s.status === "pending" ? (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Pressable disabled={busy} onPress={() => decide("send")} style={{ backgroundColor: t.accent, borderRadius: 999, paddingHorizontal: 18, minHeight: 44, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.onAccent, fontWeight: "600" }}>{s.isJob ? "Start" : "Send"}</Text></Pressable>
          <Pressable disabled={busy} onPress={() => decide("cancel")} style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 999, paddingHorizontal: 18, minHeight: 44, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.fg }}>Cancel</Text></Pressable>
        </View>
      ) : null}
      {s.made ? <MadeCard made={s.made} /> : null}
    </View>
  );
}

// What the person attached, as tiles in the transcript (pictures, a video as a tile with its name).
function AttTiles({ items }: { items: Att[] }) {
  const t = useTheme();
  const headers = useAuthHeaders();
  const [viewing, setViewing] = useState<Viewed | null>(null);
  // Tapping a picture or video in the transcript opens it at full size.
  const open = (a: Att) => {
    const kind = a.type === "video" ? "video" : "picture";
    const path = `${API_URL}/api/${a.type === "render" || a.type === "video" ? "generations" : "uploads"}/${a.id}/file`;
    setViewing({ kind, uri: path, headers: headers ?? undefined, name: a.label });
  };
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "flex-end" }}>
      {items.map((a, i) => a.type === "video"
        ? <Pressable key={`${a.id}-${i}`} accessibilityLabel={`Open ${a.label}`} onPress={() => open(a)} style={{ width: 64, height: 64, borderRadius: 10, backgroundColor: t.input, borderWidth: t.edge, borderColor: t.line, alignItems: "center", justifyContent: "center", padding: 4 }}><Film size={20} color={t.fg} /><Text numberOfLines={1} style={{ color: t.fg, fontSize: 11 }}>{a.label}</Text></Pressable>
        : <Pressable key={`${a.id}-${i}`} accessibilityLabel={`Open ${a.label}`} onPress={() => open(a)} style={{ width: 64, height: 64, borderRadius: 10, overflow: "hidden", backgroundColor: t.input, borderWidth: t.edge, borderColor: t.line }}>
          <Image source={{ uri: `${API_URL}/api/${a.type === "render" ? "generations" : "uploads"}/${a.id}/thumb`, headers: headers ?? undefined }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
        </Pressable>)}
      <AttachmentViewer item={viewing} onClose={() => setViewing(null)} />
    </View>
  );
}

// Read a reply aloud with the device's own voice. Tapping again stops it.
function ReadAloud({ text }: { text: string }) {
  const t = useTheme();
  const [on, setOn] = useState(false);
  useEffect(() => () => { Speech.stop(); }, []);
  if (!text.trim()) return null;
  const toggle = () => {
    if (on) { Speech.stop(); setOn(false); return; }
    Speech.stop();
    Speech.speak(text.slice(0, 4000), { onDone: () => setOn(false), onStopped: () => setOn(false), onError: () => setOn(false) });
    setOn(true);
  };
  return <Pressable accessibilityLabel={on ? "Stop reading" : "Read aloud"} onPress={toggle} hitSlop={10} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>{on ? <Square size={15} color={t.muted2} /> : <Volume2 size={17} color={t.muted2} />}</Pressable>;
}

function PartView({ p }: { p: Part }) {
  const t = useTheme();
  if (p.kind === "att") return <AttTiles items={p.items} />;
  if (p.kind === "text") return <Text style={{ color: t.fg, fontSize: 17, lineHeight: 24 }} selectable>{p.text}</Text>;
  if (p.kind === "tool") return <View style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", borderWidth: 1, borderColor: t.line2, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6 }}>{toolIcon(p.name, t.muted)}<Text style={{ color: t.muted, fontSize: 14 }}>{TOOL_LABEL[p.name] ?? (p.name.startsWith("sandbox") ? "Worked in the build space" : "Used a tool")}</Text><Check size={13} color={t.muted} /></View>;
  if (p.kind === "render") return <RenderCard id={p.id} />;
  return <SendCard id={p.id} />;
}

export function ChatView({ lines, busy, empty, onEdit }: { lines: Line[]; busy: boolean; empty?: React.ReactNode; onEdit?: (index: number) => void }) {
  const t = useTheme();
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  return (
    <ScrollView ref={ref} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 16, flexGrow: 1 }} onContentSizeChange={() => ref.current?.scrollToEnd({ animated: true })} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      {!lines.length ? empty : lines.map((l, i) => l.role === "user" ? (
        <View key={i} style={{ alignSelf: "flex-end", maxWidth: "86%", gap: 6, alignItems: "flex-end" }}>
          <View style={{ backgroundColor: t.card, borderRadius: 18, padding: 12, borderWidth: 1, borderColor: t.line, gap: 8 }}>{l.parts.map((p, j) => <PartView key={j} p={p} />)}</View>
          {onEdit && !busy ? <Pressable accessibilityLabel="Edit this message" onPress={() => onEdit(i)} hitSlop={10} style={{ width: 44, height: 32, alignItems: "flex-end", justifyContent: "center" }}><Pencil size={15} color={t.muted2} /></Pressable> : null}
        </View>
      ) : (
        <View key={i} style={{ gap: 10 }}>
          {l.parts.map((p, j) => <PartView key={j} p={p} />)}
          {l.error ? <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><AlertCircle size={15} color={t.danger} /><Text style={{ color: t.danger, flexShrink: 1 }}>{l.error}</Text></View> : null}
          {busy && i === lines.length - 1 && !l.error ? <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><ActivityIndicator size="small" color={t.accent} /><Muted>Working</Muted></View> : null}
          {!(busy && i === lines.length - 1) && l.parts.some((p) => p.kind === "text") ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <ReadAloud text={l.parts.map((p) => (p.kind === "text" ? p.text : "")).join(" ")} />
              <Pressable accessibilityLabel="Copy" onPress={() => Clipboard.setStringAsync(l.parts.map((p) => (p.kind === "text" ? p.text : "")).join("\n"))} hitSlop={10} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Copy size={16} color={t.muted2} /></Pressable>
              <ReportLink kind="reply" targetId={`core:${i}`} note={l.parts.map((p) => (p.kind === "text" ? p.text : "")).join(" ")} />
            </View>
          ) : null}
        </View>
      ))}
    </ScrollView>
  );
}
