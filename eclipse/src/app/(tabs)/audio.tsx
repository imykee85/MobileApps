import * as SecureStore from "expo-secure-store";
import { GlassTabs } from "@/components/GlassTabs";
import { useDraftText } from "@/lib/draft";
import { pickDeviceDocs } from "@/lib/device-pick";
import { AgentBall } from "@/components/NavIcons";
import { useFloatingAtlas } from "@/lib/atlas/float";
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from "expo-audio";
import { Square , ChevronDown, Mic, Plus, Repeat, Search, Tag, Users } from "lucide-react-native";
import { VoiceCreator, type CreatorModel } from "@/components/VoiceCreator";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { AudioRow } from "@/components/AudioRow";
import { AudioStage } from "@/components/AudioStage";
import { VoiceOrb, VoiceSheet, factsOf, type VoiceOpt } from "@/components/VoiceSheet";
import { MenuPick } from "@/components/MenuPick";
import { AtlasPanel } from "@/components/AtlasPanel";
import { useAtlasHost, type ControlPatch } from "@/lib/atlas/store";
import { toolLines } from "@/lib/atlas/tools";
import { Page } from "@/components/Shell";
import { Row, Sheet } from "@/components/kit";
import { errText, useApi } from "@/lib/api";
import { useSession } from "@/lib/session";
import type { AudioItem } from "@/lib/types";
import { useTheme } from "@/theme";
import { SceneConsole } from "@/components/SceneConsole";
import { SceneTake, hasSceneTake } from "@/components/SceneTake";
import { PlusMenu } from "@/components/PlusMenu";
import type { Source } from "@/lib/device-pick";

// Audio Studio, copied from the web page at its phone layout: an orb on a ring, the voice strip, takes, then the mode switch and the console.
type Model = { id: string; label: string; providerLabel: string; kind: string; maxChars: number; ready: boolean; supports: { speed?: boolean; emotionTags?: boolean }; tags?: string[]; options?: { diarize?: boolean; maxInputBytes?: number; maxVariants?: number; negativePrompt?: boolean; durationRequired?: boolean; formats?: string[]; loop?: boolean; instrumental?: boolean; minSeconds?: number; maxSeconds?: number }; drama?: { wordTags: string[]; multiSpeaker: boolean; maxSpeakers: number } | null; scene?: string[] | null } & CreatorModel;
type Voice = VoiceOpt;
type Mode = "speak" | "transcribe" | "effects" | "music" | "scene";
const ALL_MODES: { id: Mode; label: string; kind: string }[] = [{ id: "speak", label: "Speak", kind: "tts" }, { id: "transcribe", label: "Transcribe", kind: "stt" }, { id: "effects", label: "Effects", kind: "sfx" }, { id: "music", label: "Music", kind: "music" }, { id: "scene", label: "Scenes", kind: "scene" }];
const HEAD: Record<Mode, { title?: string; sub: string }> = {
  speak: { sub: "" },
  transcribe: { title: "Transcribe", sub: "Turn a recording into text with times and speakers" },
  effects: { title: "Sound effects", sub: "Describe a sound and get it" },
  music: { title: "Music", sub: "Describe a track and get it" },
  scene: { title: "Scenes", sub: "Voices, effects and music from one script" },
};
const PLACEHOLDER: Record<Mode, string> = { speak: "Write the script...", transcribe: "", effects: "Rain on a tin roof with distant thunder", music: "Warm, slow piano with soft strings, for a quiet morning", scene: "" };
const GO: Record<Mode, string> = { speak: "Generate", transcribe: "Transcribe", effects: "Make sound", music: "Make music", scene: "Make scene" };
// The same length lists as the website's Effects and Music consoles; a model's own minimum and maximum trim them.
const SFX_LENGTHS = [1, 2, 3, 5, 8, 10, 15, 20, 30];
const SFX_LONG_LENGTHS = [1, 2, 3, 5, 8, 10, 15, 20, 30, 60, 120, 300, 600];
const MUSIC_LENGTHS = [15, 30, 60, 90, 120, 180, 240, 300, 420, 600];
const lengthLabel = (n: number) => (n < 60 ? `${n} s` : n % 60 === 0 ? `${n / 60} min` : `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`);


export default function AudioStudio() {
  const t = useTheme();
  const api = useApi();
  const { current } = useSession();
  const [mode, setMode] = useState<Mode>("speak");
  const [models, setModels] = useState<Model[]>([]);
  const [mid, setMid] = useState<Record<string, string>>({});
  const [voices, setVoices] = useState<Voice[]>([]);
  const [voice, setVoiceState] = useState<Voice | null>(null);
  const [extra, setExtra] = useState<{ id: string; name: string }[]>([]); // the voices of speakers 1, 2... (speaker 0 is the chosen voice)
  const [takes, setTakes] = useState<AudioItem[] | null>(null);
  const [text, setText] = useDraftText("audio");
  const [speed, setSpeed] = useState(1);
  const [sfxSec, setSfxSec] = useState<number | null>(null); // null = Auto
  const [variants, setVariants] = useState(1);
  const [leaveOut, setLeaveOut] = useState("");
  const [format, setFormat] = useState("wav");
  const [loop, setLoop] = useState(false);
  const [musicSec, setMusicSec] = useState(60);
  const [instrumental, setInstrumental] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState<"" | "model" | "voice" | "new" | "tags" | "words" | "speakers">("");
  const [costs, setCosts] = useState<{ clone: number | null; design: number | null }>({ clone: null, design: null });
  const [consentText, setConsentText] = useState("I own this voice or have written permission to clone it.");
  const [file, setFile] = useState<{ uri: string; name: string; size: number; type: string } | null>(null);
  const [diarize, setDiarize] = useState(false);
  const [nowPlaying, setNowPlaying] = useState<{ id: string; playing: boolean; progress: number } | null>(null);
  const [recording, setRecording] = useState(false);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const pending = useRef(false);
  const [atlasOpen, setAtlasOpen] = useState(false);
  const [playReq, setPlayReq] = useState<{ id: string; n: number } | null>(null);
  const [newKind, setNewKind] = useState<"clone" | "design">("clone");
  const [agentOn, setAgentOn] = useState(false);
  useFloatingAtlas(agentOn && !atlasOpen, () => setAtlasOpen(true));
  const makeRef = useRef<() => void>(() => {});
  const sceneModel = models.find((m) => m.kind === "scene") ?? null;
  const MODES = ALL_MODES.filter((m) => m.id !== "scene" || !!sceneModel); // Scenes is listed while it is switched on
  const kind = ALL_MODES.find((m) => m.id === mode)!.kind;

  useEffect(() => { api.get<{ models: Model[]; voiceCosts?: { clone: number | null; design: number | null }; consentText?: string }>("/api/audio/models").then((r) => { setModels(r.models ?? []); if (r.voiceCosts) setCosts(r.voiceCosts); if (typeof r.consentText === "string") setConsentText(r.consentText); }).catch((e) => setError(errText(e))); }, [api]);
  const list = models.filter((m) => m.kind === kind);
  const model = list.find((m) => m.id === mid[mode]) ?? list.find((m) => m.id === "s2.1-pro" && m.ready) ?? list[0] ?? null; // the website starts with the same voice model
  // Lengths and options follow the chosen model, like the website's Effects and Music consoles.
  const lengthsOf = (music: boolean) => (music ? MUSIC_LENGTHS : (model?.options?.maxSeconds ?? 30) > 30 ? SFX_LONG_LENGTHS : SFX_LENGTHS).filter((n) => n >= (model?.options?.minSeconds ?? 0) && n <= (model?.options?.maxSeconds ?? 9999));
  const sfxLengths = lengthsOf(false), musicLengths = lengthsOf(true);
  useEffect(() => {
    if (!model || (mode !== "effects" && mode !== "music")) return;
    if (mode === "effects") {
      if (model.options?.durationRequired && sfxSec == null) setSfxSec(5);
      else if (sfxSec != null && sfxLengths.length && !sfxLengths.includes(sfxSec)) setSfxSec(sfxLengths.includes(60) ? 60 : sfxLengths[sfxLengths.length - 1]);
      if (!model.options?.loop && loop) setLoop(false);
    } else {
      if (musicLengths.length && !musicLengths.includes(musicSec)) setMusicSec(musicLengths.includes(60) ? 60 : musicLengths[musicLengths.length - 1]);
      if (!model.options?.instrumental && instrumental) setInstrumental(false);
    }
    if (variants > (model.options?.maxVariants ?? 1)) setVariants(1);
    if (model.options?.formats && !model.options.formats.includes(format)) setFormat(model.options.formats[0]);
  }, [model?.id, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const loadTakes = useCallback(() => api.get<{ items: AudioItem[] }>("/api/audio?scope=studio").then((r) => { setTakes(r.items ?? []); pending.current = (r.items ?? []).some((x) => x.status === "pending"); }).catch(() => setTakes((c) => c ?? [])), [api]); // one missed look must not empty the list
  useEffect(() => { loadTakes(); const iv = setInterval(() => { if (pending.current) loadTakes(); }, 4000); return () => clearInterval(iv); }, [loadTakes]);
  // The chosen voice belongs to the voice maker (a voice id means nothing to another one): it is kept for each, comes back with it, and stays when only the model changes.
  const provider = mode === "speak" ? model?.provider ?? null : null;
  const voiceKey = (p: string) => `eclipse-voice-${p.replace(/[^\w.-]/g, "_")}`;
  function setVoice(v: Voice | null, p = provider) {
    setVoiceState(v);
    if (p) (v ? SecureStore.setItemAsync(voiceKey(p), JSON.stringify(v)) : SecureStore.deleteItemAsync(voiceKey(p))).catch(() => {});
  }
  useEffect(() => {
    if (!provider) return;
    let live = true;
    setVoiceState(null); setExtra([]);
    SecureStore.getItemAsync(voiceKey(provider)).then((raw) => { const v = raw ? JSON.parse(raw) as Voice : null; if (live && v && typeof v.voiceId === "string" && typeof v.name === "string") setVoiceState((c) => c ?? v); }).catch(() => {});
    return () => { live = false; };
  }, [provider]);
  useEffect(() => {
    setVoices([]);
    if (mode !== "speak" || !model) return;
    let live = true; // a slow answer about the model that was chosen before is dropped
    api.get<{ voices: Voice[] }>(`/api/audio/voices?model=${encodeURIComponent(model.id)}`).then((r) => { if (live) setVoices(r.voices ?? []); }).catch((e) => { if (live) setError(errText(e, "The voices could not be loaded.")); });
    return () => { live = false; };
  }, [mode, model?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // Leaving Transcribe stops a recording that is still running, so the microphone never stays on unseen.
  useEffect(() => { if (mode !== "transcribe" && recording) void toggleRecord(); }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const TYPES: Record<string, string> = { mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg", opus: "audio/opus", flac: "audio/flac", webm: "audio/webm", mp4: "video/mp4", mov: "video/quicktime" };
  const typeOf = (f: { name: string; type: string }) => (f.type && f.type !== "application/octet-stream" ? f.type.split(";")[0].toLowerCase() : TYPES[f.name.split(".").pop()?.toLowerCase() ?? ""] ?? "");
  const sizeOf = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1000))} KB`);
  async function pickRecording(src?: Source) {
    setError("");
    const r = await pickDeviceDocs({ type: ["audio/*", "video/*"], copyToCacheDirectory: true }, src);
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    const f = { uri: a.uri, name: a.name, size: a.size ?? 0, type: a.mimeType ?? "" };
    if (!typeOf(f)) { setFile(null); setError("That file type is not supported. Use MP3, WAV, M4A, OGG, FLAC, WebM, MP4 or MOV."); return; }
    setFile(f);
  }
  async function toggleRecord() {
    setError("");
    try {
      if (recording) {
        await recorder.stop(); setRecording(false);
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {}); // left in recording mode, the phone mutes haptics and plays sound through the earpiece
        if (recorder.uri) setFile({ uri: recorder.uri, name: "recording.m4a", size: 0, type: "audio/mp4" });
        return;
      }
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) { setError("The microphone could not be used. Allow it in Settings, or add a file instead."); return; }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync(); recorder.record(); setRecording(true);
    } catch { setRecording(false); setError("The microphone could not be used. Allow it in Settings, or add a file instead."); }
  }
  // A recording goes straight to storage with a one-time signed link (the web does the same), then the job is started with its key.
  async function transcribe() {
    if (!model) return;
    if (!model.ready) { setError(`${model.providerLabel} is not available yet.`); return; }
    if (!file) { setError("Add a recording first."); return; }
    const type = typeOf(file);
    const blob = await fetch(file.uri).then((r) => r.blob()).catch(() => null);
    if (!blob) { setFile(null); setError("That recording could not be read. Add it again."); return; }
    if (model.options?.maxInputBytes && blob.size > model.options.maxInputBytes) { setError(`${model.label} takes recordings up to ${Math.round(model.options.maxInputBytes / 1048576)} MB (this one is ${sizeOf(blob.size)}).`); return; }
    setBusy(true); setError("");
    try {
      const slot = await api.post<{ key: string; url: string }>("/api/audio/input", { contentType: type, size: blob.size });
      const put = await fetch(slot.url, { method: "PUT", headers: { "Content-Type": type }, body: blob });
      if (!put.ok) throw new Error("The recording could not be uploaded. Please try again.");
      await api.post("/api/audio/generate", { kind: "stt", model: model.id, inputKey: slot.key, inputName: file.name, diarize, projectId: current?.id });
      setFile(null); pending.current = true; loadTakes();
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }
  // Fish Drama 3, like the website: [ ] Direction, Word tag (wraps the selected words) and Speakers (several voices in one scene).
  const [sel, setSel] = useState({ start: 0, end: 0 });
  const [forceSel, setForceSel] = useState<{ start: number; end: number } | null>(null);
  useEffect(() => { if (!model?.drama) setExtra([]); }, [model?.drama]);
  function wrap(open: string, close: string) {
    const a = Math.min(sel.start, text.length), b = Math.min(Math.max(sel.end, a), text.length), picked = text.slice(a, b);
    setText(text.slice(0, a) + open + picked + close + text.slice(b));
    const at = picked ? { start: a + open.length, end: a + open.length + picked.length } : { start: a + open.length, end: a + open.length };
    setSheet(""); setSel(at); setForceSel(at); setTimeout(() => setForceSel(null), 150);
  }
  function addTag(tag: string) { setText((x) => (x && !/\s$/.test(x) ? `${x} ${tag} ` : `${x}${tag} `)); setSheet(""); }

  async function make() {
    if (mode === "scene") return; // Scenes has its own button
    if (mode === "transcribe") { await transcribe(); return; }
    if (!model || !text.trim()) return;
    setBusy(true); setError("");
    try {
      await api.post("/api/audio/generate", mode === "speak"
        ? { kind: "tts", text: text.trim(), model: model.id, voiceId: voice?.voiceId, voiceName: voice?.name, speakerVoiceIds: model.drama && extra.length ? extra.map((e) => e.id) : undefined, speed: model.supports.speed ? speed : undefined, projectId: current?.id }
        : { kind, text: text.trim(), model: model.id, durationSec: mode === "effects" ? (sfxSec ?? undefined) : musicSec, ...(mode === "music" ? { instrumental } : { loop }),
            ...(model.options?.maxVariants ? { variants, format, ...(leaveOut.trim() ? { negativePrompt: leaveOut.trim() } : {}) } : {}), projectId: current?.id });
      setText(""); pending.current = true; loadTakes();
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }

  makeRef.current = () => { void make(); };
  useAtlasHost({
    page: "voice",
    context: () => ({
      prompt: text, model: model?.label ?? "", ingredients: 0,
      settings: [`Mode: ${MODES.find((x) => x.id === mode)?.label}`, mode === "speak" ? `Voice: ${voice?.name ?? "none chosen"}` : "", mode === "speak" && model?.supports.speed ? `Speed: ${speed}x` : "", `Agent: Atlas (${agentOn ? "on" : "off"})`].filter(Boolean),
      screen: [busy ? "A take is being made." : "Nothing is being made.", `The ${MODES.find((x) => x.id === mode)?.label} tab is open.${mode === "scene" ? " Every spoken line must be written out." : ""}`],
      tools: toolLines([
        { id: "set_mode", label: "Switch mode", params: `mode: ${MODES.map((x) => x.label.toLowerCase()).join(", ")}`, does: "Switches Audio Studio to Speak (script to voice), Transcribe (recording to text), Effects (sound effects) or Music.", ready: true },
        { id: "pick_voice", label: "Pick a voice", params: `voice: a voice name from the strip (${voices.slice(0, 8).map((v) => v.name).join(", ") || "none loaded"})`, does: "Chooses the voice for Speak. Free; the person still presses Generate.", ready: mode === "speak" && voices.length > 0, reason: mode === "speak" ? "no voices are loaded yet" : "this is only in Speak mode" },
        { id: "search_voices", label: "Search voices", does: "Opens the full voice list with search, to find the right voice.", ready: mode === "speak", reason: "this is only in Speak mode" },
        { id: "new_voice", label: "Make a new voice", params: "kind: clone (from a recording of the person's own voice) or design (from a description)", does: "Opens the New voice window on the chosen tab. The person adds the recording or description and presses its buttons (cloning asks for consent).", ready: mode === "speak" && models.length > 0, reason: mode === "speak" ? "voices are not available yet" : "this is only in Speak mode" },
        { id: "set_speed", label: "Set speed", params: "speed: 0.7 to 1.2 (1 is normal)", does: "Sets the speaking speed for the chosen model.", ready: mode === "speak" && !!model?.supports.speed, reason: mode === "speak" ? "this model has no speed control" : "this is only in Speak mode" },
        { id: "add_tag", label: "Add a delivery tag", params: `tag: one the model reads (${(model?.tags ?? []).slice(0, 8).join(" ") || "none"})`, does: "Adds a delivery tag (for example [whispers]) at the end of the script.", ready: mode === "speak" && !!model?.tags?.length, reason: mode === "speak" ? "this model reads no tags" : "this is only in Speak mode" },
        { id: "play_take", label: "Play a take", params: "id: a take id from the latest takes", does: "Plays one of the latest takes so it can be checked.", ready: (takes ?? []).some((x) => x.status === "completed" && !!x.url), reason: "there are no finished takes" },
      ]),
      pictures: [],
    }),
    setPrompt: setText,
    generate: async (o) => { if (o.prompt) setText(o.prompt); if (mode === "scene") return "The script is in the box. Press the button when it looks right."; await new Promise((r) => setTimeout(r, 200)); makeRef.current(); return ""; },
    dom: () => [
      ...MODES.map((x) => ({ name: x.label, kind: "press" as const, state: mode === x.id, run: () => setMode(x.id) })),
      { name: "Model", kind: "select", value: model?.label ?? "", options: list.map((x) => x.label), run: (v) => { const hit = list.find((x) => x.label === v); if (hit) setMid((c) => ({ ...c, [mode]: hit.id })); } },
      ...(mode === "speak" && model?.supports.speed ? [{ name: "Speed", kind: "select" as const, value: `${speed}x`, options: ["0.7x", "0.8x", "0.9x", "1x", "1.1x", "1.2x"], run: (v?: string) => setSpeed(parseFloat(v ?? "1") || 1) }] : []),
      ...(mode === "effects" ? [{ name: "Loop", kind: "press" as const, state: loop, run: () => setLoop((x) => !x) }] : []),
      ...(mode === "music" ? [{ name: "Instrumental", kind: "press" as const, state: instrumental, run: () => setInstrumental((x) => !x) }] : []),
      { name: PLACEHOLDER[mode] ? "Script" : "Script", kind: "field", value: text, run: (v) => setText(v ?? "") },
    ],
    runTool: (id, p) => {
      if (id === "set_speed") { if (!model?.supports.speed) return "This model has no speed setting."; const n = Number(p.speed ?? p.value); if (!Number.isFinite(n)) return "Give a speed between 0.7 and 1.2."; setSpeed(Math.min(1.2, Math.max(0.7, Math.round(n * 10) / 10))); return ""; }
      if (id === "set_mode") { const w = String(p.mode ?? "").toLowerCase(); const hit = MODES.find((x) => x.id === w || x.label.toLowerCase() === w); if (!hit) return `Choose ${MODES.map((x) => x.label).join(", ")}.`; setMode(hit.id); return ""; }
      if (id === "pick_voice") { const want = String(p.voice ?? p.name ?? "").trim().toLowerCase(); const v = voices.find((x) => x.name.toLowerCase() === want || String(x.voiceId ?? "").toLowerCase() === want) ?? voices.find((x) => x.name.toLowerCase().includes(want)); if (!v) return `I couldn't find a voice called "${String(p.voice ?? p.name ?? "")}".`; setVoice(v); return ""; }
      if (id === "search_voices") { setAtlasOpen(false); setSheet("voice"); return ""; }
      if (id === "new_voice") { setNewKind(String(p.kind) === "design" ? "design" : "clone"); setAtlasOpen(false); setSheet("new"); return ""; }
      if (id === "add_tag") { const g = String(p.tag ?? "").trim(); if (!g) return "Say which tag."; if (!(model?.tags ?? []).includes(g)) return `${model?.label ?? "This model"} doesn't read that tag.`; addTag(g); return ""; }
      if (id === "play_take") { const hit = (takes ?? []).find((x) => x.id === String(p.id ?? "") && x.status === "completed" && x.url); if (!hit) return "I couldn't find that take."; setPlayReq({ id: hit.id, n: (playReq?.n ?? 0) + 1 }); return ""; }
      return "That tool isn't on this screen.";
    },
    controls: {
      options: () => [`Models for this tab (id = name): ${list.map((x) => `${x.id} = ${x.label}`).join("; ")}. Now: ${model?.label ?? "none"}`],
      apply: (p: ControlPatch) => {
        const set: string[] = [], refused: string[] = [];
        if (p.model) { const hit = list.find((x) => x.id === p.model!.trim().toLowerCase() || x.label.toLowerCase() === p.model!.trim().toLowerCase()); if (hit) { setMid((c) => ({ ...c, [mode]: hit.id })); set.push(`Model ${hit.label}`); } else refused.push(`The model "${p.model}" isn't on this tab.`); }
        if (p.prompt) { setText(p.prompt); set.push("Script"); }
        return { set, refused };
      },
    },
  });

  const chip = (label: string, opts: { icon?: ReactNode; chevron?: boolean; grow?: boolean; onPress?: () => void; lead?: ReactNode } = {}) => (
    <Pressable key={label} onPress={opts.onPress} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, height: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, ...(opts.grow ? { flexGrow: 1 } : null) }}>
      {opts.icon}
      <Text numberOfLines={1} style={{ color: t.fg, fontSize: 14, fontWeight: "500", flexShrink: 1 }}>{label}</Text>
      {opts.chevron ? <ChevronDown size={12} color={t.fg} /> : null}
    </Pressable>
  );
  const sw = <Pressable onPress={() => { const on = !agentOn; setAgentOn(on); if (on) setAtlasOpen(true); }} style={{ width: 34, height: 20, borderRadius: 10, backgroundColor: agentOn ? t.accent : t.line2, padding: 2, alignItems: agentOn ? "flex-end" : "flex-start" }}><View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: "#fff" }} /></Pressable>;
  const atlas = [chip("Atlas", { icon: <AgentBall size={16} color={t.fg} />, onPress: () => { setAgentOn(true); setAtlasOpen(true); } }), <View key="atlas-sw">{sw}</View>];
  const modelChip = <MenuPick key="model-menu" options={list.map((x) => ({ id: x.id, label: x.label }))} value={model?.id ?? ""} onChange={(id) => setMid((c) => ({ ...c, [mode]: id }))}>{chip(model?.label ?? "Model", { chevron: true })}</MenuPick>;

  const row = (children: ReactNode) => <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>{children}</View>;
  const go = mode !== "speak";
  const goBtn = (
    <Pressable onPress={make} disabled={busy} style={{ height: 42, borderRadius: 999, backgroundColor: go || text.trim() ? t.accent : t.line2, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6, marginTop: 0 }}>
      {busy ? <ActivityIndicator color={t.onAccent} /> : <Text style={{ color: go || text.trim() ? t.onAccent : t.muted, fontSize: 16, fontWeight: "600" }}>{GO[mode]} ↑</Text>}
    </Pressable>
  );

  const footer = (
    <View style={{ backgroundColor: t.bg, paddingBottom: 21 }}>
      <View style={{ alignItems: "center", paddingBottom: 8 }}>
        <GlassTabs value={mode} onChange={(m) => { setMode(m); setError(""); }} height={36} padX={18} items={MODES.map((m) => ({ id: m.id, label: m.label }))} style={{ alignSelf: "center" }} />
      </View>
      <View style={{ marginHorizontal: 9 }}>
        {error ? <Text style={{ color: t.danger, fontSize: 14, marginBottom: 6 }}>{error}</Text> : null}
        <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 28, backgroundColor: t.box, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 10, gap: 10 }}>
          {mode === "scene" ? (sceneModel ? <SceneConsole model={sceneModel} text={text} setText={setText} projectId={current?.id} atlas={atlas} setError={setError} onStarted={() => { pending.current = true; loadTakes(); }} /> : null) : <>
          {mode === "transcribe" ? (
            <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
              <PlusMenu onSelect={(src) => void pickRecording(src)}><Pressable disabled={recording || busy} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8, height: 46, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderStyle: "dashed", borderColor: t.line2 }}><Plus size={14} color={t.fg} /><Text numberOfLines={1} style={{ color: t.fg, fontSize: 15, flexShrink: 1 }}>{file ? (file.size ? `${file.name} · ${sizeOf(file.size)}` : file.name) : "Add a recording"}</Text></Pressable></PlusMenu>
              <Pressable onPress={toggleRecord} disabled={busy} style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 46, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: recording ? t.accent : t.line2, backgroundColor: recording ? t.active : "transparent" }}>{recording ? <Square size={13} color={t.accent} /> : <Mic size={14} color={t.fg} />}<Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>{recording ? "Stop" : "Record"}</Text></Pressable>
            </View>
          ) : (
            <TextInput value={text} onChangeText={setText} onSelectionChange={(e) => setSel(e.nativeEvent.selection)} selection={forceSel ?? undefined} multiline placeholder={PLACEHOLDER[mode]} placeholderTextColor={t.placeholder} style={{ color: t.fg, fontSize: 16, lineHeight: 24, minHeight: 48, paddingTop: 4 }} />
          )}
          {mode === "speak" ? row(<>
            {modelChip}
            <View pointerEvents={model?.supports.speed ? "auto" : "none"} style={{ flexDirection: "row", alignItems: "center", height: 36, borderRadius: 18, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, opacity: model?.supports.speed ? 1 : 0.45 }}>
              <Pressable hitSlop={6} onPress={() => setSpeed((s) => Math.max(0.7, Math.round((s - 0.1) * 10) / 10))} style={{ width: 30, alignItems: "center" }}><Text style={{ color: t.fg, fontSize: 16 }}>−</Text></Pressable>
              <Text style={{ color: t.fg, fontSize: 14, fontWeight: "500", minWidth: 30, textAlign: "center" }}>{speed.toFixed(1)}x</Text>
              <Pressable hitSlop={6} onPress={() => setSpeed((s) => Math.min(1.2, Math.round((s + 0.1) * 10) / 10))} style={{ width: 30, alignItems: "center" }}><Text style={{ color: t.fg, fontSize: 16 }}>+</Text></Pressable>
            </View>
            {model?.drama ? chip("[ ] Direction", { onPress: () => wrap("[", "]") }) : null}
            {model?.drama ? chip("Word tag", { icon: <Tag size={14} color={t.fg} />, onPress: () => setSheet("words") }) : null}
            {model?.drama?.multiSpeaker ? chip(`Speakers${extra.length ? ` · ${extra.length + 1}` : ""}`, { icon: <Users size={14} color={t.fg} />, onPress: () => setSheet("speakers") }) : null}
            {chip("Delivery", { icon: <Tag size={14} color={model?.tags?.length ? t.fg : t.muted} />, onPress: () => { if (model?.tags?.length) setSheet("tags"); } })}
            {atlas}
          </>) : mode === "transcribe" ? row(<>
            {modelChip}
            {chip("Speakers", { icon: <Users size={14} color={diarize ? t.accent : model?.options?.diarize ? t.fg : t.muted} />, onPress: () => { if (model?.options?.diarize) setDiarize((d) => !d); } })}
            {atlas}
          </>) : mode === "effects" ? row(<>
            {model?.options?.negativePrompt ? <TextInput value={leaveOut} onChangeText={setLeaveOut} maxLength={1000} placeholder="Leave out (experimental): music, voices" placeholderTextColor={t.placeholder} style={{ flexBasis: "100%", minHeight: 44, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, color: t.fg, fontSize: 16 }} /> : null}
            {modelChip}
            <MenuPick options={[...(model?.options?.durationRequired ? [] : [{ id: "auto", label: "Auto" }]), ...sfxLengths.map((n) => ({ id: String(n), label: lengthLabel(n) }))]} value={sfxSec == null ? "auto" : String(sfxSec)} onChange={(v) => setSfxSec(v === "auto" ? null : Number(v))}>{chip(sfxSec == null ? "Auto" : lengthLabel(sfxSec), { chevron: true })}</MenuPick>
            {model?.options?.maxVariants ? <MenuPick options={Array.from({ length: model.options.maxVariants }, (_, i) => ({ id: String(i + 1), label: `${i + 1} ${i === 0 ? "variant" : "variants"}` }))} value={String(variants)} onChange={(v) => setVariants(Number(v))}>{chip(`${variants} ${variants === 1 ? "variant" : "variants"}`, { chevron: true })}</MenuPick> : null}
            {model?.options?.formats && model.options.formats.length > 1 ? <MenuPick options={model.options.formats.map((f) => ({ id: f, label: f.toUpperCase() }))} value={format} onChange={setFormat}>{chip(format.toUpperCase(), { chevron: true })}</MenuPick> : null}
            {chip("Loop", { icon: <Repeat size={14} color={loop ? t.accent : model?.options?.loop ? t.fg : t.muted} />, onPress: () => { if (model?.options?.loop) setLoop((l) => !l); } })}
            {atlas}
          </>) : row(<>
            {modelChip}
            <MenuPick options={musicLengths.map((n) => ({ id: String(n), label: lengthLabel(n) }))} value={String(musicSec)} onChange={(v) => setMusicSec(Number(v))}>{chip(lengthLabel(musicSec), { chevron: true })}</MenuPick>
            {chip("Instrumental", { icon: <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: instrumental ? t.accent : t.line2 }} />, onPress: () => { if (model?.options?.instrumental) setInstrumental((v) => !v); } })}
            {atlas}
          </>)}
          {goBtn}
          </>}
        </View>
      </View>
    </View>
  );

  const head = HEAD[mode];
  const noVoice = !voice && model?.ready && !(model as { voiceOptional?: boolean }).voiceOptional;
  const title = head.title ?? (voice?.name ?? (noVoice ? "Choose a voice" : model?.label ?? "Audio"));
  const sub = head.title ? head.sub : voice ? factsOf(voice) : model && !model.ready ? "Not available yet" : (noVoice ? "Pick one below, then write the script." : (model ? "Describe the voice and the scene in the script, or pick a voice below." : ""));
  const orbSize = 245;
  return (
    <Page onRefresh={loadTakes} title="Audio Studio" footer={footer}>
      <AtlasPanel open={atlasOpen} onClose={() => setAtlasOpen(false)} />
      <View style={{ alignItems: "center", marginTop: 0 }}>
        <AudioStage seed={nowPlaying?.playing ? (takes?.find((x) => x.id === nowPlaying.id) as { voiceId?: string } | undefined)?.voiceId ?? "eclipse" : mode === "speak" ? (voice?.voiceId ?? "eclipse") : mode} mode={nowPlaying?.playing ? "playing" : (takes ?? []).some((x) => x.status === "pending") ? "making" : "idle"} progress={nowPlaying?.progress ?? 0} size={orbSize} />
        <Text style={{ color: t.fg, fontSize: 22, fontWeight: "700", marginTop: 14 }}>{title}</Text>
        {sub ? <Text style={{ color: t.muted, fontSize: 15, marginTop: 6, textAlign: "center" }}>{sub}</Text> : null}
      </View>
      {mode === "speak" ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 4, paddingVertical: 2, alignItems: "flex-start" }} style={{ flexGrow: 0, marginTop: 18, alignSelf: "stretch" }}>
          <Pressable accessibilityLabel="Search all voices" disabled={!model} onPress={() => setSheet("voice")} style={{ width: 74, alignItems: "center", gap: 3, paddingVertical: 4, opacity: model ? 1 : 0.4 }}><View style={{ width: 54, height: 54, borderRadius: 27, borderWidth: 1, borderStyle: "dashed", borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><Search size={20} color={t.fg} /></View><Text style={{ color: t.muted, fontSize: 12, fontWeight: "500" }}>All</Text></Pressable>
          <Pressable accessibilityLabel="Create a voice" disabled={!model} onPress={() => setSheet("new")} style={{ width: 74, alignItems: "center", gap: 3, paddingVertical: 4, opacity: model ? 1 : 0.4 }}><View style={{ width: 54, height: 54, borderRadius: 27, borderWidth: 1, borderStyle: "dashed", borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><Plus size={20} color={t.fg} /></View><Text style={{ color: t.muted, fontSize: 12, fontWeight: "500" }}>New</Text></Pressable>
          {(voice && !voices.slice(0, 14).some((v) => v.voiceId === voice.voiceId) ? [voice, ...voices.slice(0, 13)] : voices.slice(0, 14)).map((v) => (
            <Pressable key={v.voiceId} onPress={() => setVoice(v)} style={{ width: 74, alignItems: "center", gap: 3, paddingVertical: 4 }}>
              <VoiceOrb id={v.voiceId} size={54} ring={voice?.voiceId === v.voiceId} />
              <Text style={{ color: voice?.voiceId === v.voiceId ? t.fg : t.muted, fontSize: 12, fontWeight: "500" }} numberOfLines={1}>{v.name}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      {takes === null ? <ActivityIndicator color={t.accent} style={{ marginTop: 30 }} /> : !takes.length ? <Text style={{ color: t.muted, fontSize: 14, textAlign: "center", marginTop: 40 }}>Your takes appear here.</Text> : <View style={{ marginTop: 16 }}>{takes.map((a) => <View key={a.id}><AudioRow item={a} onPlay={setNowPlaying} playReq={playReq} />{hasSceneTake(a) ? <SceneTake item={a} /> : null}</View>)}</View>}
      <Sheet open={sheet === "model"} onClose={() => setSheet("")} title="Model" tall>{list.map((m) => <Row key={m.id} label={m.label} sub={m.providerLabel} selected={m.id === model?.id} onPress={() => { setMid((x) => ({ ...x, [mode]: m.id })); setSheet(""); }} />)}</Sheet>
      <Sheet open={sheet === "words"} onClose={() => setSheet("")} title="Word tags">{(model?.drama?.wordTags ?? []).map((g) => <Row key={g} label={`<${g}>`} onPress={() => wrap(`<${g}>`, `</${g}>`)} />)}</Sheet>
      <Sheet open={sheet === "speakers"} onClose={() => setSheet("")} title="Speakers">
        {[{ id: "0", name: voice?.name ?? "Chosen voice" }, ...extra].map((sp, i) => (
          <View key={`${sp.id}-${i}`} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={{ flex: 1 }}><Row label={`<|speaker:${i}|>`} sub={sp.name} onPress={() => wrap(`<|speaker:${i}|>`, "")} /></View>
            {i > 0 ? <Pressable accessibilityLabel={`Remove speaker ${i}`} onPress={() => setExtra((e) => e.filter((_, k) => k !== i - 1))} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.danger, fontSize: 22 }}>×</Text></Pressable> : null}
          </View>
        ))}
        {model?.drama && extra.length + 1 < model.drama.maxSpeakers ? (
          <>
            <Text style={{ color: t.muted, fontSize: 15 }}>{`Add a voice for speaker ${extra.length + 1}`}</Text>
            {voices.filter((v) => v.voiceId !== voice?.voiceId && !extra.some((x) => x.id === v.voiceId)).slice(0, 30).map((v) => <Row key={v.voiceId} label={v.name} onPress={() => setExtra((x) => [...x, { id: v.voiceId, name: v.name }])} />)}
          </>
        ) : null}
      </Sheet>
      <Sheet open={sheet === "tags"} onClose={() => setSheet("")} title="Delivery tags">{(model?.tags ?? []).map((g) => <Row key={g} label={g} onPress={() => addTag(g)} />)}</Sheet>
      <VoiceCreator initial={newKind} open={sheet === "new"} onClose={() => setSheet("")} models={models} provider={model?.provider ?? null} cloneCost={costs.clone} designCost={costs.design} consentText={consentText} onCreated={(v, prov) => { const nv = v as Voice & { id?: string }; const m = models.find((x) => x.provider === prov && x.kind === "tts"); if (m && model?.provider !== prov) setMid((x) => ({ ...x, speak: m.id })); const own = { ...nv, voiceId: nv.voiceId ?? nv.id ?? "", own: true } as Voice; setVoices((vs) => [own, ...vs.filter((x) => x.voiceId !== own.voiceId)]); setVoice(own, prov); }} />
      <VoiceSheet open={sheet === "voice"} onClose={() => setSheet("")} voices={voices} selected={voice?.voiceId} onPick={(v) => setVoice(v)} onNew={() => setSheet("new")} />
    </Page>
  );
}
