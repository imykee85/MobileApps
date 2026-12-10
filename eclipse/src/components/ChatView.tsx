import { Image } from "expo-image";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/AppText";
import * as Clipboard from "expo-clipboard";
import { Muted } from "@/components/kit";
import { useApi } from "@/lib/api";
import type { Line, Part } from "@/lib/core-chat";
import type { Render } from "@/lib/types";
import { useTheme } from "@/theme";

const TOOL_LABEL: Record<string, string> = { generate_image: "Making an image", search_library: "Searching your library", remember: "Saving to memory", recall: "Checking memory", send_to_app: "Preparing a send", list_projects: "Looking at your projects" };

function RenderCard({ id }: { id: string }) {
  const api = useApi();
  const t = useTheme();
  const [r, setR] = useState<Render | null>(null);
  useEffect(() => {
    let live = true;
    const load = () => api.get<Render>(`/api/generations/${id}`).then((x) => { if (live) setR(x); return x; }).catch(() => null);
    load().then((x) => { if (x?.status === "pending") { const iv = setInterval(async () => { const y = await load(); if (y && y.status !== "pending") clearInterval(iv); }, 4000); } });
    return () => { live = false; };
  }, [id, api]);
  return (
    <View style={{ width: 220, aspectRatio: r?.width && r?.height ? r.width / r.height : 1, borderRadius: 14, overflow: "hidden", backgroundColor: t.card, borderWidth: 1, borderColor: t.line, alignItems: "center", justifyContent: "center" }}>
      {r?.status === "completed" && r.imageUrl ? <Image source={{ uri: r.imageUrl }} style={{ width: "100%", height: "100%" }} contentFit="cover" /> : r?.status === "failed" ? <Text style={{ color: t.danger, padding: 10 }}>{r.error ?? "Did not finish"}</Text> : <ActivityIndicator color={t.accent} />}
    </View>
  );
}

type SendInfo = { id: string; appName: string; destination: string; text: string; hasPicture: boolean; status: string; error: string | null; isJob?: boolean };
function SendCard({ id }: { id: string }) {
  const api = useApi();
  const t = useTheme();
  const [s, setS] = useState<SendInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  useEffect(() => { api.get<SendInfo>(`/api/connect/sends/${id}`).then(setS).catch(() => {}); }, [id, api]);
  async function act(action: "send" | "cancel") {
    setBusy(true); setNote("");
    try { await api.post(`/api/connect/sends/${id}`, { action }); setS((x) => (x ? { ...x, status: action === "send" ? "sent" : "canceled" } : x)); } catch (e) { setNote(e instanceof Error ? e.message : "Could not do that."); } finally { setBusy(false); }
  }
  if (!s) return null;
  return (
    <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 14, padding: 12, gap: 8, backgroundColor: t.card }}>
      <Text style={{ color: t.muted, fontSize: 12, fontWeight: "700", letterSpacing: 1 }}>{s.isJob ? "READY TO START" : `SEND TO ${s.appName.toUpperCase()}`}{s.destination ? ` · ${s.destination}` : ""}</Text>
      <Text style={{ color: t.fg, fontSize: 15 }}>{s.text}</Text>
      {s.hasPicture ? <Muted>A picture is attached.</Muted> : null}
      {s.status === "pending" ? (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Pressable disabled={busy} onPress={() => act("send")} style={{ backgroundColor: t.accent, borderRadius: 18, paddingHorizontal: 18, minHeight: 38, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.onAccent, fontWeight: "600" }}>{s.isJob ? "Start" : "Send"}</Text></Pressable>
          <Pressable disabled={busy} onPress={() => act("cancel")} style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 18, paddingHorizontal: 18, minHeight: 38, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.fg }}>Cancel</Text></Pressable>
        </View>
      ) : <Muted>{s.status === "sent" ? "Done." : s.status === "canceled" ? "Canceled." : s.status}</Muted>}
      {note ? <Text style={{ color: t.danger }}>{note}</Text> : null}
    </View>
  );
}

function PartView({ p }: { p: Part }) {
  const t = useTheme();
  if (p.kind === "text") return <Text style={{ color: t.fg, fontSize: 16, lineHeight: 23 }} selectable>{p.text}</Text>;
  if (p.kind === "tool") return <Text style={{ color: t.muted, fontSize: 13 }}>{TOOL_LABEL[p.name] ?? p.name.replace(/_/g, " ")}...</Text>;
  if (p.kind === "render") return <RenderCard id={p.id} />;
  return <SendCard id={p.id} />;
}

export function ChatView({ lines, busy, empty }: { lines: Line[]; busy: boolean; empty?: React.ReactNode }) {
  const t = useTheme();
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  return (
    <ScrollView ref={ref} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 16, flexGrow: 1 }} onContentSizeChange={() => ref.current?.scrollToEnd({ animated: true })} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      {!lines.length ? empty : lines.map((l, i) => l.role === "user" ? (
        <View key={i} style={{ alignSelf: "flex-end", maxWidth: "86%", backgroundColor: t.card, borderRadius: 18, padding: 12, borderWidth: 1, borderColor: t.line }}><Text style={{ color: t.fg, fontSize: 16 }} selectable>{l.parts.map((p) => (p.kind === "text" ? p.text : "")).join("")}</Text></View>
      ) : (
        <View key={i} style={{ gap: 10 }}>
          {l.parts.map((p, j) => <PartView key={j} p={p} />)}
          {busy && i === lines.length - 1 && !l.parts.length ? <ActivityIndicator color={t.accent} style={{ alignSelf: "flex-start" }} /> : null}
          {l.parts.some((p) => p.kind === "text") && !(busy && i === lines.length - 1) ? <Pressable onPress={() => Clipboard.setStringAsync(l.parts.map((p) => (p.kind === "text" ? p.text : "")).join("\n"))}><Text style={{ color: t.muted2, fontSize: 13 }}>Copy</Text></Pressable> : null}
        </View>
      ))}
    </ScrollView>
  );
}
