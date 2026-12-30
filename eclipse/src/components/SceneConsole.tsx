// The Scenes tab of Audio Studio (the website's SceneConsole): one script becomes voices, effects and music; the same model makes sound for a video, dubs one, or splits a
// recording into tracks. Only the tools that are switched on are listed. The length is not known before it is made, so the price is an estimate and never more than the button shows.
import { Check, Film, Image as ImageIcon, Mic, Music, X, Globe, Plus } from "lucide-react-native";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { BoxChoice, BoxGo, BoxIcon, BoxMenu, BoxRow, MenuAct, MenuHead, MenuList, MenuSwitch, useFieldStyle } from "@/components/Box";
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
  const adds: { open: Picking; name: string; icon: typeof Mic }[] = [
    ...(task === "vsfx" || task === "dub" ? [{ open: "video" as const, name: "Choose a video", icon: Film }] : []),
    ...(task === "split" ? [{ open: "sound" as const, name: "Choose a sound", icon: Music }] : []),
    ...(withVoices && !picture[0] ? [{ open: "voices" as const, name: "Voices", icon: Mic }] : []),
    ...(task === "scene" && can("picture") && !voices.length ? [{ open: "picture" as const, name: "Picture", icon: ImageIcon }] : []),
  ];
  const picked = [
    (task === "vsfx" || task === "dub") && video[0] ? { name: "video", icon: Film, label: video[0].label, clear: () => setVideo([]) } : null,
    task === "split" && sound[0] ? { name: "sound", icon: Music, label: sound[0].label, clear: () => setSound([]) } : null,
    withVoices && voices.length ? { name: "voices", icon: Mic, label: `Voices ${voices.length} of 6`, clear: () => { setVoices([]); setConsent(false); } } : null,
    task === "scene" && picture[0] ? { name: "picture", icon: ImageIcon, label: picture[0].label, clear: () => setPicture([]) } : null,
  ].filter((x) => x !== null);
  const field = useFieldStyle(), on = !missing && !over;
  return (
    <>
      {words ? <TextInput value={text} onChangeText={(v) => { setText(v); setError(""); }} multiline placeholder={task === "scene" ? "Quiet harbour at night, soft waves. An old sailor says: \"She's late again.\" A distant ship horn. About 15 seconds." : "Optional: footsteps on gravel, light wind, a door closing"} placeholderTextColor={t.placeholder} style={field} /> : <Pressable accessibilityRole="button" onPress={() => setPicking(task === "split" ? "sound" : "video")}><Text numberOfLines={1} style={{ color: t.placeholder, fontSize: 15, lineHeight: 22, paddingHorizontal: 4, paddingVertical: 4 }}>{task === "split" ? "Choose a sound" : "Choose a video"}</Text></Pressable>}
      {picked.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{picked.map((x) => (
        <View key={x.name} style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 32, maxWidth: "100%", paddingLeft: 12, paddingRight: 4, borderRadius: 16, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}>
          <x.icon size={14} color={t.fg} /><Text numberOfLines={1} style={{ color: t.fg, fontSize: 14, fontWeight: "500", flexShrink: 1 }}>{x.label}</Text>
          <Pressable accessibilityLabel={`Remove ${x.name}`} hitSlop={8} onPress={x.clear} style={{ width: 24, height: 28, alignItems: "center", justifyContent: "center" }}><X size={13} color={t.muted} /></Pressable>
        </View>
      ))}</View> : null}
      {task === "dub" ? <Text style={{ color: t.muted, fontSize: 13 }}>The speech in the video must be English or Chinese.</Text> : null}
      {withVoices && voices.length ? (
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: consent }} onPress={() => { setConsent((v) => !v); setError(""); }} style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
          <View style={{ width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: consent ? t.accent : t.line2, backgroundColor: consent ? t.accent : "transparent", alignItems: "center", justifyContent: "center" }}>{consent ? <Check size={13} color={t.onAccent} /> : null}</View>
          <Text style={{ flex: 1, color: t.fg, fontSize: 14 }}>{`${CONSENT} Call them @Audio 1${voices.length > 1 ? ", @Audio 2" : ""} in the script.`}</Text>
        </Pressable>
      ) : null}
      <BoxRow>
        {adds.length > 1
          ? <BoxMenu label="Add" icon={Plus}>{(close) => adds.map((x) => <MenuAct key={x.open} icon={x.icon} name={x.name} onPress={() => close(() => setPicking(x.open))} />)}</BoxMenu>
          : <BoxIcon label={adds[0]?.name ?? "Add"} icon={Plus} disabled={!adds.length} onPress={() => { if (adds[0]) setPicking(adds[0].open); }} />}
        <BoxChoice label="What to make" value={task} options={tasks.map((x) => ({ id: x.id, label: x.label }))} onChange={(v) => { setTask(v as SceneTask); setError(""); }} />
        <BoxMenu label="Settings" disabled={task !== "dub" && task !== "split"}>{() => (task === "dub"
          ? <MenuList icon={Globe} name="Dub into" value={lang} options={DUB_LANGUAGES} onChange={setLang} />
          : <><MenuHead>Tracks</MenuHead>{TRACKS.map((k) => <MenuSwitch key={k} icon={Music} name={k} on={tracks.includes(k)} onChange={(v) => setTracks((l) => (v ? [...l, k] : l.filter((x) => x !== k)))} />)}</>)}</BoxMenu>
        {atlas}
      </BoxRow>
      <BoxGo label={GO[task]} price={price != null ? fmtCredits(price) : null} ready={on} busy={busy} onPress={() => void go()} />
      <VideoRefsSheet open={!!picking} onClose={() => setPicking("")} projectId={projectId}
        title={picking === "voices" ? "Voices" : picking === "sound" ? "Choose a sound" : picking === "video" ? "Choose a video" : "Choose a picture"}
        note={picking === "voices" ? "Choose up to 6 of your sounds, each 2 to 30 seconds of one person speaking." : picking === "sound" ? "Choose the sound to split, up to 6 minutes." : picking === "video" ? "Choose one of your finished videos, 4 seconds to 6 minutes." : "Choose the picture the scene should sound like."}
        pics={picture} onPics={setPicture} picMax={picking === "picture" ? 1 : 0} clips={video} onClips={setVideo} clipMax={picking === "video" ? 1 : 0}
        sounds={picking === "voices" ? voices : sound} onSounds={picking === "voices" ? setVoices : setSound} soundMax={picking === "voices" ? 6 : picking === "sound" ? 1 : 0} />
    </>
  );
}
