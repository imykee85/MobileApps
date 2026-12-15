// "Edit video" and "Add sound" on a finished video, copied from the web's EditVideoDialog and AddSoundDialog (src/components/generate, src/components/voice).
import { ChevronDown, Scissors, Volume2 } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { Alert } from "@/components/AppAlert";
import { AudioRow } from "@/components/AudioRow";
import { MenuPick } from "@/components/MenuPick";
import { Sheet } from "@/components/kit";
import { errText, useApi } from "@/lib/api";
import { fmtCredits } from "@/lib/credit-units";
import type { AudioItem, Render } from "@/lib/types";
import { findVideoModel, videoPrice } from "@/lib/video-models";
import { useTheme } from "@/theme";

function Pill({ label, on, onPress, select }: { label: string; on?: boolean; onPress?: () => void; select?: boolean }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} style={{ minHeight: 44, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, borderWidth: 1, borderColor: on ? t.accent : t.line2, backgroundColor: on ? "rgba(192,7,7,0.14)" : "transparent" }}>
      <Text style={{ color: on ? t.fg : t.fg2, fontSize: 15, fontWeight: "500" }}>{label}</Text>{select ? <ChevronDown size={14} color={t.muted} /> : null}
    </Pressable>
  );
}
function Go({ label, busy, disabled, price, onPress }: { label: string; busy?: boolean; disabled?: boolean; price?: number | null; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable disabled={disabled || busy} onPress={onPress} style={{ minHeight: 48, borderRadius: 999, backgroundColor: disabled ? t.line2 : t.accent, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 }}>
      {busy ? <ActivityIndicator color={t.onAccent} /> : null}
      <Text style={{ color: t.onAccent, fontSize: 17, fontWeight: "600" }}>{label}</Text>
      {price != null ? <Text style={{ color: t.onAccent, fontSize: 15, opacity: 0.85 }}>· {fmtCredits(price)}</Text> : null}
    </Pressable>
  );
}
const Field = ({ label, children }: { label: string; children: React.ReactNode }) => { const t = useTheme(); return <View style={{ gap: 6 }}><Text style={{ color: t.muted, fontSize: 15 }}>{label}</Text>{children}</View>; };

// Seedance 2.5 changes what is in the clip as the prompt says (Edit), or continues it by 4 to 30 seconds (Extend). The new clip appears in the Gallery and Library.
export function EditVideoSheet({ video, onClose, onStarted }: { video: Render | null; onClose: () => void; onStarted?: () => void }) {
  const t = useTheme();
  const api = useApi();
  const [mode, setMode] = useState<"edit" | "extend">("edit");
  const [prompt, setPrompt] = useState("");
  const [ext, setExt] = useState(5);
  const [res, setRes] = useState("720p");
  const [audio, setAudio] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [started, setStarted] = useState(false);
  const [cfg, setCfg] = useState<{ creditsOn?: boolean; direct?: string[] }>({});
  useEffect(() => { if (video) { setStarted(false); setError(""); setPrompt(""); api.get<{ creditsOn?: boolean; direct?: string[] }>("/api/video/config").then(setCfg).catch(() => {}); } }, [video?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const model = findVideoModel("seedance_2_5");
  const seconds = mode === "edit" ? Math.max(1, Math.ceil(video?.durationSec ?? 5)) : ext;
  const price = cfg.creditsOn && model ? videoPrice(model, res, seconds, audio, cfg.direct?.includes(model.id) ? "direct" : "higgsfield") : null;

  async function go(confirm = false): Promise<void> {
    if (!video || !prompt.trim() || busy) return;
    setBusy(true); setError("");
    try {
      await api.post("/api/video/edit", { sourceId: video.id, mode, prompt: prompt.trim(), duration: mode === "extend" ? ext : undefined, resolution: res, audio, projectId: video.projectId ?? undefined, confirm: confirm || undefined });
      setStarted(true); onStarted?.();
    } catch (e) {
      const d = e as { status?: number; data?: { needsConfirm?: boolean; cost?: number } };
      if (d.status === 409 && d.data?.needsConfirm) { setBusy(false); Alert.alert(`This costs ${fmtCredits(d.data.cost ?? 0)} credits. Start it?`, undefined, [{ text: "Cancel", style: "cancel" }, { text: "Start", onPress: () => void go(true) }]); return; }
      setError(errText(e, "Could not start. Please try again."));
    } finally { setBusy(false); }
  }
  return (
    <Sheet open={!!video} onClose={onClose} title="Edit video" tall>
      {started ? <Text style={{ color: t.fg2, fontSize: 17, lineHeight: 24 }}>Started. The new clip appears in your Gallery and Library when it is ready.</Text> : (
        <View style={{ gap: 14 }}>
          <View style={{ flexDirection: "row", gap: 8 }}><Pill label="Edit" on={mode === "edit"} onPress={() => setMode("edit")} /><Pill label="Extend" on={mode === "extend"} onPress={() => setMode("extend")} /></View>
          <Field label={mode === "edit" ? "What should change" : "What happens next"}>
            <TextInput value={prompt} onChangeText={(v) => { setPrompt(v); setError(""); }} multiline maxLength={5000} placeholder={mode === "edit" ? "Make it night time with rain on the windows" : "The camera pulls back to reveal the whole city"} placeholderTextColor={t.placeholder} style={{ minHeight: 92, color: t.fg, fontSize: 17, lineHeight: 24, padding: 14, borderWidth: 1, borderColor: t.line2, borderRadius: 18, backgroundColor: t.input, textAlignVertical: "top" }} />
          </Field>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {mode === "extend" ? <MenuPick options={Array.from({ length: 27 }, (_, i) => ({ id: String(i + 4), label: `+${i + 4} s` }))} value={String(ext)} onChange={(v) => setExt(Number(v))}><Pill select label={`+${ext} s`} /></MenuPick> : null}
            <MenuPick options={["480p", "720p", "1080p"].map((r) => ({ id: r, label: r }))} value={res} onChange={setRes}><Pill select label={res} /></MenuPick>
            <Pill label="Sound" on={audio} onPress={() => setAudio((v) => !v)} />
          </View>
          {error ? <Text style={{ color: t.danger, fontSize: 15 }}>{error}</Text> : null}
          <Go label={mode === "edit" ? "Edit with Seedance 2.5" : "Extend with Seedance 2.5"} busy={busy} disabled={!prompt.trim()} price={price} onPress={() => void go()} />
        </View>
      )}
    </Sheet>
  );
}

type VoiceModel = { id: string; kinds: string[]; options: { videoInput?: boolean; maxVariants?: number | null; formats?: string[] | null }; maxChars: number; ready: boolean };
type TakeItem = AudioItem & { variants?: { url: string | null; durationMs: number | null; fileName: string }[] | null };

// Sound for a finished video (Mirelo): an optional description, keep the speech or not, how many variants, the file format and the price (asked BEFORE anything starts).
export function AddSoundSheet({ video, onClose }: { video: Render | null; onClose: () => void }) {
  const t = useTheme();
  const api = useApi();
  const [models, setModels] = useState<VoiceModel[] | null>(null);
  const model = models?.find((m) => m.kinds.includes("vsfx") && m.options.videoInput) ?? null;
  const [prompt, setPrompt] = useState("");
  const [speech, setSpeech] = useState(true);
  const [variants, setVariants] = useState(2);
  const [format, setFormat] = useState("wav");
  const [price, setPrice] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [item, setItem] = useState<TakeItem | null>(null);
  const [pick, setPick] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => { if (video) { setItem(null); setError(""); setPick(0); if (!models) api.get<{ models: VoiceModel[] }>("/api/audio/models").then((r) => setModels(r.models ?? [])).catch(() => setModels([])); } }, [video?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const body = { kind: "vsfx", model: model?.id, videoId: video?.id, text: prompt.trim(), preserveSpeech: speech, variants, format };
  useEffect(() => {
    if (!video || !model?.ready || item) return;
    setPrice(null);
    const h = setTimeout(async () => { try { const q = await api.post<{ credits?: number | null }>("/api/audio/quote", body); setPrice(typeof q.credits === "number" ? q.credits : null); setError(""); } catch (e) { setError(errText(e, "The price could not be checked.")); } }, 400);
    return () => clearTimeout(h);
  }, [video?.id, model?.id, model?.ready, speech, variants, format, prompt, item]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!item || item.status !== "pending") return;
    timer.current = setTimeout(async () => { try { setItem(await api.get<TakeItem>(`/api/audio/${item.id}`)); } catch { /* try again */ } }, 3000);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [item]); // eslint-disable-line react-hooks/exhaustive-deps
  async function go() {
    if (!model || !video) return;
    if (!model.ready) { setError("Sound for video is not available yet."); return; }
    setBusy(true); setError("");
    try { setItem(await api.post<TakeItem>("/api/audio/generate", { ...body, projectId: video.projectId })); } catch (e) { setError(errText(e, "The sound could not be started. Please try again.")); } finally { setBusy(false); }
  }
  const max = model?.options.maxVariants ?? 4;
  const list = item?.variants?.length ? item.variants : item?.url ? [{ url: item.url, durationMs: item.durationMs, fileName: "" }] : [];
  const chosen = list[Math.min(pick, Math.max(0, list.length - 1))];
  return (
    <Sheet open={!!video} onClose={onClose} title="Add sound" tall>
      {!item ? (
        <View style={{ gap: 14 }}>
          <Field label="Describe the sound (optional)">
            <TextInput value={prompt} onChangeText={(v) => { setPrompt(v); setError(""); }} multiline maxLength={model?.maxChars ?? 2000} placeholder="Footsteps on gravel, light wind" placeholderTextColor={t.placeholder} style={{ minHeight: 72, color: t.fg, fontSize: 17, lineHeight: 24, padding: 14, borderWidth: 1, borderColor: t.line2, borderRadius: 18, backgroundColor: t.input, textAlignVertical: "top" }} />
            <Text style={{ color: t.muted, fontSize: 13, textAlign: "right" }}>{prompt.length.toLocaleString("en-US")}/{(model?.maxChars ?? 2000).toLocaleString("en-US")}</Text>
          </Field>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Pill label="Keep speech" on={speech} onPress={() => setSpeech((v) => !v)} />
            <MenuPick options={Array.from({ length: max }, (_, i) => ({ id: String(i + 1), label: `${i + 1} ${i === 0 ? "variant" : "variants"}` }))} value={String(variants)} onChange={(v) => setVariants(Number(v))}><Pill select label={`${variants} ${variants === 1 ? "variant" : "variants"}`} /></MenuPick>
            {model?.options.formats && model.options.formats.length > 1 ? <MenuPick options={model.options.formats.map((f) => ({ id: f, label: f.toUpperCase() }))} value={format} onChange={setFormat}><Pill select label={format.toUpperCase()} /></MenuPick> : null}
          </View>
          {error ? <Text style={{ color: t.danger, fontSize: 15 }}>{error}</Text> : null}
          <Go label="Add sound" busy={busy} disabled={!model} price={price} onPress={() => void go()} />
        </View>
      ) : item.status === "pending" ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><ActivityIndicator color={t.accent} /><Text style={{ color: t.fg2, fontSize: 17 }}>Making the sound. This usually takes under a minute.</Text></View>
      ) : item.status === "failed" ? (
        <View style={{ gap: 12 }}><Text style={{ color: t.danger, fontSize: 17 }}>{item.error ?? "The sound could not be made."}</Text><Pill label="Try again" onPress={() => setItem(null)} /></View>
      ) : (
        <View style={{ gap: 12 }}>
          {list.length > 1 ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{list.map((_, i) => <Pill key={i} label={`Variant ${i + 1}`} on={i === pick} onPress={() => setPick(i)} />)}</View> : null}
          {chosen ? <AudioRow key={`${item.id}-${pick}`} item={{ ...item, url: chosen.url, durationMs: chosen.durationMs }} /> : null}
          <Text style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>Every variant is saved under Audio Studio. Play the video to hear it with the new sound.</Text>
        </View>
      )}
    </Sheet>
  );
}
