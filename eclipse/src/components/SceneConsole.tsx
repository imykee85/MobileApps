// The Scenes tab of Audio Studio (the website's SceneConsole): one script becomes voices, effects and music; the same model makes sound for a video, dubs one, or splits a
// recording into tracks. Only the tools that are switched on are listed. The length is not known before it is made, so the price is an estimate and never more than the button shows.
import { Check, ChevronDown, Film, Image as ImageIcon, Mic, Music, X } from "lucide-react-native";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { GlassTabs } from "@/components/GlassTabs";
import { MenuPick } from "@/components/MenuPick";
import { VideoRefsSheet, type ClipPick, type PicPick, type SoundPick } from "@/components/VideoRefsSheet";
import { errText, useApi } from "@/lib/api";
import { fmtCredits } from "@/lib/credit-units";
import { CONSENT, DUB_LANGUAGES, SCENE_TASKS, TRACKS, type SceneTask } from "@/lib/scene-options";
import { useTheme } from "@/theme";

export type SceneModel = { id: string; ready: boolean; maxChars: number; providerLabel: string; scene?: string[] | null };
type Picking = "" | "voices" | "sound" | "video" | "picture";
const GO: Record<SceneTask, string> = { scene: "Make scene", vsfx: "Make sound", dub: "Dub video", split: "Split" };

export function SceneConsole({ model, text, setText, projectId, atlas, setError, onStarted }: {
  model: SceneModel; text: string; setText: (v: string) => void; projectId?: string; atlas: ReactNode; setError: (e: string) => void; onStarted: () => void;
}) {
  const t = useTheme();
  const api = useApi();
  const can = (m?: string) => !m || !!model.scene?.includes(m);
  const tasks = SCENE_TASKS.filter((x) => can(x.mode));
  const [task, setTask] = useState<SceneTask>("scene");
  const [voices, setVoices] = useState<SoundPick[]>([]);
  const [consent, setConsent] = useState(false);
  const [picture, setPicture] = useState<PicPick[]>([]);
  const [video, setVideo] = useState<ClipPick[]>([]);
  const [sound, setSound] = useState<SoundPick[]>([]);
  const [tracks, setTracks] = useState<string[]>(["Voice", "Music"]);
  const [lang, setLang] = useState("en");
  const [picking, setPicking] = useState<Picking>("");
  const [price, setPrice] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const words = task === "scene" || task === "vsfx";
  const withVoices = words && can("voices");
  const body = useMemo(() => ({
    kind: task, model: model.id, text: words ? text.trim() : undefined,
    voices: withVoices && voices.length ? voices.map((v) => v.id) : undefined, consent: withVoices && voices.length ? consent : undefined,
    picture: task === "scene" && picture[0] ? { type: picture[0].type, id: picture[0].id } : undefined,
    videoId: task === "vsfx" || task === "dub" ? video[0]?.id : undefined, audioId: task === "split" ? sound[0]?.id : undefined, tracks: task === "split" ? tracks : undefined, targetLanguage: task === "dub" ? lang : undefined,
  }), [task, model.id, words, text, withVoices, voices, consent, picture, video, sound, tracks, lang]);
  const missing = task === "scene" ? (!text.trim() ? "Write the scene first." : "") : task === "split" ? (!sound[0] ? "Choose the sound to split first." : !tracks.length ? "Choose which tracks you want." : "") : !video[0] ? "Choose a video first." : "";
  const unticked = withVoices && voices.length > 0 && !consent;
  const over = words && text.length > model.maxChars;
  const quotable = model.ready && !missing && !unticked && !over;

  useEffect(() => {
    setPrice(null);
    if (!quotable) return;
    let live = true;
    const k = setTimeout(() => { api.post<{ credits?: number | null }>("/api/audio/quote", body).then((q) => { if (live) setPrice(typeof q.credits === "number" ? q.credits : null); }).catch(() => {}); }, 500);
    return () => { live = false; clearTimeout(k); };
  }, [api, body, quotable]);

  async function go() {
    if (busy) return;
    const stop = !model.ready ? `${model.providerLabel} is not available yet.` : missing || (unticked ? "Tick the box to confirm you may use these voices." : over ? `The script can have up to ${model.maxChars.toLocaleString("en-US")} characters.` : "");
    if (stop) { setError(stop); return; }
    setBusy(true); setError("");
    try { await api.post("/api/audio/generate", { ...body, projectId }); if (words) setText(""); onStarted(); } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }
  const box = { flexDirection: "row" as const, alignItems: "center" as const, gap: 6, height: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card };
  const word = { color: t.fg, fontSize: 14, fontWeight: "500" as const, flexShrink: 1 };
  const chip = (icon: ReactNode, label: string, chosen: string | undefined, open: Picking, clear: () => void) => (
    <View key={open} style={{ ...box, maxWidth: 260 }}>
      <Pressable onPress={() => setPicking(open)} style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 }}>{icon}<Text numberOfLines={1} style={word}>{chosen ?? label}</Text></Pressable>
      {chosen ? <Pressable accessibilityLabel={`Remove ${label.toLowerCase()}`} hitSlop={10} onPress={clear}><X size={13} color={t.fg} /></Pressable> : null}
    </View>
  );
  const on = !missing && !over;
  return (
    <>
      {tasks.length > 1 ? <GlassTabs value={task} onChange={(v) => { setTask(v); setError(""); }} height={34} padX={12} items={tasks.map((x) => ({ id: x.id, label: x.label }))} style={{ alignSelf: "center" }} /> : null}
      {words ? <TextInput value={text} onChangeText={(v) => { setText(v); setError(""); }} multiline placeholder={task === "scene" ? "Quiet harbour at night, soft waves. An old sailor says: \"She's late again.\" A distant ship horn. About 15 seconds." : "Optional: footsteps on gravel, light wind, a door closing"} placeholderTextColor={t.placeholder} style={{ color: t.fg, fontSize: 16, lineHeight: 24, minHeight: 48, paddingTop: 4 }} /> : null}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
        {task === "vsfx" || task === "dub" ? chip(<Film size={14} color={t.fg} />, "Choose a video", video[0]?.label, "video", () => setVideo([])) : null}
        {task === "split" ? chip(<Music size={14} color={t.fg} />, "Choose a sound", sound[0]?.label, "sound", () => setSound([])) : null}
        {withVoices && !picture[0] ? chip(<Mic size={14} color={t.fg} />, "Voices", voices.length ? `Voices ${voices.length} of 6` : undefined, "voices", () => { setVoices([]); setConsent(false); }) : null}
        {task === "scene" && can("picture") && !voices.length ? chip(<ImageIcon size={14} color={t.fg} />, "Picture", picture[0]?.label, "picture", () => setPicture([])) : null}
        {task === "dub" ? <MenuPick options={DUB_LANGUAGES} value={lang} onChange={setLang}><View style={box}><Text style={word}>{DUB_LANGUAGES.find((l) => l.id === lang)?.label}</Text><ChevronDown size={12} color={t.fg} /></View></MenuPick> : null}
        {task === "split" ? TRACKS.map((k) => { const has = tracks.includes(k); return <Pressable key={k} accessibilityRole="checkbox" accessibilityState={{ checked: has }} onPress={() => setTracks((l) => (has ? l.filter((x) => x !== k) : [...l, k]))} style={box}>{has ? <Check size={13} color={t.fg} /> : null}<Text style={{ ...word, color: has ? t.fg : t.muted }}>{k}</Text></Pressable>; }) : null}
        {atlas}
      </View>
      {task === "dub" ? <Text style={{ color: t.muted, fontSize: 13 }}>The speech in the video must be English or Chinese.</Text> : null}
      {withVoices && voices.length ? (
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: consent }} onPress={() => { setConsent((v) => !v); setError(""); }} style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
          <View style={{ width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: consent ? t.accent : t.line2, backgroundColor: consent ? t.accent : "transparent", alignItems: "center", justifyContent: "center" }}>{consent ? <Check size={13} color={t.onAccent} /> : null}</View>
          <Text style={{ flex: 1, color: t.fg, fontSize: 14 }}>{`${CONSENT} Call them @Audio 1${voices.length > 1 ? ", @Audio 2" : ""} in the script.`}</Text>
        </Pressable>
      ) : null}
      <Pressable onPress={() => void go()} disabled={busy} style={{ height: 42, borderRadius: 999, backgroundColor: on ? t.accent : t.line2, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6 }}>
        {busy ? <ActivityIndicator color={t.onAccent} /> : <><Text style={{ color: on ? t.onAccent : t.muted, fontSize: 16, fontWeight: "600" }}>{GO[task]}</Text>{price != null ? <><View style={{ width: 1, height: 16, backgroundColor: t.onAccent, opacity: 0.5 }} /><Text style={{ color: t.onAccent, fontSize: 14, fontWeight: "600" }}>◎ {fmtCredits(price)}</Text></> : null}</>}
      </Pressable>
      <VideoRefsSheet open={!!picking} onClose={() => setPicking("")} projectId={projectId}
        title={picking === "voices" ? "Voices" : picking === "sound" ? "Choose a sound" : picking === "video" ? "Choose a video" : "Choose a picture"}
        note={picking === "voices" ? "Choose up to 6 of your sounds, each 2 to 30 seconds of one person speaking." : picking === "sound" ? "Choose the sound to split, up to 6 minutes." : picking === "video" ? "Choose one of your finished videos, 4 seconds to 6 minutes." : "Choose the picture the scene should sound like."}
        pics={picture} onPics={setPicture} picMax={picking === "picture" ? 1 : 0} clips={video} onClips={setVideo} clipMax={picking === "video" ? 1 : 0}
        sounds={picking === "voices" ? voices : sound} onSounds={picking === "voices" ? setVoices : setSound} soundMax={picking === "voices" ? 6 : picking === "sound" ? 1 : 0} />
    </>
  );
}
