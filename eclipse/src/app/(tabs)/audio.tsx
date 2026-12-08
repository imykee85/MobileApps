import { Minus, Plus } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { AudioRow } from "@/components/AudioRow";
import { Page } from "@/components/Shell";
import { Chip, Empty, Muted, Row, Sheet, Spinner } from "@/components/kit";
import { errText, useApi } from "@/lib/api";
import { useSession } from "@/lib/session";
import type { AudioItem } from "@/lib/types";
import { useTheme } from "@/theme";

type Model = { id: string; label: string; providerLabel: string; kind: string; maxChars: number; ready: boolean; supports: { speed?: boolean } };
type Voice = { id: string; name: string; description?: string; labels?: Record<string, string> };
const MODES = [{ id: "tts", label: "Speak" }, { id: "sfx", label: "Effects" }, { id: "music", label: "Music" }] as const;

export default function AudioStudio() {
  const t = useTheme();
  const api = useApi();
  const { current } = useSession();
  const [mode, setMode] = useState<(typeof MODES)[number]["id"]>("tts");
  const [models, setModels] = useState<Model[]>([]);
  const [mid, setMid] = useState<Record<string, string>>({});
  const [voices, setVoices] = useState<Voice[]>([]);
  const [voice, setVoice] = useState<Voice | null>(null);
  const [takes, setTakes] = useState<AudioItem[] | null>(null);
  const [text, setText] = useState("");
  const [speed, setSpeed] = useState(1);
  const [secs, setSecs] = useState(10);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState<"" | "model" | "voice">("");
  const pending = useRef(false);

  useEffect(() => { api.get<{ models: Model[] }>("/api/audio/models").then((r) => setModels(r.models ?? [])).catch((e) => setError(errText(e))); }, [api]);
  const list = models.filter((m) => m.kind === mode);
  const model = list.find((m) => m.id === mid[mode]) ?? list[0] ?? null;
  const loadTakes = useCallback(() => api.get<{ items: AudioItem[] }>("/api/audio?scope=studio").then((r) => { setTakes(r.items ?? []); pending.current = (r.items ?? []).some((x) => x.status === "pending"); }).catch(() => setTakes([])), [api]);
  useEffect(() => { loadTakes(); const iv = setInterval(() => { if (pending.current) loadTakes(); }, 4000); return () => clearInterval(iv); }, [loadTakes]);
  useEffect(() => {
    setVoice(null); setVoices([]);
    if (mode !== "tts" || !model) return;
    api.get<{ voices: Voice[] }>(`/api/audio/voices?model=${encodeURIComponent(model.id)}`).then((r) => { setVoices(r.voices ?? []); setVoice((r.voices ?? [])[0] ?? null); }).catch(() => {});
  }, [mode, model?.id, api]); // eslint-disable-line react-hooks/exhaustive-deps

  async function make() {
    if (!model || !text.trim()) return;
    setBusy(true); setError("");
    try {
      await api.post("/api/audio/generate", mode === "tts"
        ? { kind: "tts", text: text.trim(), model: model.id, voiceId: voice?.id, voiceName: voice?.name, speed: model.supports.speed ? speed : undefined, projectId: current?.id }
        : { kind: mode, text: text.trim(), model: model.id, durationSec: secs, projectId: current?.id });
      setText(""); pending.current = true; loadTakes();
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }

  const footer = (
    <View style={{ padding: 12, gap: 8, borderTopWidth: 1, borderTopColor: t.line, backgroundColor: t.bg }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{MODES.map((x) => <Chip key={x.id} label={x.label} active={mode === x.id} onPress={() => setMode(x.id)} />)}</ScrollView>
      {error ? <Text style={{ color: t.danger, fontSize: 14 }}>{error}</Text> : model && !model.ready ? <Text style={{ color: t.muted, fontSize: 14 }}>This voice model is not available yet.</Text> : null}
      <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 22, backgroundColor: t.input, padding: 10, gap: 8 }}>
        <TextInput value={text} onChangeText={setText} multiline placeholder={mode === "tts" ? "Write the script..." : mode === "sfx" ? "Describe the sound..." : "Describe the music..."} placeholderTextColor={t.placeholder} style={{ color: t.fg, fontSize: 16, maxHeight: 110, minHeight: 40 }} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, alignItems: "center" }}>
          <Chip label={model?.label ?? "Model"} onPress={() => setSheet("model")} />
          {mode === "tts" ? <Chip label={voice?.name ?? "Voice"} onPress={() => setSheet("voice")} /> : null}
          {mode === "tts" && model?.supports.speed ? (
            <View style={{ flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: t.line2, borderRadius: 18, minHeight: 36 }}>
              <Pressable hitSlop={6} onPress={() => setSpeed((s) => Math.max(0.7, Math.round((s - 0.1) * 10) / 10))} style={{ paddingHorizontal: 10 }}><Minus size={16} color={t.fg} /></Pressable>
              <Text style={{ color: t.fg, fontSize: 15 }}>{speed.toFixed(1)}x</Text>
              <Pressable hitSlop={6} onPress={() => setSpeed((s) => Math.min(1.2, Math.round((s + 0.1) * 10) / 10))} style={{ paddingHorizontal: 10 }}><Plus size={16} color={t.fg} /></Pressable>
            </View>
          ) : null}
          {mode !== "tts" ? (
            <View style={{ flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: t.line2, borderRadius: 18, minHeight: 36 }}>
              <Pressable hitSlop={6} onPress={() => setSecs((s) => Math.max(mode === "sfx" ? 1 : 10, s - 5))} style={{ paddingHorizontal: 10 }}><Minus size={16} color={t.fg} /></Pressable>
              <Text style={{ color: t.fg, fontSize: 15 }}>{secs} s</Text>
              <Pressable hitSlop={6} onPress={() => setSecs((s) => Math.min(mode === "sfx" ? 30 : 120, s + 5))} style={{ paddingHorizontal: 10 }}><Plus size={16} color={t.fg} /></Pressable>
            </View>
          ) : null}
        </ScrollView>
        <Pressable onPress={make} disabled={busy || !text.trim() || !model} style={{ minHeight: 48, borderRadius: 24, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", opacity: busy || !text.trim() || !model ? 0.5 : 1 }}>
          {busy ? <ActivityIndicator color={t.onAccent} /> : <Text style={{ color: t.onAccent, fontSize: 17, fontWeight: "600" }}>Generate</Text>}
        </Pressable>
      </View>
    </View>
  );

  return (
    <Page title="Audio Studio" footer={footer}>
      <Muted>{mode === "tts" ? "Pick a voice, write the script." : mode === "sfx" ? "Describe a sound and Eclipse makes it." : "Describe the music you want."} Transcripts and cloning voices are on the website for now.</Muted>
      {takes === null ? <Spinner /> : !takes.length ? <Empty title="No takes yet" body="Your voices, sounds and music appear here." /> : <View>{takes.map((a) => <AudioRow key={a.id} item={a} />)}</View>}
      <Sheet open={sheet === "model"} onClose={() => setSheet("")} title="Model" tall>{list.map((m) => <Row key={m.id} label={m.label} sub={m.providerLabel} selected={m.id === model?.id} onPress={() => { setMid((x) => ({ ...x, [mode]: m.id })); setSheet(""); }} />)}</Sheet>
      <Sheet open={sheet === "voice"} onClose={() => setSheet("")} title="Voice" tall>{voices.length ? voices.map((v) => <Row key={v.id} label={v.name} sub={v.description ?? Object.values(v.labels ?? {}).join(", ")} selected={v.id === voice?.id} onPress={() => { setVoice(v); setSheet(""); }} />) : <Muted>No voices are available for this model yet.</Muted>}</Sheet>
    </Page>
  );
}
