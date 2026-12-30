// Previs on the phone: the website's Previs chat (src/components/shot/code/CodeStudio.tsx) as the app's own screen. A conversation with Atlas or Midas about a film: they plan the storyboard,
// each scene arrives as a video in the message it belongs to, and saying what to change brings a new version. All the work happens on the server; the phone only ever gets words, pictures and videos.
// It is drawn over ShotMap, inside ShotMap's window, so it brings its own hosts for the pop-ups the app normally shows from the root.
import { ReportLink } from "@/components/ReportLink";
import { CreditPill } from "@/components/CreditPill";
import { Directory, File as FsFile, Paths } from "expo-file-system";
import { Image } from "expo-image";
import * as ImageManipulator from "expo-image-manipulator";
import { useVideoPlayer, VideoView } from "expo-video";
import * as VideoThumbnails from "expo-video-thumbnails";
import { ArrowUp, ChevronDown, ChevronLeft, Clock, Cpu, Download, FileText, Film, Layers, Mic, Play, Plus, Rotate3d, SquarePen, Trash2, Video } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Alert, AlertHost } from "@/components/AppAlert";
import { Text, TextInput } from "@/components/AppText";
import { AtlasPanel } from "@/components/AtlasPanel";
import { AttachTile } from "@/components/AttachTile";
import { AttachmentViewer, type Viewed } from "@/components/AttachmentViewer";
import { FloatingFigure } from "@/components/FloatingAtlas";
import { IconButton, Muted } from "@/components/kit";
import { InspectSheet } from "@/components/InspectSheet";
import { MenuPick } from "@/components/MenuPick";
import { AgentPairView, RoundBtn } from "@/components/PromptDock";
import { RightsGateHost } from "@/components/RightsGate";
import { ScaleView, useKeyboard } from "@/components/ScaleView";
import type { ShotUse } from "@/components/ShotMapSheet";
import { VideoRefsSheet, type PicPick } from "@/components/VideoRefsSheet";
import { WebPage } from "@/components/WebPage";
import { errText, useApi, useAuthHeaders } from "@/lib/api";
import { attachFromDevice } from "@/lib/atlas/attach";
import { getAgentChoice, getHost, ownChatChanged, setHost, type Attach, type AttachedDoc, type Host, type Msg } from "@/lib/atlas/store";
import { API_URL } from "@/lib/config";
import type { Source } from "@/lib/device-pick";
import { useDraftText } from "@/lib/draft";
import { fmtCredits } from "@/lib/credit-units";
import { GPUS, PREVIS_ASPECTS, PREVIS_MODELS, WRITERS, fileName, gpuName, modelFrom, previsName, readGpu, sceneFile, sheetPage, shown, writerName, type GpuId, type PrevisAspect, type PrevisFilm, type PrevisId, type PrevisRow, type PrevisScene, type Writer } from "@/lib/previs";
import { save } from "@/lib/save";
import { vh, vw } from "@/lib/scale";
import { useDictation } from "@/lib/use-dictation";
import { useTheme } from "@/theme";

const MAX_PICS = 8, MAX_DOCS = 4, SIDE = 16;
type Doc = { name: string; text: string };
type Clip = { id: string; name: string };
const HELP = [
  "Describe your film. Add pictures, a video or notes with the +.",
  "You get a storyboard. Say yes and the scenes are built.",
  "Each scene arrives as a video. Say what to change and you get a new version.",
  "Save a scene, or use it in Video Studio to make the final shot.",
];
const thumbOf = (p: { type: "upload" | "render"; id: string }) => `${API_URL}/api/${p.type === "render" ? "generations" : "uploads"}/${p.id}/thumb`;
const fileOf = (p: { type: "upload" | "render"; id: string }) => `${API_URL}/api/${p.type === "render" ? "generations" : "uploads"}/${p.id}/file`;

/** A few small stills of an attached video, so Atlas can follow its structure. */
async function stillsOf(api: ReturnType<typeof useApi>, id: string): Promise<{ at: number; data: string }[]> {
  const v = await api.get<{ imageUrl?: string | null; durationSec?: number | null }>(`/api/generations/${id}`);
  if (!v.imageUrl) return [];
  const long = v.durationSec && v.durationSec > 0 ? v.durationSec : 5;
  const got = await Promise.all([0.05, 0.25, 0.45, 0.65, 0.85].map(async (f) => {
    try {
      const shot = await VideoThumbnails.getThumbnailAsync(v.imageUrl!, { time: Math.round(f * long * 1000), quality: 0.8 });
      const small = await ImageManipulator.manipulateAsync(shot.uri, [{ resize: shot.width >= shot.height ? { width: 640 } : { height: 640 } }], { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true });
      return small.base64 ? { at: f * long, data: `data:image/jpeg;base64,${small.base64}` } : null;
    } catch { return null; }
  }));
  return got.filter((x): x is { at: number; data: string } => !!x);
}

/** A scene, delivered in the message it belongs to: its first picture, and the video once it is tapped (fetched once and kept in the phone's cache). */
function SceneClip({ film, scene, take, ratio, locked, inspect, onSave, onSend }: { film: string; scene: PrevisScene; take: string; ratio: number; locked: boolean; inspect?: ReactNode; onSave: () => void; onSend: () => void }) {
  const t = useTheme();
  const api = useApi();
  const headers = useAuthHeaders();
  const [uri, setUri] = useState("");
  const [state, setState] = useState<"" | "loading" | "failed">("");
  const width = Math.min(vw() - SIDE * 2, vh() * 0.46 * ratio);
  async function play() {
    if (state === "loading") return;
    setState("loading");
    try {
      const dir = new Directory(Paths.cache, "previs");
      if (!dir.exists) dir.create({ intermediates: true });
      const f = new FsFile(dir, `${fileName(`${film}-${take}`)}.mp4`);
      if (!f.exists) { const src = await api.authSource(sceneFile(film, scene.id, take, "video")); await FsFile.downloadFileAsync(src.uri, f, { headers: src.headers, idempotent: true }); }
      setUri(f.uri); setState("");
    } catch { setState("failed"); }
  }
  return (
    <View style={{ width, gap: 6 }}>
      <View style={{ width, aspectRatio: ratio, borderRadius: 14, overflow: "hidden", backgroundColor: "#0b0b0c" }}>
        {uri ? <Player uri={uri} /> : (
          <Pressable accessibilityRole="button" accessibilityLabel={`Play ${scene.title}`} onPress={() => void play()} style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            {headers ? <Image source={{ uri: `${API_URL}${sceneFile(film, scene.id, take, 0)}`, headers }} cachePolicy="disk" contentFit="cover" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} /> : null}
            <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center" }}>{state === "loading" ? <ActivityIndicator color="#fff" /> : <Play size={24} color="#fff" fill="#fff" />}</View>
          </Pressable>
        )}
      </View>
      {state === "failed" ? <Text style={{ color: t.danger, fontSize: 14 }}>That video could not be loaded. Tap to try again.</Text> : null}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginLeft: -9 }}>
        {inspect}
        <Pressable accessibilityLabel="Save this scene as a video" disabled={locked} onPress={onSave} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", opacity: locked ? 0.4 : 1 }}><Download size={22} color={t.fg} /></Pressable>
        <Pressable accessibilityLabel="Use in Video Studio" disabled={locked} onPress={onSend} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", opacity: locked ? 0.4 : 1 }}><Video size={22} color={t.fg} /></Pressable>
        <View style={{ marginLeft: "auto" }}><ReportLink kind="previs" targetId={`${film}:${scene.id}`} note={scene.title} size={18} /></View>
      </View>
    </View>
  );
}
/** A Previs 2 scene before it is filmed: its start, middle and end, and the button that films it. */
function SceneDraft({ film, scene, id, ratio, locked, inspect, label, onOpen, onFilm }: { film: string; scene: PrevisScene; id: string; ratio: number; locked: boolean; inspect?: ReactNode; label: string; onOpen: (uri: string, name: string) => void; onFilm: () => void }) {
  const t = useTheme();
  const headers = useAuthHeaders();
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {([0, 1, 2] as const).map((k) => {
          const uri = `${API_URL}${sceneFile(film, scene.id, id, k)}`, name = `${scene.title}, ${["start", "middle", "end"][k]}`;
          return <Pressable key={k} accessibilityRole="imagebutton" accessibilityLabel={name} onPress={() => onOpen(uri, name)} style={{ flex: 1, aspectRatio: ratio, borderRadius: 10, overflow: "hidden", backgroundColor: "#0b0b0c" }}>{headers ? <Image source={{ uri, headers }} cachePolicy="disk" contentFit="cover" style={{ width: "100%", height: "100%" }} /> : null}</Pressable>;
        })}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginLeft: inspect ? -9 : 0 }}>
        {inspect}
        <Pressable accessibilityRole="button" disabled={locked} onPress={onFilm} style={{ height: 38, borderRadius: 19, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, paddingHorizontal: 14, justifyContent: "center", opacity: locked ? 0.4 : 1 }}><Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>{label}</Text></Pressable>
      </View>
    </View>
  );
}
function Player({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => { p.loop = true; p.play(); });
  return <VideoView player={player} style={{ flex: 1 }} nativeControls contentFit="contain" />;
}

export function PrevisScreen({ projectId, openFilm, onUse, onBack, onBilling }: { onBilling: () => void; /** Opens this film (from the bell). */ openFilm?: string; projectId: string | null; onUse: (u: ShotUse) => void; onBack: () => void }) {
  const t = useTheme();
  const [atlasSaved, setAtlasSaved] = useDraftText("previs-atlas"); // switched on once, he stays on
  const atlasOn = atlasSaved === "1";
  // Who writes: Atlas, whose switch is the floating Atlas's own, or Midas, who exists only here and has a switch of his own.
  const [writerSaved, setWriterSaved] = useDraftText("previs-writer"), [midasSaved, setMidasSaved] = useDraftText("previs-midas");
  const writer: Writer = writerSaved === "midas" ? "midas" : "atlas", on = writer === "midas" ? midasSaved === "1" : atlasOn;
  const setAtlas = (v: boolean) => { setAtlasSaved(v ? "1" : ""); if (!v) setAtlasOpen(false); };
  const who = {
    writer, on, setOn: (v: boolean) => { if (writer === "midas") setMidasSaved(v ? "1" : ""); else setAtlas(v); },
    /** Choosing the other one keeps the switch as it was. */
    pick: (w: Writer) => { if (w === writer) return; setWriterSaved(w); if (w === "midas") { setMidasSaved(on ? "1" : ""); setAtlas(false); } else { setMidasSaved(""); if (on) setAtlas(true); } },
  };
  const [atlasOpen, setAtlasOpen] = useState(false);
  return (
    <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: t.bg }}>
      <ScaleView insets><Chat projectId={projectId} openFilm={openFilm} onUse={onUse} onBack={onBack} onBilling={onBilling} who={who} /></ScaleView>
      <FloatingFigure on={atlasOn && !atlasOpen} press={() => setAtlasOpen(true)} />
      <AtlasPanel open={atlasOpen} onClose={() => setAtlasOpen(false)} />
      <RightsGateHost />
      <AlertHost />
    </View>
  );
}

function Chat({ projectId, openFilm, onUse, onBack, onBilling, who }: { onBilling: () => void; openFilm?: string; projectId: string | null; onUse: (u: ShotUse) => void; onBack: () => void; who: { writer: Writer; on: boolean; setOn: (v: boolean) => void; pick: (w: Writer) => void } }) {
  const t = useTheme();
  const api = useApi();
  const headers = useAuthHeaders();
  const insets = useSafeAreaInsets();
  const kb = useKeyboard();
  const [films, setFilms] = useState<PrevisRow[] | null>(null);
  const [film, setFilm] = useState<PrevisFilm | null>(null);
  const [sending, setSending] = useState<{ text: string; pics: PicPick[]; clip?: string; docs?: string[] } | null>(null); // the message on its way
  const [text, setText] = useDraftText("previs");
  const [aspect, setAspect] = useState<PrevisAspect>("16:9");
  const [model, setModel] = useState<PrevisId>("1");
  const [gpu, setGpu] = useState<GpuId>("l40s"); // Previs 2 only
  const [four, setFour] = useState(true); // whether Previs 2 can be used here
  const [inside, setInside] = useState(""); // the scene that is open in Inspect
  const [plan, setPlan] = useState(""); // the scene whose plan is open on the storyboard
  const [picked, setPicked] = useState<PicPick[]>([]);
  const [clip, setClip] = useState<Clip | null>(null);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [uploading, setUploading] = useState(false);
  const [percent, setPercent] = useState<number | null>(null);
  const [picking, setPicking] = useState(false);
  const [viewing, setViewing] = useState<Viewed | null>(null);
  const [panel, setPanel] = useState<null | "history" | "help">(null);
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState<string | null>(null); // the storyboard picture being put together
  const openId = useRef<string | null>(null); // answers for a film that was left are ignored
  const live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const stay = useRef(false); // opening a plan makes the page longer: it stays where it is
  const board = useRef<React.ComponentRef<typeof ScrollView>>(null); // the storyboard's own row
  const clipAt = useRef<Record<string, number>>({}); // where each scene's newest video sits in the chat
  const mic = useDictation(text, setText, setError);

  const writer: Writer = film?.writer ?? who.writer, name = writerName(writer);
  const busy = sending ? `${name} is thinking…` : film?.working ? film.status || "Working…" : "";
  const locked = !!busy;

  const show = useCallback((f: PrevisFilm) => { if (!live.current || openId.current !== f.id) return; setFilm(f); if (f.error) setError(f.error); }, []);
  const handOver = useRef<(f: PrevisFilm) => void>(() => {});
  handOver.current = (f) => { // something is ready, and the person was here when it was made
    const r = f.ready; if (!r) return;
    void api.post(`/api/previs/${f.id}`, { action: "done", ready: r.id }).catch(() => {});
    if (r.to === "device") void save(api, { url: `/api/generations/${r.video}/file?download=1`, name: `${fileName(r.name)}.mp4` });
    else onUse({ guide: { id: r.video, url: `/api/generations/${r.video}/file`, seconds: r.seconds }, prompt: r.prompt, aspect: f.aspect, seconds: r.seconds, refs: f.refs });
  };
  // while it works, look again every few seconds; leaving the screen or closing the app does not stop the work
  const working = !!film?.working && !sending;
  useEffect(() => {
    if (!working || !film) return;
    const id = setTimeout(() => { api.get<PrevisFilm>(`/api/previs/${film.id}`).then((f) => { if (!live.current || openId.current !== f.id) return; show(f); handOver.current(f); }).catch(() => setFilm((x) => (x ? { ...x } : x))); }, 3000);
    return () => clearTimeout(id);
  }, [working, film, show, api]);

  const listFilms = useCallback(() => { api.get<{ films?: PrevisRow[]; four?: boolean }>(`/api/previs?project=${encodeURIComponent(projectId ?? "")}`).then((r) => { if (!live.current) return; setFilms(r.films ?? []); if (typeof r.four === "boolean") setFour(r.four); }).catch(() => { if (live.current) setFilms((l) => l ?? []); }); }, [api, projectId]);
  useEffect(listFilms, [listFilms]);
  async function open(id: string) {
    setError(""); setPanel(null); if (id === film?.id) return;
    openId.current = id; clipAt.current = {};
    try { show(await api.get<PrevisFilm>(`/api/previs/${id}`)); } catch (e) { openId.current = film?.id ?? null; setError(errText(e)); }
  }
  const wanted = useRef(openFilm);
  useEffect(() => { const id = wanted.current; wanted.current = undefined; if (id) void open(id); }); // once, when it opens
  /** Small things that need no answer from Atlas: Stop, the aspect ratio, the model, saving. */
  async function tell(body: Record<string, unknown>) { if (!film) return; setError(""); try { show(await api.post<PrevisFilm>(`/api/previs/${film.id}`, body)); } catch (e) { setError(errText(e)); } }
  /** A new chat: what was made stays in History, and work under way there carries on. */
  const fresh = () => { if (sending) return; if (mic.listening) mic.stop(); setError(""); setPanel(null); openId.current = null; clipAt.current = {}; setFilm(null); };
  const remove = (f: PrevisRow) => Alert.alert(`Delete “${f.name}”?`, "Its scenes are deleted too. This cannot be undone.", [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: () => { api.del(`/api/previs/${f.id}`).then(() => { setFilms((l) => (l ?? []).filter((x) => x.id !== f.id)); if (openId.current === f.id) fresh(); }).catch((e) => setError(errText(e))); } }]);

  async function addFile(src: Source) {
    setError(""); setUploading(true); setPercent(null);
    try {
      const r = await attachFromDevice(api, projectId, setPercent, src);
      if (r?.att?.kind === "picture") { const a = r.att; setPicked((l) => [...l, { type: "upload" as const, id: a.id, label: a.name, url: a.url ?? "" }].slice(0, MAX_PICS)); }
      else if (r?.att) setClip({ id: r.att.id, name: r.att.name });
      else if (r?.doc) { const d = r.doc; if (d.text === undefined) setError("PDFs cannot be read here yet. Add a Word or text file."); else setDocs((l) => [...l, { name: d.name, text: d.text! }].slice(-MAX_DOCS)); }
      else if (r?.error) setError(r.error);
    } catch (e) { setError(errText(e)); } finally { setUploading(false); }
  }

  async function talk(said: string, added?: { pics: PicPick[]; clip: Clip | null; docs: Doc[] }) {
    const words = said.trim(); if (!words || locked || uploading) return;
    if (mic.listening) mic.stop();
    const next = modelFrom(words, film?.model ?? model), pics = added?.pics ?? picked, video = added ? added.clip : clip, papers = added?.docs ?? docs;
    if (!who.on) { setError("Switch on Atlas or Midas."); return; }
    setError(""); setModel(next);
    setSending({ text: words, pics, ...(video ? { clip: video.name } : {}), ...(papers.length ? { docs: papers.map((x) => x.name) } : {}) });
    if (!added) { setText(""); setPicked([]); setClip(null); setDocs([]); }
    const was = openId.current;
    try {
      const stills = video ? await stillsOf(api, video.id).catch(() => []) : [];
      if (video && !stills.length) throw new Error("That video could not be read.");
      const f = film ?? (await api.post<PrevisFilm>("/api/previs", { project: projectId, name: words.slice(0, 40), aspect, model: next, gpu, writer: who.writer }));
      if (!film) { openId.current = f.id; if (live.current) setFilm(f); }
      show(await api.post<PrevisFilm>(`/api/previs/${f.id}`, { text: words, model: next, writer, gpu: f.gpu ?? gpu, effort: getAgentChoice().effort, stills, clip: video?.name, docs: papers, refs: pics.map((p) => ({ type: p.type, id: p.id, label: p.label })), open: f.chat.findLast((l) => l.scene)?.scene }));
    } catch (e) {
      if (!live.current) return;
      if (was) openId.current = was;
      setError(errText(e)); if (!added) { setText(words); setPicked(pics); setClip(video); setDocs(papers); }
    } finally { if (live.current) setSending(null); }
  }

  const cards = !!PREVIS_MODELS.find((m) => m.id === (film?.model ?? model))?.cards, chosenGpu = readGpu(film?.gpu ?? gpu);
  const waiting = film?.scenes.filter((s) => s.draft) ?? [];
  const priceOf = (l: PrevisScene[]) => l.reduce((n, s) => n + (s.draft?.credits ?? 0), 0);
  /** The person's yes: films these scenes for the price on the button. */
  const shoot = (l: PrevisScene[]) => void tell({ action: "film", scenes: l.map((s) => s.id), credits: priceOf(l) });
  const priced = (label: string, l: PrevisScene[]) => (priceOf(l) ? `${label} · ${fmtCredits(priceOf(l))} credits` : label);
  const chat = [...(film?.chat ?? []), ...(sending ? [{ role: "me" as const, text: sending.text, pics: sending.pics.length ? sending.pics : undefined, clip: sending.clip, docs: sending.docs, scene: undefined, take: undefined, shots: undefined }] : [])];

  // Atlas runs this chat and his panel as one: what is said in either is the same conversation. ShotMap's own Atlas comes back when this screen closes.
  const host = useRef<Host | null>(null);
  host.current = {
    page: "shotmap",
    own: () => ({
      messages: chat.flatMap((l, i): Msg[] => {
        const s = l.scene ? film?.scenes.find((x) => x.id === l.scene) : undefined;
        const said = l.shots ? `Storyboard: ${film?.scenes.map((x, n) => `${n + 1}. ${x.title}`).join(", ") ?? ""}` : l.text || (s ? `${s.title} is in the Previs chat.` : "");
        const pics: Attach[] = (l.pics ?? []).flatMap((p) => (p.type === "upload" ? [{ kind: "picture" as const, id: p.id, name: p.label }] : []));
        return said ? [{ id: `previs-${i}`, role: l.role === "me" ? "user" : "agent", text: said, ...(pics.length ? { attach: pics } : {}) }] : [];
      }).concat(error ? [{ id: "previs-error", role: "agent", text: error, note: true, error: true }] : []),
      busy: locked,
      send: (said, atts: Attach[], papers: AttachedDoc[]) => {
        const v = atts.find((a) => a.kind === "video");
        void talk(said, { pics: atts.filter((a) => a.kind === "picture").slice(0, MAX_PICS).map((a) => ({ type: "upload" as const, id: a.id, label: a.name, url: a.url ?? "" })), clip: v ? { id: v.id, name: v.name } : null, docs: papers.flatMap((x) => (x.text ? [{ name: x.name, text: x.text }] : [])).slice(-MAX_DOCS) });
      },
      stop: () => void tell({ action: "stop" }),
      fresh,
    }),
    context: () => ({ prompt: text, message: error || undefined, pictures: picked.map((p) => ({ type: p.type, id: p.id, role: "reference", url: p.url })), settings: [`Tab: ShotMap, Previs (a conversation that plans and builds a film scene by scene). Level: ${previsName(film?.model ?? model)}. Scenes written by ${name}${cards ? `, drawn on the ${gpuName(chosenGpu)}` : ""}. Aspect ratio ${film?.aspect ?? aspect}`, ...(film?.scenes.map((s, i) => `Scene ${i + 1}: ${s.title}, ${s.seconds} s, ${s.draft ? "pictures ready, waiting for Film it" : s.take ? "built" : "not built"}`) ?? [])] }),
    setPrompt: setText,
    generate: async (o) => { const w = (o.prompt ?? text).trim(); if (!w) return "Write a message first."; if (locked) return "Previs is still working on the last message."; void talk(w); return ""; },
  };
  useEffect(() => {
    const before = getHost();
    setHost({ page: "shotmap", own: () => host.current!.own!(), context: () => host.current!.context(), setPrompt: (v) => host.current!.setPrompt(v), generate: (o) => host.current!.generate(o) });
    return () => setHost(before);
  }, []);
  useEffect(() => { ownChatChanged(); }, [film, sending, error]);

  const [a, b] = (film?.aspect ?? aspect).split(":").map(Number), ratio = a / b;
  const lastShots = film ? film.chat.map((l) => !!l.shots).lastIndexOf(true) : -1;
  const cols = ratio < 1 ? 3 : 2, inner = vw() - SIDE * 2 - 22, card = Math.floor((film?.scenes.length ?? 0) > cols ? inner * (cols === 3 ? 0.29 : 0.44) : (inner - 10 * (cols - 1)) / cols) /* inside the storyboard's frame, with a piece of the next scene when there is more */;
  const picSource = (p: { type: "upload" | "render"; id: string }) => (headers ? { uri: thumbOf(p), headers } : undefined);
  const saveSheet = async () => { if (film && headers && !sheet) setSheet(sheetPage(film, await api.headers())); };
  const sheetSource = useMemo(() => (sheet ? { html: sheet, baseUrl: API_URL } : null), [sheet]);
  // a page that never answers is given up, so the button works again
  useEffect(() => { if (!sheet) return; const id = setTimeout(() => { setSheet(null); setError("The storyboard could not be saved. Please try again."); }, 45_000); return () => clearTimeout(id); }, [sheet]);

  const inspect = (s: PrevisScene) => <Pressable accessibilityRole="button" accessibilityLabel={`Inspect ${s.title}`} disabled={locked} onPress={() => { if (mic.listening) mic.stop(); setInside(s.id); }} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", opacity: locked ? 0.4 : 1 }}><Rotate3d size={22} color={t.fg} /></Pressable>;
  const opened = film?.scenes.find((s) => s.id === inside && s.inspect);
  const chip = { height: 38, borderRadius: 19, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, paddingHorizontal: 10, flexDirection: "row" as const, alignItems: "center" as const, gap: 4 };
  const pill = (label: string, onPress: () => void, icon?: ReactNode) => <Pressable key={label} onPress={onPress} style={{ height: 38, borderRadius: 19, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 7 }}>{icon}<Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>{label}</Text></Pressable>;
  const docTile = (n: string, key: string) => <View key={key} accessible accessibilityLabel={n} style={{ width: 64, height: 64, borderRadius: 12, borderWidth: 1, borderColor: t.line2, backgroundColor: t.input, alignItems: "center", justifyContent: "center" }}><FileText size={24} color={t.muted} /></View>;
  const can = !locked && !uploading && !!text.trim();

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ paddingTop: insets.top, zIndex: 3, backgroundColor: t.bg }}>
        <View style={{ height: 58, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10 }}>
          <Pressable accessibilityLabel="Back" onPress={() => { if (mic.listening) mic.stop(); onBack(); }} hitSlop={4} style={{ width: 44, height: 44, marginRight: -2, alignItems: "center", justifyContent: "center" }}><ChevronLeft size={22} color={t.fg} /></Pressable>
          <Text numberOfLines={1} style={{ flex: 1, color: t.fg, fontSize: 17, fontWeight: "600" }}>{film ? film.name : "Previs"}</Text>
          {film?.scenes.length ? <Text style={{ color: t.muted2, fontSize: 14 }}>{`${film.scenes.length} scene${film.scenes.length === 1 ? "" : "s"} · ${film.scenes.reduce((n, s) => n + s.seconds, 0)} s`}</Text> : null}
          <CreditPill onPress={() => { if (mic.listening) mic.stop(); onBilling(); }} />
          <IconButton label="Help" onPress={() => setPanel((v) => (v === "help" ? null : "help"))}><Text style={{ color: t.fg, fontSize: 17, fontWeight: "600" }}>?</Text></IconButton>
          <IconButton label="New chat" onPress={fresh}><SquarePen size={17} color={t.fg} /></IconButton>
          <IconButton label="History" onPress={() => { listFilms(); setPanel((v) => (v === "history" ? null : "history")); }}><Clock size={17} color={t.fg} /></IconButton>
        </View>
        <View style={{ height: 1, backgroundColor: t.line }} />
      </View>

      <View style={{ flex: 1, paddingBottom: kb }}>
        <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ padding: SIDE, paddingBottom: 30, gap: 16, flexGrow: 1 }} onContentSizeChange={() => { if (stay.current) { stay.current = false; return; } scroll.current?.scrollToEnd({ animated: true }); }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          {chat.map((l, i) => {
            const s = l.scene ? film?.scenes.find((x) => x.id === l.scene) : undefined;
            if (l.shots) return i === lastShots && film ? (
              <View key={i} style={{ gap: 10, paddingTop: 10, paddingBottom: 4, borderWidth: 1, borderColor: t.line, borderRadius: 14, overflow: "hidden", backgroundColor: t.card }}>
                <ScrollView ref={board} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" decelerationRate="fast" snapToInterval={plan ? undefined : card + 10} style={{ alignSelf: "stretch", flexGrow: 0 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 10, alignItems: "flex-start" }}>
                  {film.scenes.map((x, n) => {
                    const pic = shown(x), isOpen = plan === x.id, mine = pic ? undefined : film.refs[Math.min(n, film.refs.length - 1)];
                    const turn = () => { stay.current = true; setTimeout(() => { stay.current = false; }, 400); setPlan(isOpen ? "" : x.id); if (!isOpen) setTimeout(() => board.current?.scrollTo({ x: n * (card + 10), animated: true }), 60); };
                    return (
                    <View key={x.id} style={{ width: isOpen ? inner : card, gap: 7 }}>
                      <Pressable accessibilityRole="button" accessibilityLabel={pic ? `Go to ${x.title}` : x.title} onPress={() => { if (!pic) { turn(); return; } const y = clipAt.current[x.id]; if (y !== undefined) scroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true }); }} style={{ width: isOpen ? Math.min(300, inner) : "100%" }}>
                      <View style={{ width: "100%", aspectRatio: ratio, borderRadius: 8, overflow: "hidden", backgroundColor: t.input, borderWidth: t.edge, borderColor: t.line, alignItems: "center", justifyContent: "center" }}>
                        {pic && headers ? <Image source={{ uri: `${API_URL}${sceneFile(film.id, x.id, pic, 1)}`, headers }} cachePolicy="disk" contentFit="cover" style={{ width: "100%", height: "100%" }} />
                          : mine && headers ? <><Image source={picSource(mine)} cachePolicy="disk" contentFit="cover" style={{ width: "100%", height: "100%" }} /><View style={{ position: "absolute", left: 6, bottom: 6, paddingVertical: 2, paddingHorizontal: 7, borderRadius: 6, backgroundColor: "rgba(0,0,0,0.65)" }}><Text style={{ color: "#fff", fontSize: 13 }}>Your picture</Text></View></>
                          : pic || mine ? null : <Text style={{ color: t.muted, fontSize: 14, textAlign: "center", padding: 8 }}>The picture comes when it is built</Text>}
                      </View>
                      </Pressable>
                      <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={turn} style={{ gap: 5 }}>
                        <Text numberOfLines={2} style={{ color: t.fg, fontSize: 16, fontWeight: "600" }}>{`${n + 1}. ${x.title}`}</Text>
                        {isOpen ? null : <><Text numberOfLines={2} style={{ color: t.muted, fontSize: 14, lineHeight: 20 }}>{`${x.seconds} s · ${x.camera}`}</Text><Text style={{ color: t.fg, fontSize: 14, fontWeight: "600" }}>Read the story</Text></>}
                      </Pressable>
                      {isOpen ? (
                        <>
                          {/* a long story scrolls in its own box, so Close always stays in sight; its last line fades while there is more */}
                          <View>
                            <ScrollView testID="previs-story" nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{ maxHeight: vh() * 0.34, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingBottom: 26 }}>
                              {x.action ? <Text style={{ color: t.fg, fontSize: 16, lineHeight: 25 }}>{x.action}</Text> : null}
                              <Text style={{ color: t.muted, fontSize: 16, lineHeight: 25 }}>{`${x.seconds} s · ${x.camera}`}</Text>
                            </ScrollView>
                            <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 26 }}><Svg width="100%" height="26"><Defs><LinearGradient id="previs-story-fade" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={t.card} stopOpacity="0" /><Stop offset="1" stopColor={t.card} stopOpacity="1" /></LinearGradient></Defs><Rect width="100%" height="26" fill="url(#previs-story-fade)" /></Svg></View>
                          </View>
                          <Pressable accessibilityRole="button" onPress={turn} hitSlop={8} style={{ alignSelf: "flex-start" }}><Text style={{ color: t.fg, fontSize: 14, fontWeight: "600" }}>Close</Text></Pressable>
                        </>
                      ) : null}
                    </View>
                    );
                  })}
                </ScrollView>
                {film.scenes.some((x) => shown(x)) ? <Pressable accessibilityRole="button" accessibilityLabel="Save storyboard" onPress={() => void saveSheet()} style={{ width: 40, height: 40, marginLeft: 1, alignItems: "center", justifyContent: "center" }}>{sheet ? <ActivityIndicator size="small" color={t.fg} /> : <Download size={22} color={t.fg} />}</Pressable> : null}
              </View>
            ) : null;
            const body = (
              <>
                {l.pics?.length || l.clip || l.docs?.length ? (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {l.clip ? <View style={{ width: 64, height: 64, borderRadius: 12, backgroundColor: t.input, borderWidth: t.edge, borderColor: t.line, alignItems: "center", justifyContent: "center", padding: 4 }}><Film size={20} color={t.fg} /><Text numberOfLines={1} style={{ color: t.fg, fontSize: 11 }}>{l.clip}</Text></View> : null}
                    {l.pics?.map((p) => <Pressable key={p.id} accessibilityLabel={`Open ${p.label}`} onPress={() => setViewing({ kind: "picture", uri: fileOf(p), headers, name: p.label })} style={{ width: 64, height: 64, borderRadius: 12, overflow: "hidden", backgroundColor: t.input, borderWidth: t.edge, borderColor: t.line }}><Image source={picSource(p)} contentFit="cover" style={{ width: "100%", height: "100%" }} /></Pressable>)}
                    {l.docs?.map((n, k) => docTile(n, `${n}-${k}`))}
                  </View>
                ) : null}
                {l.text ? <Text selectable style={{ color: t.fg, fontSize: 17, lineHeight: 24 }}>{l.text}</Text> : null}
              </>
            );
            if (l.role === "me") return <View key={i} style={{ alignSelf: "flex-end", maxWidth: "86%", backgroundColor: t.card, borderRadius: 18, padding: 12, borderWidth: 1, borderColor: t.line, gap: 8 }}>{body}</View>;
            return (
              <View key={i} style={{ gap: 10 }} onLayout={s && l.take ? (e) => { clipAt.current[s.id] = e.nativeEvent.layout.y; } : undefined}>
                {body}
                {s && l.take && film && s.draft?.id === l.take ? <SceneDraft film={film.id} scene={s} id={l.take} ratio={ratio} locked={locked} inspect={s.inspect ? inspect(s) : null} label={priced("Film it", [s])} onOpen={(uri, name) => setViewing({ kind: "picture", uri, headers, name })} onFilm={() => shoot([s])} />
                  : s && l.take && film ? <SceneClip key={l.take} film={film.id} scene={s} take={l.take} ratio={ratio} locked={locked} inspect={s.inspect && s.take === l.take && !s.draft ? inspect(s) : null} onSave={() => void tell({ action: "save", scene: s.id, take: l.take })} onSend={() => void tell({ action: "send", scene: s.id, take: l.take })} /> : null}
              </View>
            );
          })}
          {busy ? <View accessibilityRole="progressbar" style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><ActivityIndicator size="small" color={t.muted} /><Muted>{busy}</Muted></View> : null}
        </ScrollView>

        <View style={{ paddingHorizontal: 18, paddingBottom: kb > 0 ? 10 : Math.max(14, insets.bottom), backgroundColor: t.bg, gap: 10 }}>
          <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: -28, height: 28 }}><Svg width="100%" height="28"><Defs><LinearGradient id="previs-fade" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={t.bg} stopOpacity="0" /><Stop offset="1" stopColor={t.bg} stopOpacity="1" /></LinearGradient></Defs><Rect width="100%" height="28" fill="url(#previs-fade)" /></Svg></View>
          {error ? <Text accessibilityRole="alert" style={{ color: t.danger, fontSize: 14 }}>{error}</Text> : null}
          {film?.working && !sending ? <View style={{ flexDirection: "row" }}>{pill("Stop", () => void tell({ action: "stop" }))}</View>
            : !busy && (film?.paused || waiting.length > 1 || film?.replies.length) ? <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 10 }}>{film?.paused ? pill("Carry on", () => void tell({ action: "resume" })) : null}{waiting.length > 1 ? pill(priced(`Film all ${waiting.length} scenes`, waiting), () => shoot(waiting)) : null}{film?.replies.map((r) => pill(r, () => void talk(r)))}</ScrollView> : null}
          <View style={{ gap: 8, paddingTop: 14, paddingRight: 14, paddingBottom: 12, paddingLeft: 18, borderWidth: 1, borderColor: t.line2, borderRadius: 26, backgroundColor: t.box }}>
            {picked.length || clip || docs.length || uploading ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, alignItems: "center" }}>
                {uploading ? <View style={{ width: 80, height: 80, borderRadius: 14, borderWidth: 1, borderColor: t.line2, backgroundColor: t.input, alignItems: "center", justifyContent: "center", gap: 6 }}><ActivityIndicator size="small" color={t.fg} /><Text style={{ color: t.muted, fontSize: 13 }}>{percent != null && percent > 0 && percent < 1 ? `${Math.round(percent * 100)}%` : "Adding…"}</Text></View> : null}
                {clip ? <AttachTile label={clip.name} uri={headers ? `${API_URL}/api/generations/${clip.id}/thumb` : null} headers={headers} onRemove={() => setClip(null)} onOpen={() => setViewing({ kind: "video", uri: `${API_URL}/api/generations/${clip.id}/file`, headers, name: clip.name })}><View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}><Play size={20} color={t.fg} fill={t.fg} /></View></AttachTile> : null}
                {docs.map((d, k) => <AttachTile key={`${d.name}-${k}`} label={d.name} onRemove={() => setDocs((c) => c.filter((_, n) => n !== k))} onOpen={() => setViewing({ kind: "text", uri: "", name: d.name, text: d.text })}><View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><FileText size={26} color={t.muted} /></View></AttachTile>)}
                {picked.map((p) => <AttachTile key={p.id} label={p.label} uri={headers ? thumbOf(p) : null} headers={headers} onRemove={() => setPicked((c) => c.filter((x) => x.id !== p.id))} onOpen={() => setViewing({ kind: "picture", uri: fileOf(p), headers, name: p.label })} />)}
              </ScrollView>
            ) : null}
            <TextInput value={text} onChangeText={setText} multiline accessibilityLabel="Message box" placeholder={film ? "Reply…" : "Describe your film…"} placeholderTextColor={t.placeholder} style={{ color: t.fg, fontSize: 15, lineHeight: 22, paddingVertical: 4, minHeight: 52, maxHeight: 120, textAlignVertical: "top" }} />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <RoundBtn label="Add a file" onMenu={(src) => { if (!uploading) void addFile(src); }}>{uploading ? <ActivityIndicator size="small" color={t.fg} /> : <Plus size={18} color={t.fg} />}</RoundBtn>
              <RoundBtn label={mic.listening ? "Stop voice input" : "Voice input"} on={mic.listening} onPress={() => void mic.toggle()}><Mic size={16} color={t.fg} /></RoundBtn>
              <RoundBtn label={`Ingredients${picked.length ? ` (${picked.length})` : ""}`} onPress={() => setPicking(true)}><Layers size={17} color={t.fg} /></RoundBtn>
              {cards ? (
                <MenuPick disabled={locked} options={GPUS.map((g) => ({ id: g.id, label: g.name }))} value={chosenGpu} onChange={(v) => { if (locked) return; const g = readGpu(v); setGpu(g); if (film) void tell({ action: "set", gpu: g }); }}>
                  <View accessibilityLabel={`Graphics card: ${gpuName(chosenGpu)}`} style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><Cpu size={17} color={t.fg} /></View>
                </MenuPick>
              ) : null}
              <MenuPick disabled={locked} options={PREVIS_ASPECTS.map((x) => ({ id: x, label: x }))} value={film?.aspect ?? aspect} onChange={(v) => { if (locked) return; if (film) void tell({ action: "set", aspect: v }); else setAspect(v as PrevisAspect); }}>
                <View accessibilityLabel="Aspect ratio" style={chip}><Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>{film?.aspect ?? aspect}</Text><ChevronDown size={13} color={t.muted} /></View>
              </MenuPick>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ gap: 6, alignItems: "center" }}>
                <MenuPick disabled={locked} options={PREVIS_MODELS.filter((m) => !m.cards || four || m.id === (film?.model ?? model)).map((m) => ({ id: m.id, label: m.name }))} value={film?.model ?? model} onChange={(v) => { if (locked) return; const id: PrevisId = v === "2" ? "2" : "1"; setModel(id); if (film) void tell({ action: "set", model: id }); }}>
                  <View accessibilityLabel="Model" style={chip}><Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>{previsName(film?.model ?? model)}</Text><ChevronDown size={13} color={t.muted} /></View>
                </MenuPick>
                <AgentPairView label={name} on={who.on} onSwitch={() => who.setOn(!who.on)} chip={(look) => <MenuPick disabled={locked} options={WRITERS.map((w) => ({ id: w.id, label: w.name }))} value={writer} onChange={(v) => { if (locked) return; const w: Writer = v === "midas" ? "midas" : "atlas"; who.pick(w); if (film) void tell({ action: "set", writer: w }); }}>{look}</MenuPick>} />
              </ScrollView>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Send" disabled={!can} onPress={() => void talk(text)} style={{ marginTop: 2, height: 46, borderRadius: 23, backgroundColor: can ? t.accent : t.disabled, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}>
              <Text style={{ color: can ? t.onAccent : t.muted2, fontSize: 16, fontWeight: "600" }}>Send</Text><ArrowUp size={17} color={can ? t.onAccent : t.muted2} />
            </Pressable>
          </View>
        </View>
      </View>

      {panel ? (
        <>
          <Pressable accessibilityLabel="Close" onPress={() => setPanel(null)} style={{ position: "absolute", top: insets.top + 58, left: 0, right: 0, bottom: 0, zIndex: 4 }} />
          <View style={{ position: "absolute", zIndex: 5, top: insets.top + 66, right: 12, width: Math.min(400, vw() - 24), maxHeight: vh() * 0.6, borderRadius: 20, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, overflow: "hidden", shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } }}>
            <ScrollView contentContainerStyle={{ padding: 14, gap: panel === "help" ? 12 : 2 }}>
              {panel === "help" ? HELP.map((h, i) => <View key={h} style={{ flexDirection: "row", gap: 10 }}><Text style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>{`${i + 1}.`}</Text><Text style={{ flex: 1, color: t.fg, fontSize: 15, lineHeight: 21 }}>{h}</Text></View>)
                : films === null ? <ActivityIndicator color={t.muted} />
                : films.length ? films.map((f) => (
                  <View key={f.id} style={{ flexDirection: "row", alignItems: "center" }}>
                    <Pressable onPress={() => void open(f.id)} style={{ flex: 1, gap: 2, paddingVertical: 10 }}><Text numberOfLines={1} style={{ color: t.fg, fontSize: 16, fontWeight: "600" }}>{f.name}</Text><Text style={{ color: t.muted, fontSize: 14 }}>{`${f.built} of ${f.scenes} scenes built`}</Text></Pressable>
                    <Pressable accessibilityLabel={`Delete ${f.name}`} onPress={() => remove(f)} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Trash2 size={16} color={t.muted} /></Pressable>
                  </View>
                )) : <Muted>No chats yet.</Muted>}
            </ScrollView>
          </View>
        </>
      ) : null}

      <VideoRefsSheet open={picking} onClose={() => setPicking(false)} title="Ingredients" pictureTabsOnly projectId={projectId} pics={picked} onPics={(l) => setPicked(l.slice(0, MAX_PICS))} picMax={MAX_PICS} clips={[]} onClips={() => {}} clipMax={0} sounds={[]} onSounds={() => {}} soundMax={0} />
      {film && opened ? <InspectSheet film={film} scene={opened} atlas={who.writer === "atlas" && who.on} onBack={() => setInside("")} onFilm={(f) => { setInside(""); show(f); }} /> : null}
      <AttachmentViewer item={viewing} onClose={() => setViewing(null)} />
      {sheetSource ? (
        <View pointerEvents="none" style={{ position: "absolute", width: 1, height: 1, opacity: 0 }}>
          <WebPage source={sheetSource} onMessage={(e) => { setSheet(null); try { const m = JSON.parse(e.nativeEvent.data) as { data?: string }; if (m.data) { void save(api, { data: m.data, name: `${fileName(film?.name ?? "film")}-storyboard.jpg` }); return; } } catch { /* reported below */ } setError("The storyboard could not be saved. Please try again."); }} />
        </View>
      ) : null}
    </View>
  );
}
