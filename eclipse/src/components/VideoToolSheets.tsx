// "Edit video" and "Add sound" on a finished video, copied from the web's EditVideoDialog and AddSoundDialog (src/components/generate, src/components/voice).
import { save } from "@/lib/save";
import { useAudioPlayer } from "expo-audio";
import { useEvent } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import { ChevronDown, Download, Film, Volume2, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { Alert } from "@/components/AppAlert";
import { MenuPick } from "@/components/MenuPick";
import { AudioRow } from "@/components/AudioRow";
import { Sheet } from "@/components/kit";
import { errText, useApi } from "@/lib/api";
import { fmtCredits } from "@/lib/credit-units";
import type { AudioItem, Render } from "@/lib/types";
import { setGates } from "@/lib/model-gates";
import { editModels, findVideoModel, videoPrice } from "@/lib/video-models";
import { useTheme } from "@/theme";

function Pill({ label, on, onPress, select }: { label: string; on?: boolean; onPress?: () => void; select?: boolean }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} style={{ minHeight: 44, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, borderWidth: 1, borderColor: on ? t.accent : t.line2, backgroundColor: on ? `${t.accent}1f` : t.chip }}>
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

// The chosen model (Seedance 2.5, or a newer one that can edit once it is switched on) changes what is in the clip as the prompt says (Edit), or continues it by 4 to 30 seconds (Extend). The new clip appears in the Gallery and Library.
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
  const [cfg, setCfg] = useState<{ creditsOn?: boolean; direct?: string[]; on?: string[]; off?: string[] }>({});
  useEffect(() => { if (video) { setStarted(false); setError(""); setPrompt(""); api.get<{ creditsOn?: boolean; direct?: string[]; on?: string[]; off?: string[] }>("/api/video/config").then((c) => { setGates(c); setCfg(c); }).catch(() => {}); } }, [video?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [modelId, setModelId] = useState("seedance_2_5");
  const others = editModels(); // the newer models that can edit, when they are switched on
  const model = others.find((x) => x.id === modelId) ?? findVideoModel("seedance_2_5"), limits = model?.live?.edits;
  const qualities = limits ? model!.live!.resolution!.values.filter((r) => !(model!.id === "seedance_2_6_flash" && r === "1080p")) : ["480p", "720p", "1080p"];
  const extMin = limits?.extMin ?? 4, extMax = limits?.extMax ?? 30, soundAlways = !!model?.live?.soundAlways;
  const pickModel = (id: string) => { setModelId(id); setError(""); const e = others.find((x) => x.id === id)?.live; if (!(e?.resolution?.values ?? ["480p", "720p", "1080p"]).includes(res)) setRes("720p"); setExt((n) => Math.min(e?.edits?.extMax ?? 30, Math.max(e?.edits?.extMin ?? 4, n))); };
  const source = Math.max(1, Math.ceil(video?.durationSec ?? 5)), onDirect = !!model && !!cfg.direct?.includes(model.id);
  const seconds = mode === "edit" ? source : ext;
  const price = cfg.creditsOn && model ? videoPrice(model, res, seconds, audio, onDirect ? "direct" : "higgsfield", onDirect ? source : undefined) : null;

  async function go(confirm = false): Promise<void> {
    if (!video || !prompt.trim() || busy) return;
    setBusy(true); setError("");
    try {
      await api.post("/api/video/edit", { sourceId: video.id, mode, prompt: prompt.trim(), duration: mode === "extend" ? ext : undefined, resolution: res, audio, model: limits ? model?.id : undefined, projectId: video.projectId ?? undefined, confirm: confirm || undefined });
      setStarted(true); onStarted?.();
    } catch (e) {
      const d = e as { status?: number; data?: { needsConfirm?: boolean; cost?: number } };
      if (d.status === 409 && d.data?.needsConfirm) { setBusy(false); Alert.alert(`This costs ${fmtCredits(d.data.cost ?? 0)} credits. Start it?`, undefined, [{ text: "Cancel", style: "cancel" }, { text: "Start", onPress: () => void go(true) }]); return; }
      setError(errText(e, "Could not start. Please try again."));
    } finally { setBusy(false); }
  }
  return (
    <Sheet tool open={!!video} onClose={onClose} title="Edit video" tall>
      {started ? <Text style={{ color: t.fg2, fontSize: 17, lineHeight: 24 }}>Started. The new clip appears in your Gallery and Library when it is ready.</Text> : (
        <View style={{ gap: 14 }}>
          <View style={{ flexDirection: "row", gap: 8 }}><Pill label="Edit" on={mode === "edit"} onPress={() => setMode("edit")} /><Pill label="Extend" on={mode === "extend"} onPress={() => setMode("extend")} /></View>
          <Field label={mode === "edit" ? "What should change" : "What happens next"}>
            <TextInput value={prompt} onChangeText={(v) => { setPrompt(v); setError(""); }} multiline maxLength={5000} placeholder={mode === "edit" ? "Make it night time with rain on the windows" : "The camera pulls back to reveal the whole city"} placeholderTextColor={t.placeholder} style={{ minHeight: 92, color: t.fg, fontSize: 17, lineHeight: 24, padding: 14, borderWidth: 1, borderColor: t.line2, borderRadius: 18, backgroundColor: t.input, textAlignVertical: "top" }} />
          </Field>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {others.length ? <MenuPick options={[{ id: "seedance_2_5", label: "Seedance 2.5" }, ...others.map((x) => ({ id: x.id, label: x.label }))]} value={model?.id ?? ""} onChange={pickModel}><Pill select label={model?.label ?? "Seedance 2.5"} /></MenuPick> : null}
            {mode === "extend" ? <MenuPick options={Array.from({ length: extMax - extMin + 1 }, (_, i) => ({ id: String(i + extMin), label: `+${i + extMin} s` }))} value={String(ext)} onChange={(v) => setExt(Number(v))}><Pill select label={`+${ext} s`} /></MenuPick> : null}
            <MenuPick options={qualities.map((r) => ({ id: r, label: r }))} value={res} onChange={setRes}><Pill select label={res} /></MenuPick>
            {soundAlways ? <View accessible accessibilityLabel="Sound included" style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><Volume2 size={16} color={t.fg} /></View> : <Pill label="Sound" on={audio} onPress={() => setAudio((v) => !v)} />}
          </View>
          {limits?.newPartOnly && mode === "extend" ? <Text style={{ color: t.muted, fontSize: 15 }}>You get the new part as its own clip. Join them in the Editor.</Text> : null}
          {error ? <Text style={{ color: t.danger, fontSize: 15 }}>{error}</Text> : null}
          <Go label={`${mode === "edit" ? "Edit" : "Extend"} with ${model?.label ?? "Seedance 2.5"}`} busy={busy} disabled={!prompt.trim()} price={price} onPress={() => void go()} />
        </View>
      )}
    </Sheet>
  );
}

type VoiceModel = { id: string; kinds: string[]; options: { videoInput?: boolean; maxVariants?: number | null; formats?: string[] | null }; maxChars: number; ready: boolean };
type TakeItem = AudioItem & { variants?: { url: string | null; durationMs: number | null; fileName: string }[] | null; videoUrl?: string | null; canMux?: boolean };


// The web's SoundTake: the clip plays MUTED and the chosen sound plays with it, kept in step (play, pause, seek), so the result is heard as it will be used. "Download video with sound"
// merges the chosen variant into the video on a cloud computer (a media.mux job) and opens the result; it shows only while that feature is switched on (canMux).
function SoundTake({ item, list, pick, setPick }: { item: TakeItem; list: { url: string | null; durationMs: number | null; fileName: string }[]; pick: number; setPick: (n: number) => void }) {
  const t = useTheme();
  const api = useApi();
  const chosen = list[Math.min(pick, Math.max(0, list.length - 1))];
  const hasVideo = !!item.videoUrl;
  const video = useVideoPlayer(item.videoUrl ?? null, (p) => { p.muted = true; p.loop = false; });
  const audio = useAudioPlayer(chosen?.url ? { uri: chosen.url } : null);
  const playing = useEvent(video, "playingChange", { isPlaying: video.playing });
  useEffect(() => {
    if (!hasVideo) return;
    try { if (playing.isPlaying) { audio.seekTo(video.currentTime); audio.play(); } else audio.pause(); } catch { /* released */ }
  }, [playing.isPlaying]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // a seek in the video moves the sound with it
    if (!hasVideo) return;
    const h = setInterval(() => { try { if (video.playing && Math.abs(audio.currentTime - video.currentTime) > 0.35) audio.seekTo(video.currentTime); } catch { /* released */ } }, 500);
    return () => clearInterval(h);
  }, [hasVideo]); // eslint-disable-line react-hooks/exhaustive-deps
  const [mux, setMux] = useState<{ id: string | null; busy: boolean; error: string; url: string | null; variant: number }>({ id: null, busy: false, error: "", url: null, variant: 0 });
  const stop = useRef(false);
  useEffect(() => () => { stop.current = true; }, []);
  async function withSound() {
    const variant = pick + 1;
    if (mux.url && mux.variant === variant) { void save(api, { url: mux.url, name: "eclipse-video-with-sound.mp4" }); return; }
    stop.current = false;
    setMux({ id: null, busy: true, error: "", url: null, variant });
    try {
      const r = await api.post<{ job: { id: string } }>("/api/sandbox/jobs", { kind: "media.mux", input: { audioJobId: item.id, variant } });
      setMux((m) => ({ ...m, id: r.job.id }));
      for (let misses = 0; !stop.current;) {
        await new Promise((res) => setTimeout(res, 2000));
        try {
          const d = await api.get<{ job: { status: string; output?: { url?: string }; error?: { message?: string } } }>(`/api/sandbox/jobs/${r.job.id}`);
          misses = 0;
          if (["succeeded", "failed", "canceled", "expired"].includes(d.job.status)) {
            const url = d.job.status === "succeeded" && typeof d.job.output?.url === "string" ? d.job.output.url : null;
            if (url) { setMux({ id: null, busy: false, error: "", url, variant }); void save(api, { url, name: "eclipse-video-with-sound.mp4" }); }
            else setMux((m) => ({ ...m, id: null, busy: false, error: d.job.error?.message ?? "The video with sound could not be made. Nothing was charged." }));
            return;
          }
        } catch { if (++misses > 10) break; }
      }
      if (stop.current) return;
      setMux((m) => ({ ...m, id: null, busy: false, error: "The video with sound could not be made. Nothing was charged." }));
    } catch (e) { setMux((m) => ({ ...m, busy: false, error: errText(e, "It could not be started. Please try again.") })); }
  }
  async function cancel() {
    stop.current = true;
    if (mux.id) { try { await api.post(`/api/sandbox/jobs/${mux.id}/cancel`, {}); } catch { /* already ended */ } }
    setMux((m) => ({ ...m, id: null, busy: false }));
  }
  if (!chosen?.url) return null;
  return (
    <View style={{ gap: 12 }}>
      {hasVideo ? <VideoView player={video} style={{ width: "100%", aspectRatio: 16 / 9, borderRadius: 14, backgroundColor: "#000" }} nativeControls contentFit="contain" /> : null}
      {!hasVideo ? <AudioRow key={`${item.id}-${pick}`} item={{ ...item, url: chosen.url, durationMs: chosen.durationMs }} /> : null}
      {list.length > 1 ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{list.map((_, i) => <Pill key={i} label={`Variant ${i + 1}`} on={i === pick} onPress={() => setPick(i)} />)}</View> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Pressable onPress={() => void save(api, { url: chosen.url!, name: chosen.fileName || `eclipse-sound-${item.id}.mp3` })} style={{ minHeight: 44, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, borderWidth: 1, borderColor: t.line2 }}><Download size={14} color={t.fg} /><Text style={{ color: t.fg2, fontSize: 15, fontWeight: "500" }}>Download sound</Text></Pressable>
        {hasVideo && item.canMux ? (
          <Pressable disabled={mux.busy} onPress={() => void withSound()} style={{ minHeight: 44, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, borderWidth: 1, borderColor: t.line2 }}>
            {mux.busy ? <ActivityIndicator size="small" color={t.fg} /> : <Film size={14} color={t.fg} />}<Text style={{ color: t.fg2, fontSize: 15, fontWeight: "500" }}>{mux.busy ? "Making the video" : "Download video with sound"}</Text>
          </Pressable>
        ) : null}
        {mux.busy && mux.id ? <Pressable accessibilityLabel="Cancel" onPress={() => void cancel()} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><X size={14} color={t.fg} /></Pressable> : null}
      </View>
      {mux.error ? <Text style={{ color: t.danger, fontSize: 15 }}>{mux.error}</Text> : null}
    </View>
  );
}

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
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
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
    timer.current = setInterval(async () => { try { setItem(await api.get<TakeItem>(`/api/audio/${item.id}`)); } catch { /* looked at again in 3 s */ } }, 3000);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [item]); // eslint-disable-line react-hooks/exhaustive-deps
  async function go() {
    if (!model || !video) return;
    if (!model.ready) { setError("Sound for video is not available yet."); return; }
    setBusy(true); setError("");
    try { setItem(await api.post<TakeItem>("/api/audio/generate", { ...body, projectId: video.projectId })); } catch (e) { setError(errText(e, "The sound could not be started. Please try again.")); } finally { setBusy(false); }
  }
  const max = model?.options.maxVariants ?? 4;
  const list = item?.variants?.length ? item.variants : item?.url ? [{ url: item.url, durationMs: item.durationMs, fileName: "" }] : [];
  return (
    <Sheet tool open={!!video} onClose={onClose} title="Add sound" tall>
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
          <SoundTake item={item} list={list} pick={pick} setPick={setPick} />
          <Text style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>Every variant is saved under Audio Studio. Play the video to hear it with the new sound.</Text>
        </View>
      )}
    </Sheet>
  );
}
