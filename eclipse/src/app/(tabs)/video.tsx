import { Clapperboard, Layers, Plus, Volume2, VolumeX, X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Page } from "@/components/Shell";
import { RenderDetails, ratioOf } from "@/components/RenderDetails";
import { Chip, Muted, Row, Sheet, Tile } from "@/components/kit";
import { ApiError, errText, useApi } from "@/lib/api";
import { useRenders } from "@/lib/hooks";
import { usePickPicture } from "@/lib/pick-upload";
import { useSession } from "@/lib/session";
import type { Render } from "@/lib/types";
import { VIDEO_MODELS } from "@/lib/video-models";
import { useTheme } from "@/theme";

type Pic = { id: string; imageUrl: string; name: string };

export default function VideoStudio() {
  const t = useTheme();
  const api = useApi();
  const router = useRouter();
  const pick = usePickPicture();
  const { current } = useSession();
  const { items, reload } = useRenders({ projectId: current?.id, kind: "video", limit: 20, enabled: !!current });
  const [mid, setMid] = useState(VIDEO_MODELS[0].id);
  const m = VIDEO_MODELS.find((x) => x.id === mid) ?? VIDEO_MODELS[0];
  const [ratio, setRatio] = useState("16:9");
  const [secs, setSecs] = useState(5);
  const [quality, setQuality] = useState<string>("");
  const [sound, setSound] = useState(true);
  const [prompt, setPrompt] = useState("");
  const [start, setStart] = useState<Pic | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState<"" | "model" | "ratio" | "secs" | "quality" | "pics">("");
  const [open, setOpen] = useState<Render | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [uploads, setUploads] = useState<Pic[]>([]);

  useEffect(() => {
    if (!m.ratios.includes(ratio)) setRatio(m.ratios[0]);
    if (secs < m.min || secs > m.max) setSecs(Math.min(m.max, Math.max(m.min, 5)));
    setQuality(m.qualities.length ? (m.qualities.includes(quality) ? quality : m.qualities[Math.min(1, m.qualities.length - 1)]) : "");
  }, [m]); // eslint-disable-line react-hooks/exhaustive-deps
  const durations = useMemo(() => Array.from({ length: m.max - m.min + 1 }, (_, i) => m.min + i), [m]);
  const shown = items.find((r) => r.id === selected) ?? items[0] ?? null;

  // Pending videos are finished by asking their status route (the list does not finish videos).
  const pendingIds = items.filter((r) => r.status === "pending").map((r) => r.id).join(",");
  useEffect(() => {
    if (!pendingIds) return;
    const run = () => pendingIds.split(",").forEach((id) => api.get(`/api/generations/${id}/status`).then(() => reload()).catch(() => {}));
    run(); const iv = setInterval(run, 6000); return () => clearInterval(iv);
  }, [pendingIds, api, reload]);

  async function generate(confirm = false) {
    if (!prompt.trim() && !start) return;
    setBusy(true); setError("");
    try {
      const r = await api.post<{ id: string }>("/api/video", { prompt: prompt.trim(), model: m.id, duration: secs, resolution: quality || undefined, aspectRatio: ratio, audio: m.sound ? sound : undefined, start: start ? { type: "upload", id: start.id } : undefined, projectId: current?.id, confirm: confirm || undefined });
      setSelected(r.id); setPrompt(""); reload();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && e.data?.needsConfirm) {
        const cost = typeof e.data.cost === "number" ? ` ${Math.round((e.data.cost as number) / 10 * 10) / 10} credits` : "";
        Alert.alert("Confirm", `This video costs${cost || " more than usual"}. Go ahead?`, [{ text: "Cancel", style: "cancel" }, { text: "Confirm", onPress: () => generate(true) }]);
      } else setError(errText(e));
    } finally { setBusy(false); }
  }
  async function addStart() {
    try { const u = await pick(current?.id); if (u) { setStart({ id: u.id, imageUrl: u.imageUrl, name: u.name }); setSheet(""); } } catch (e) { setError(errText(e)); }
  }
  const loadUploads = () => api.get<{ items: Pic[] }>("/api/uploads").then((r) => setUploads(r.items ?? [])).catch(() => {});

  const preview = (
    <View style={{ alignItems: "center", gap: 12 }}>
      <Muted>{shown ? "" : "Describe the clip you imagine."}</Muted>
      <Pressable disabled={shown?.status !== "completed"} onPress={() => shown && setOpen(shown)} style={{ width: shown ? Math.min(300, 300 * Math.min(1, ratioOf(shown))) : 300, aspectRatio: shown ? ratioOf(shown) : 16 / 9, borderRadius: 18, overflow: "hidden", backgroundColor: t.card, borderWidth: 1, borderColor: t.line, alignItems: "center", justifyContent: "center" }}>
        {shown?.status === "pending" ? <View style={{ alignItems: "center", gap: 10 }}><ActivityIndicator color={t.accent} /><Muted>Making your video...</Muted></View> :
          shown?.status === "failed" ? <Text style={{ color: t.danger, padding: 16, textAlign: "center" }}>{shown.error ?? "This one did not finish."}</Text> :
          shown ? <View style={{ alignItems: "center", gap: 8 }}><Clapperboard size={32} color={t.fg} /><Text style={{ color: t.fg }}>Tap to watch</Text></View> :
          <View style={{ alignItems: "center", gap: 8 }}><Clapperboard size={30} color={t.muted} /><Muted>Your video appears here</Muted></View>}
      </Pressable>
      {items.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {items.slice(0, 10).map((r) => <Tile key={r.id} size={56} onPress={() => setSelected(r.id)}>{r.status === "pending" ? <ActivityIndicator color={t.accent} /> : <Clapperboard size={18} color={t.muted} />}</Tile>)}
          <Pressable onPress={() => router.navigate("/gallery")} style={{ width: 56, height: 56, borderRadius: 12, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><Layers size={20} color={t.fg} /></Pressable>
        </ScrollView>
      ) : null}
    </View>
  );

  const footer = (
    <View style={{ padding: 12, gap: 8, borderTopWidth: 1, borderTopColor: t.line, backgroundColor: t.bg }}>
      {error ? <Text style={{ color: t.danger, fontSize: 14 }}>{error}</Text> : null}
      <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 22, backgroundColor: t.input, padding: 10, gap: 8 }}>
        {start ? <View><Tile size={52} uri={start.imageUrl} /><Pressable onPress={() => setStart(null)} style={{ position: "absolute", top: -4, left: 44, backgroundColor: t.card, borderRadius: 10, borderWidth: 1, borderColor: t.line2 }}><X size={14} color={t.fg} /></Pressable></View> : null}
        <TextInput value={prompt} onChangeText={setPrompt} multiline placeholder="Describe the clip you imagine..." placeholderTextColor={t.placeholder} style={{ color: t.fg, fontSize: 16, maxHeight: 96, minHeight: 34 }} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, alignItems: "center" }}>
          {m.sound ? <Chip icon={sound ? <Volume2 size={16} color={t.fg} /> : <VolumeX size={16} color={t.muted} />} onPress={() => setSound((s) => !s)} /> : null}
          <Chip label={ratio} onPress={() => setSheet("ratio")} />
          <Chip label={`${secs} s`} onPress={() => setSheet("secs")} />
          {m.qualities.length ? <Chip label={quality} onPress={() => setSheet("quality")} /> : null}
          <Chip label={m.label} onPress={() => setSheet("model")} />
          {m.startFrame ? <Chip label="Start frame" icon={<Plus size={15} color={t.fg} />} active={!!start} onPress={() => { loadUploads(); setSheet("pics"); }} /> : null}
        </ScrollView>
        <Pressable onPress={() => generate()} disabled={busy || (!prompt.trim() && !start)} style={{ minHeight: 48, borderRadius: 24, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", opacity: busy || (!prompt.trim() && !start) ? 0.5 : 1 }}>
          {busy ? <ActivityIndicator color={t.onAccent} /> : <Text style={{ color: t.onAccent, fontSize: 17, fontWeight: "600" }}>Generate</Text>}
        </Pressable>
      </View>
    </View>
  );

  return (
    <Page title="Video Studio" footer={footer}>
      {!current ? <Muted>Create a project on the Dashboard first.</Muted> : preview}
      <Sheet open={sheet === "ratio"} onClose={() => setSheet("")} title="Aspect ratio"><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{m.ratios.map((r) => <Chip key={r} label={r} active={r === ratio} onPress={() => { setRatio(r); setSheet(""); }} />)}</View></Sheet>
      <Sheet open={sheet === "secs"} onClose={() => setSheet("")} title="Length"><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{durations.map((d) => <Chip key={d} label={`${d} s`} active={d === secs} onPress={() => { setSecs(d); setSheet(""); }} />)}</View></Sheet>
      <Sheet open={sheet === "quality"} onClose={() => setSheet("")} title="Quality"><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{m.qualities.map((q) => <Chip key={q} label={q} active={q === quality} onPress={() => { setQuality(q); setSheet(""); }} />)}</View></Sheet>
      <Sheet open={sheet === "model"} onClose={() => setSheet("")} title="Model" tall>{VIDEO_MODELS.map((x) => <Row key={x.id} label={x.label} sub={x.blurb} selected={x.id === mid} onPress={() => { setMid(x.id); setSheet(""); }} />)}</Sheet>
      <Sheet open={sheet === "pics"} onClose={() => setSheet("")} title="Start frame" tall>
        <Row label="Upload from your phone" onPress={addStart} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{uploads.filter((u) => u.imageUrl).slice(0, 60).map((u) => <Tile key={u.id} size={92} uri={u.imageUrl} onPress={() => { setStart(u); setSheet(""); }} />)}</View>
      </Sheet>
      <RenderDetails item={open} onClose={() => setOpen(null)} onChanged={reload} />
    </Page>
  );
}
