import { useDraftList, useDraftOne, useDraftText } from "@/lib/draft";
import { AttachTile } from "@/components/AttachTile";
import { takeHandoff, type Carried } from "@/lib/handoff";
import { useFreshKeptLinks, withFreshLinks } from "@/lib/pick-refresh";
import { AgentBall } from "@/components/NavIcons";
import { useFloatingAtlas } from "@/lib/atlas/float";
import { Alert } from "@/components/AppAlert";
import { ArrowRight, ChevronDown, Clapperboard, Film, Image as ImageIcon, Layers, Plus, Sun, Video, Volume2, VolumeX, X, ZoomIn , Music, Settings } from "lucide-react-native";
import * as VideoThumbnails from "expo-video-thumbnails";
import { RelightPanel, UpscalePanel, type RelightRun } from "@/components/tools/Panels";
import { VideoEditorView } from "@/components/VideoEditorView";
import type { Recipe } from "@/lib/tools/recipe";
import type { ReactNode } from "react";
import { useEffect, useRef, useState, useCallback } from "react";
import { ActivityIndicator, Pressable, ScrollView, View , Modal } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { VideoModelPicker } from "@/components/VideoModelPicker";
import { MenuPick } from "@/components/MenuPick";
import { LoopClip } from "@/components/LoopClip";
import { AtlasPanel } from "@/components/AtlasPanel";
import { getAgentChoice, useAtlasHost, type ControlPatch } from "@/lib/atlas/store";
import { toolLines } from "@/lib/atlas/tools";
import { Page } from "@/components/Shell";
import { RenderDetails, ratioOf } from "@/components/RenderDetails";
import { Chip, Muted, Sheet, Tile } from "@/components/kit";
import { ApiError, errText, useApi } from "@/lib/api";
import { AttachmentViewer, type Viewed } from "@/components/AttachmentViewer";
import { useRenders } from "@/lib/hooks";
import { usePickPictureFrom } from "@/lib/pick-upload";
import { MentionMenu } from "@/components/MentionMenu";
import { resolveMentions } from "@/lib/mentions";
import { useSession } from "@/lib/session";
import type { Render } from "@/lib/types";
import { setGates } from "@/lib/model-gates";
import { DEFAULT_VIDEO_MODEL, pickerModels, capsFor, isLive, routeIdOf, videoModelById, videoPrice, workflowFor } from "@/lib/video-models";
import { VideoRefsSheet, type ClipPick, type PicPick, type SoundPick } from "@/components/VideoRefsSheet";
import { AgentMenu } from "@/components/AgentMenu";
import { PlusMenu } from "@/components/PlusMenu";
import type { Source } from "@/lib/device-pick";
import { VideoSettingsSheet } from "@/components/VideoSettingsSheet";
import { PLAN_NAME, useAccess } from "@/lib/use-access";
import { videoTierFor } from "@/lib/video-tier";
import { EcloneSheet } from "@/components/EcloneSheet";
import { ShotMapSheet, type ShotUse } from "@/components/ShotMapSheet";
import { fmtCredits } from "@/lib/credit-units";
import { ClipStill } from "@/components/ClipStill";
import { ScaleView } from "@/components/ScaleView";
import { API_URL } from "@/lib/config";
import { useTheme } from "@/theme";

type Pic = PicPick;
type Shot = { prompt: string; duration: number };

export default function VideoStudio() {
  const t = useTheme();
  const api = useApi();
  const [viewing, setViewing] = useState<Viewed | null>(null);
  async function openClip(id: string, label: string) { const src = await api.authSource(`/api/generations/${id}/file`); setViewing({ kind: "video", uri: src.uri, headers: src.headers as Record<string, string>, name: label }); }
  async function openSound(id: string, label: string) { const src = await api.authSource(`/api/audio/${id}/file`); setViewing({ kind: "audio", uri: src.uri, headers: src.headers as Record<string, string>, name: label }); }
  const router = useRouter();
  const pick = usePickPictureFrom();
  // The "+" beside the prompt box: the iPhone menu, then the picture joins the box the same way the Ingredients sheet adds one (a reference, or the start frame when the model has no references).
  const [plusBusy, setPlusBusy] = useState(false);
  async function addFromDevicePlus(src: Source) {
    setPlusBusy(true);
    try {
      const u = await pick(src, current?.id ?? null);
      if (!u) return;
      const item = { type: "upload" as const, id: u.id, label: u.name, url: u.imageUrl };
      if (mc) { setStart(item); return; }
      if (caps.refMax > 0 && !start) { setRefs((l) => [...l, item].slice(0, Math.max(caps.refMax, 1))); return; }
      if (m.startFrame) { setStart(item); return; }
      if (!caps.refMax) { setError(`${m.label} works from words only. Choose another model to use a picture.`); return; }
      setRefs((l) => [...l, item].slice(0, caps.refMax));
    } catch (e) { setError(errText(e)); } finally { setPlusBusy(false); }
  }
  const { current } = useSession();
  const { items, reload } = useRenders({ projectId: current?.id, kind: "video", limit: 20, enabled: !!current });
  const [mid, setMid] = useState(DEFAULT_VIDEO_MODEL);
  const midNow = useRef(mid);
  useEffect(() => { midNow.current = mid; }, [mid]);
  const VIDEO_MODELS = pickerModels(); // follows the switches: a model that is off is not listed, and gives way to the usual one
  const pm = VIDEO_MODELS.find((x) => x.id === mid) ?? videoModelById(DEFAULT_VIDEO_MODEL);
  const [motion, setMotion] = useState<"subject" | null>(null);
  const [mcEngine, setMcEngine] = useState<"kling3" | "kling26" | "genjutsu" | "eclone">("kling3");
  const [mcTier, setMcTier] = useState<"pro" | "std">("pro");
  const [mcOrient, setMcOrient] = useState<"video" | "image">("video");
  const [mcSound, setMcSound] = useState(true);
  const [mcScene, setMcScene] = useState(false);
  const [mcSceneFrom, setMcSceneFrom] = useState<"video" | "image">("video");
  const mc = motion === "subject";
  const m = mc ? videoModelById(mcEngine === "genjutsu" ? "genjutsu_motion" : `kling_mc_${mcEngine === "kling3" ? "3" : "26"}_${mcTier}`) : pm;
  const [config, setConfig] = useState<{ creditsOn?: boolean; paused?: boolean; direct?: string[] } | null>(null);
  useEffect(() => { api.get<{ creditsOn?: boolean; paused?: boolean; direct?: string[]; on?: string[]; off?: string[] }>("/api/video/config").then((c) => { setGates(c); setConfig(c); }).catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [ratio, setRatio] = useState("16:9");
  const [secs, setSecs] = useState(5);
  const [quality, setQuality] = useState<string>("");
  const [sound, setSound] = useState(true);
  const soundFor = useRef(""), soundSet = useRef(false);
  const [prompt, setPrompt] = useDraftText("video");
  const [caret, setCaret] = useState(1e6); // where the text cursor is, for the @names
  // Pictures, clips and sounds in the box are kept on the phone, so they are there after the app closes
  const [start, setStart] = useDraftOne<Pic>("video-start");
  const [end, setEnd] = useDraftOne<Pic>("video-end");
  const [refs, setRefs] = useDraftList<PicPick>("video-refs");
  const [vrefs, setVrefs] = useDraftList<ClipPick>("video-vrefs");
  const [arefs, setArefs] = useDraftList<SoundPick>("video-arefs");
  useFreshKeptLinks(api, refs, setRefs);
  useFreshKeptLinks(api, vrefs, setVrefs);
  useFreshKeptLinks(api, start ? [start] : [], (fn) => setStart((c) => (c ? fn([c])[0] ?? null : c)));
  useFreshKeptLinks(api, end ? [end] : [], (fn) => setEnd((c) => (c ? fn([c])[0] ?? null : c)));
  const [seedLocked, setSeedLocked] = useState(false);
  const [seedText, setSeedText] = useState("");
  const [negative, setNegative] = useState("");
  const [creative, setCreative] = useState<number | null>(null);
  const [shots, setShots] = useState<Shot[] | null>(null);
  const [rowW, setRowW] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  type Sheet = "" | "model" | "ratio" | "secs" | "quality" | "start" | "end" | "refs" | "settings" | "eclone";
  const [sheetKeep, setSheetKeep] = useDraftText("video-sheet"); // the open sheet is kept too
  const sheet = sheetKeep as Sheet;
  const setSheet = (v: Sheet | ((c: Sheet) => Sheet)) => setSheetKeep((c) => (typeof v === "function" ? v(c as Sheet) : v));
  const [open, setOpen] = useState<Render | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [atlasOpen, setAtlasOpen] = useState(false);
  const [agentOn, setAgentOn] = useState(false);
  const [agentName, setAgentName] = useState(getAgentChoice().agent); // the chosen agent (Atlas or one of yours); the chip shows its name and opens the agent menu
  const [agentMenu, setAgentMenu] = useState(false);
  useFocusEffect(useCallback(() => { setAgentName(getAgentChoice().agent); const k = setTimeout(() => setAgentName(getAgentChoice().agent), 400); return () => clearTimeout(k); }, [])); // pick up a choice made on the Agents page
  useFloatingAtlas(agentOn && !atlasOpen, () => setAtlasOpen(true));
  const [motionMenu, setMotionMenu] = useState(false);
  const [shotOpen, setShotOpen] = useState(false);
  const { shotmap: shotParam, name: shotName, prompt: carried, tool: toolParam, previs: filmParam } = useLocalSearchParams<{ shotmap?: string; name?: string; prompt?: string; tool?: string; previs?: string }>();
  useEffect(() => { if (toolParam) setSelected(toolParam); }, [toolParam]);
  useEffect(() => { if (carried) setPrompt(carried); }, [carried, setPrompt]);
  // Work sent on from another screen: a picture to bring to life, or a prompt with the pictures and the clip it was written about.
  useFocusEffect(useCallback(() => {
    const h = takeHandoff("video");
    if (!h) return;
    setMotion(null); setEnd(null); setArefs([]); setVrefs([]); setStart(null); setRefs([]); setPrompt(h.prompt ?? "");
    const opens = h.start && videoModelById(midNow.current).startFrame ? h.start : null;
    const pics = [...(h.start && !opens ? [h.start] : []), ...(h.pictures ?? [])];
    if (h.start) setRatio("auto"); // the video keeps the picture's shape
    void withFreshLinks(api, [...(opens ? [opens] : []), ...pics, ...(h.clip ? [{ type: "render" as const, id: h.clip.id, label: h.clip.label } as Carried] : [])]).then((l) => {
      const url = (id: string) => l.find((x) => x.id === id)?.url ?? "";
      if (opens) setStart({ type: opens.type, id: opens.id, label: opens.label, url: url(opens.id) });
      if (pics.length) setRefs(pics.map((p) => ({ type: p.type, id: p.id, label: p.label, url: url(p.id) })));
      if (h.clip) setVrefs([{ type: "render", id: h.clip.id, label: h.clip.label, url: url(h.clip.id), sec: null }]);
    });
  }, [api])); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (shotParam) setShotOpen(true); }, [shotParam]);
  const [film, setFilm] = useState<string | null>(null); // the bell opens a Previs film
  useEffect(() => { if (!filmParam) return; setFilm(String(filmParam)); setShotOpen(true); router.setParams({ previs: undefined }); }, [filmParam, router]);
  const { below } = useAccess();
  const qLabel = (q: string) => { const need = videoTierFor(m, q); return below(need) ? `${q} · ${PLAN_NAME[need]}` : q; };
  const [finaling, setFinaling] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const caps = capsFor(m, workflowFor(m, !!start, refs.length > 0 || vrefs.length > 0 || arefs.length > 0));
  const live = isLive(m);

  useEffect(() => {
    if (caps.ratios.length && ratio !== "auto" && !caps.ratios.includes(ratio)) setRatio(caps.defaultRatio || caps.ratios[0]);
    if (caps.durations.length && !caps.durations.includes(secs)) setSecs(caps.defaultDuration);
    setQuality(caps.qualities.length ? (caps.qualities.includes(quality) ? quality : caps.defaultQuality) : "");
    // The person's own sound choice stays when they only add or remove a picture; a new model starts with its own default (unless Atlas set both together).
    if (soundFor.current !== m.id) { if (!soundSet.current) setSound(caps.audioDefault); soundFor.current = m.id; }
    soundSet.current = false;
    if (!caps.endFrame) setEnd(null);
    if (!caps.seed) { setSeedLocked(false); setSeedText(""); }
    if (caps.negativePrompt == null) setNegative("");
    if (!caps.cfgScale) setCreative(null);
    if (!m.startFrame) setStart(null);
    if (!caps.multiShot) setShots(null);
  }, [m.id, !!start, refs.length > 0, vrefs.length > 0, arefs.length > 0, config]); // eslint-disable-line react-hooks/exhaustive-deps
  // A Motion picture and clip are for Motion only: leaving it empties them, as entering it does.
  const leaveMotion = () => { setMotion(null); setStart(null); setVrefs([]); };
  const durations = caps.durations;
  const route = config?.direct?.includes(routeIdOf(m)) ? "direct" : "higgsfield";
  const shotList = caps.multiShot && shots?.length ? shots : null;
  const shotSum = shotList ? shotList.reduce((a, x) => a + x.duration, 0) : 0;
  const shotsBad = !!shotList && (shotList.some((x) => !x.prompt.trim()) || !caps.durations.includes(shotSum));
  const clipSec = vrefs[0]?.sec ?? null;
  // The makers that bill reference clips bill them by their length, so the price on the button counts them too.
  const clipSeconds = !mc && vrefs.length && vrefs.every((v) => v.sec != null) ? vrefs.reduce((a, v) => a + Math.ceil(v.sec as number), 0) : undefined;
  const priceSeconds = mc ? (clipSec != null ? Math.min(Math.ceil(clipSec), 30) : null) : shotList ? shotSum : secs;
  const seedNumber = seedText.trim() === "" ? undefined : Number(seedText);
  const seedBad = seedLocked && !!caps.seed && seedNumber != null && (!Number.isInteger(seedNumber) || seedNumber < caps.seed.min || seedNumber > caps.seed.max);
  const price = live && config?.creditsOn && priceSeconds != null ? videoPrice(m, caps.qualities.length ? quality : undefined, priceSeconds, mc ? false : (caps.soundAlways ? true : caps.audio ? sound : false), route, clipSeconds) : null;
  // The new models: how many references are in the box.
  const isRef = refs.length + vrefs.length + arefs.length > 0;
  const counts = mc || !m.gate || !isRef ? "" : ([["Images", refs.length, caps.refMax], ["Clips", vrefs.length, caps.refVideoMax], ["Sounds", arefs.length, caps.refAudioMax]] as [string, number, number][]).filter(([, n, max]) => n > 0 || max > 0).map(([k, n, max]) => `${k} ${n} of ${max}`).join(" · ");
  const motionReady = !mc || (!!start && vrefs.length === 1);
  const canGo = (!!prompt.trim() || (live && !caps.promptRequired)) && motionReady && !shotsBad && !seedBad;
  const settingsInUse = seedLocked || !!negative.trim() || creative != null || !!shotList;
  const shown = items.find((r) => r.id === selected) ?? null;
  // The web's video tools (Relight, Upscale) work on the finished clip in the preview.
  const toolVid = shown && shown.kind === "video" && shown.status === "completed" && shown.imageUrl ? shown : null;
  const [panel, setPanel] = useState<"" | "light" | "up" | "edit">("");
  const [still, setStill] = useState("");
  const [toolBusy, setToolBusy] = useState(false), [toolErr, setToolErr] = useState("");
  useEffect(() => {
    setStill("");
    if (!toolVid || panel !== "light") return;
    let live = true;
    VideoThumbnails.getThumbnailAsync(toolVid.imageUrl!, { time: 500, quality: 0.8 }).then((r) => { if (live) setStill(r.uri); }).catch(() => {});
    return () => { live = false; };
  }, [toolVid?.id, panel === "light"]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!toolVid) setPanel(""); }, [toolVid]);
  const relightModel = videoModelById("seedance_2_5");
  const relightUnit = (tier: string) => (config?.creditsOn && toolVid ? videoPrice(relightModel, tier, Math.max(1, Math.ceil(toolVid.durationSec ?? 5)), true, (config?.direct ?? []).includes(relightModel.id) ? "direct" : "higgsfield") : null);
  async function runRelight(r: RelightRun, confirm = false): Promise<void> {
    if (!toolVid || toolBusy) return;
    setToolBusy(true); setToolErr("");
    try {
      const d = await api.post<{ id?: string }>("/api/video/edit", { sourceId: toolVid.id, mode: "edit", recipe: { tool: "light", lights: r.lights, note: r.note } satisfies Recipe, resolution: r.tier, audio: true, confirm: confirm || undefined });
      if (d?.id) setSelected(d.id);
      setPanel(""); reload();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && e.data?.needsConfirm) { setToolBusy(false); Alert.alert(`This costs ${fmtCredits(Number(e.data.cost ?? 0))} credits`, "Start it?", [{ text: "Cancel", style: "cancel" }, { text: "Start", onPress: () => void runRelight(r, true) }]); return; }
      setToolErr(errText(e));
    } finally { setToolBusy(false); }
  }

  // Pending videos are finished by asking their status route (the list does not finish videos).
  const pendingIds = items.filter((r) => r.status === "pending").map((r) => r.id).join(",");
  useEffect(() => {
    if (!pendingIds) return;
    const run = () => Promise.all(pendingIds.split(",").map((id) => api.get(`/api/generations/${id}/status`).catch(() => null))).then(() => reload()); // one look at the list for all of them
    run(); const iv = setInterval(run, 6000); return () => clearInterval(iv);
  }, [pendingIds, api, reload]);

  async function generate(confirm = false) {
    setError("");
    if (!current) { setError("Create a project on the Dashboard first."); return; }
    if (!live) { setError(`${m.label} is not connected yet.`); return; }
    if (config?.paused) { setError("Video generation is paused right now. Please try again later."); return; }
    if (caps.promptRequired && !prompt.trim()) { setError("Describe the clip first."); return; }
    if (seedBad) { setError(`The seed must be a whole number from ${caps.seed!.min.toLocaleString("en-US")} to ${caps.seed!.max.toLocaleString("en-US")}.`); return; }
    if (mc && mcEngine === "eclone") { setError("Eclone edits a video you made. Use its panel."); return; }
    setBusy(true);
    try {
      // @names in the prompt attach the named pictures and clips as references.
      const named = mc ? { pics: [], clips: [] } as Awaited<ReturnType<typeof resolveMentions>> : await resolveMentions(api, prompt);
      if (named.error) { setError(named.error); return; }
      const namedPics = named.pics.filter((n) => !refs.some((x) => x.id === n.id));
      const namedClips = named.clips.filter((n) => !vrefs.some((x) => x.id === n.id));
      const r = await api.post<{ id: string; seedNote?: string }>("/api/video", {
        prompt: prompt.trim(), model: m.id, duration: shotList ? shotSum : secs, shots: shotList ?? undefined, projectId: current?.id,
        resolution: caps.qualities.length ? quality : undefined, aspectRatio: caps.ratios.length ? ratio : undefined, audio: caps.audio ? sound : undefined,
        ...(caps.seed && seedLocked ? { lockSeed: true, ...(seedNumber != null ? { seed: seedNumber } : {}) } : {}),
        negativePrompt: caps.negativePrompt != null && negative.trim() ? negative.trim() : undefined, cfgScale: caps.cfgScale && creative != null ? creative : undefined,
        start: start ? { type: start.type, id: start.id } : undefined, end: end ? { type: end.type, id: end.id } : undefined,
        refs: refs.length || namedPics.length ? [...refs.map((x) => ({ type: x.type, id: x.id })), ...namedPics] : undefined, videoRefs: vrefs.length || namedClips.length ? [...vrefs.map((v) => ({ id: v.id })), ...namedClips] : undefined, audioRefs: arefs.length ? arefs.map((a) => ({ id: a.id })) : undefined,
        motion: mc ? { orientation: mcOrient, keepSound: mcSound, background: mcScene ? mcSceneFrom : undefined } : undefined, confirm: confirm || undefined,
      });
      setSelected(r.id); setPrompt(""); if (r.seedNote) setError(r.seedNote); reload();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && e.data?.needsConfirm) {
        const cost = typeof e.data.cost === "number" ? ` ${fmtCredits(e.data.cost as number)} credits` : "";
        Alert.alert("Confirm", `This video costs${cost || " more than usual"}. Start it?`, [{ text: "Cancel", style: "cancel" }, { text: "Start video", onPress: () => generate(true) }]);
      } else setError(errText(e));
    } finally { setBusy(false); }
  }
  async function makeFinal(g: Render, resolution: "1080p" | "4k" = "1080p") {
    setError(""); setFinaling(g.id);
    try {
      let confirm = false;
      for (;;) {
        try { const d = await api.post<{ id: string }>("/api/video/draft", { draftId: g.id, confirm: confirm || undefined, resolution }); setSelected(d.id); reload(); return; }
        catch (e) {
          if (e instanceof ApiError && e.status === 409 && e.data?.needsConfirm && !confirm) {
            const ok = await new Promise<boolean>((res) => Alert.alert("Confirm", `The final ${resolution === "4k" ? "4K" : "1080p"} video costs ${fmtCredits(Number(e.data?.cost ?? 0))} credits. Start it?`, [{ text: "Cancel", style: "cancel", onPress: () => res(false) }, { text: "Start final video", onPress: () => res(true) }]));
            if (!ok) return; confirm = true; continue;
          }
          throw e;
        }
      }
    } catch (e) { setError(errText(e)); } finally { setFinaling(null); }
  }
  async function cancelVideo(g: Render) {
    setCancelling(g.id); setError("");
    try { await api.post(`/api/generations/${g.id}/cancel`); reload(); } catch (e) { setError(errText(e)); } finally { setCancelling(null); }
  }
  const genRef = useRef<() => void>(() => {});
  genRef.current = () => { void generate(); };
  useAtlasHost({
    page: "video",
    context: () => ({
      prompt, ratio, qty: 1, model: m.label, ingredients: start ? 1 : 0,
      settings: [`Length: ${secs} s`, caps.qualities.length ? `Quality: ${quality}` : "Quality: fixed for this model", caps.soundAlways ? "Sound: always included" : caps.audio ? `Sound: ${sound ? "on" : "off"}` : "Sound: not available for this model", `Agent: Atlas (${agentOn ? "on" : "off"})`],
      screen: [busy ? "A video is being made." : shown?.status === "completed" ? "The preview shows a finished clip." : "The preview is empty.", start ? "A start frame is attached." : "No start frame is attached."],
      tools: toolLines([
        { id: "shotmap", label: "ShotMap", does: "Opens ShotMap, the 3D camera planner: build a rough set, direct the camera (keyframes or moves) and make a guide clip Seedance 2.5 follows. The person builds the scene there; you can help inside it.", ready: true },
        { id: "relight_video", label: "Relight the clip", does: "Opens the Relight panel for the clip in the preview: place lights and change how it is lit. The person sets the lights and presses Make.", ready: !!toolVid, reason: "no finished clip is in the preview" },
        { id: "editor", label: "Open the video editor", does: "Opens the timeline editor on the clip: cut, trim, split, titles, grade, mix sound, export an MP4 to the Library.", ready: !!toolVid, reason: "no finished clip is in the preview" },
        { id: "upscale_video", label: "Upscale the clip", does: "Opens the Upscale panel: a sharper 1080p or 4K copy of the clip (uses credits).", ready: !!toolVid, reason: "no finished clip is in the preview" },
        { id: "show_clip", label: "Show a clip", params: "id: one of the recent clip ids on screen", does: "Puts an earlier clip from under the preview into the preview, so the tools work on it.", ready: items.length > 0, reason: "there are no clips yet" },
        { id: "use_clip_as_reference", label: "Use clip as reference", does: "Adds the clip in the preview to the prompt box as a reference clip (the model follows its motion or look).", ready: shown?.status === "completed" && shown.kind === "video" && caps.refVideoMax > 0 && vrefs.length < caps.refVideoMax && !vrefs.some((v) => v.id === shown.id), reason: !shown || shown.kind !== "video" ? "no finished clip is in the preview" : caps.refVideoMax > 0 ? "the clip is already a reference or the limit is reached" : `${m.label} takes no reference clips` },
        { id: "multi_shot", label: "Multi-shot", params: `shots: a list of {prompt, duration} (up to ${caps.multiShot?.max ?? 6} shots, 1 to 15 s each), or an empty list to switch it off`, does: "Turns on Multi-shot: one clip made of several shots with their own prompts and lengths, under the prompt box.", ready: !!caps.multiShot, reason: `${m.label} has no multi-shot` },
        { id: "leave_out", label: "Leave out", params: "text: what should not appear (empty to clear)", does: "Sets the 'Leave out' (negative prompt) in the settings gear.", ready: caps.negativePrompt != null && !mc, reason: `${m.label} has no leave-out box` },
        { id: "clear_attachments", label: "Clear attachments", does: "Takes the start frame, end frame, reference pictures, clips and sounds out of the box.", ready: !!(start || end || refs.length || vrefs.length || arefs.length), reason: "nothing is attached" },
      ]),      pictures: [...(start ? [{ type: start.type, id: start.id, role: "start frame", url: start.url }] : []), ...(end ? [{ type: end.type, id: end.id, role: "end frame", url: end.url }] : []), ...refs.map((r, i) => ({ type: r.type, id: r.id, role: mc ? "subject picture" : `reference ${i + 1}`, url: r.url }))],
      videos: [...vrefs.map((x, i) => ({ id: x.id, label: x.label, role: mc ? "motion clip" : `reference clip ${i + 1}` })), ...(shown && shown.kind === "video" && shown.status === "completed" && !vrefs.some((x) => x.id === shown.id) ? [{ id: shown.id, label: shown.prompt.slice(0, 50), role: "shown in the preview" }] : [])],
    }),
    setPrompt,
    generate: async (o) => { if (o.prompt) setPrompt(o.prompt); await new Promise((r) => setTimeout(r, 200)); genRef.current(); return ""; },
    runTool: (id, p) => {
      if (id === "clear_attachments") { setStart(null); setEnd(null); setRefs([]); setVrefs([]); setArefs([]); return ""; }
      if (id === "shotmap") { if (below("growth")) { router.push("/settings"); return "ShotMap needs the Growth plan."; } setShotOpen(true); return ""; }
      if (id === "relight_video") { if (!toolVid) return "There is no finished clip in the preview."; setAtlasOpen(false); setToolErr(""); setPanel("light"); return ""; }
      if (id === "editor") { if (!toolVid) return "There is no finished clip in the preview."; setAtlasOpen(false); setPanel("edit"); return ""; }
      if (id === "upscale_video") { if (!toolVid) return "There is no finished clip in the preview."; setAtlasOpen(false); setPanel("up"); return ""; }
      if (id === "show_clip") { const hit = items.find((g) => g.id === (typeof p.id === "string" ? p.id : "") && g.status === "completed"); if (!hit) return "I couldn't find that clip."; setSelected(hit.id); return ""; }
      if (id === "use_clip_as_reference") {
        if (!shown || shown.kind !== "video" || shown.status !== "completed") return "There is no finished clip in the preview.";
        if (!caps.refVideoMax) return `${m.label} takes no reference clips.`;
        if (vrefs.length >= caps.refVideoMax) return `The box already holds ${caps.refVideoMax} clips.`;
        setVrefs((l) => [...l, { type: "render", id: shown.id, label: shown.prompt.slice(0, 40) || "Video", url: shown.imageUrl ?? "", sec: shown.durationSec }]); return "";
      }
      if (id === "multi_shot") {
        if (!caps.multiShot) return `${m.label} has no multi-shot.`;
        const raw = Array.isArray(p.shots) ? (p.shots as { prompt?: unknown; duration?: unknown }[]) : [];
        if (!raw.length) { setShots(null); return ""; }
        const mx = caps.multiShot.max ?? 6, lo = caps.multiShot.minSec ?? 1, hi = caps.multiShot.maxSec ?? 15;
        setShots(raw.slice(0, mx).map((x) => ({ prompt: String(x.prompt ?? "").slice(0, caps.multiShot?.promptMax ?? 512), duration: Math.min(hi, Math.max(lo, Math.round(Number(x.duration) || 3))) }))); return "";
      }
      if (id === "leave_out") { if (caps.negativePrompt == null) return `${m.label} has no leave-out box.`; setNegative(String(p.text ?? "").slice(0, 500)); return ""; }
      return "That tool isn't on this screen.";
    },
    useFrame: async (f, as) => {
      if (as === "ingredient") return "Video Studio on the phone takes a frame as the start frame. Use that button.";
      if (!m.startFrame) return `${m.label} has no start frame.`;
      try { const r = await api.get<{ items: { id: string; name: string; imageUrl: string }[] }>("/api/uploads"); const u = (r.items ?? []).find((x) => x.id === f.id); if (!u) return "I couldn't find that frame in Assets."; setStart({ type: "upload", id: u.id, label: u.name, url: u.imageUrl }); return ""; } catch (e) { return errText(e); }
    },
    dom: () => [
      { name: "Aspect ratio", kind: "select", value: ratio, options: caps.ratios, run: (v) => setRatio(v ?? ratio) },
      { name: "Length", kind: "select", value: `${secs} s`, options: durations.map((d) => `${d} s`), run: (v) => setSecs(parseInt(v ?? "5", 10) || 5) },
      ...(caps.qualities.length ? [{ name: "Quality", kind: "select" as const, value: quality, options: caps.qualities, run: (v?: string) => setQuality(v ?? quality) }] : []),
      { name: "Model", kind: "select", value: m.label, options: VIDEO_MODELS.map((x) => x.label), run: (v) => { const hit = VIDEO_MODELS.find((x) => x.label === v); if (hit) setMid(hit.id); } },
      ...(caps.audio && !caps.soundAlways ? [{ name: "Sound", kind: "press" as const, state: sound, run: () => setSound((x) => !x) }] : []),
      ...(m.startFrame ? [{ name: "Start frame", kind: "press" as const, run: () => setSheet("start") }] : []),
      { name: "Describe the clip you imagine", kind: "field", value: prompt, run: (v) => setPrompt(v ?? "") },
    ],
    controls: {
      options: () => [
        `Models (id = name): ${VIDEO_MODELS.map((x) => `${x.id} = ${x.label}`).join("; ")}`,
        `Aspect ratios for the chosen model: ${caps.ratios.join(", ") || "follows the start frame"}. Now: ${ratio}`,
        `Length: ${caps.durations[0]} to ${caps.durations[caps.durations.length - 1]} seconds. Now: ${secs}`,
        `Quality: ${caps.qualities.length ? caps.qualities.join(", ") : "fixed for this model"}. Now: ${quality || "fixed"}`,
        `Sound: ${caps.soundAlways ? "always included" : caps.audio ? "can be on or off" : "not available"}. Now: ${sound ? "on" : "off"}`,
      ],
      apply: (p: ControlPatch) => {
        const set: string[] = [], refused: string[] = [];
        let cc = caps;
        if (p.model) { const hit = VIDEO_MODELS.find((x) => x.id === p.model!.trim().toLowerCase() || x.label.toLowerCase() === p.model!.trim().toLowerCase()); if (hit) { setMid(hit.id); cc = capsFor(hit, workflowFor(hit, !!start, refs.length > 0 || vrefs.length > 0 || arefs.length > 0)); set.push(`Model ${hit.label}`); } else refused.push(`The model "${p.model}" isn't in the list.`); }
        if (p.ratio) { if (cc.ratios.includes(p.ratio)) { setRatio(p.ratio); set.push(`Aspect ratio ${p.ratio}`); } else refused.push(`${p.ratio} isn't an aspect ratio this model makes.`); }
        if (p.duration != null) { const n = Math.round(p.duration); if (cc.durations.includes(n)) { setSecs(n); set.push(`Length ${n} s`); } else refused.push(`This model makes ${cc.durations[0]} to ${cc.durations[cc.durations.length - 1]} seconds.`); }
        if (p.quality) { if (cc.qualities.includes(p.quality)) { setQuality(p.quality); set.push(`Quality ${p.quality}`); } else refused.push(`${p.quality} quality isn't available for this model.`); }
        if (p.sound != null) { if (cc.audio && !cc.soundAlways) { soundSet.current = !!p.model; setSound(!!p.sound); set.push(`Sound ${p.sound ? "on" : "off"}`); } else refused.push("This model has no sound option."); }
        if (p.prompt) { setPrompt(p.prompt); set.push("Prompt"); }
        return { set, refused };
      },
    },
  });

  const chip = (label: string, opts: { icon?: ReactNode; chevron?: boolean; faded?: boolean; active?: boolean; grow?: boolean; prefix?: string; onPress?: () => void } = {}) => (
    <Pressable key={label} onPress={opts.onPress} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 3, height: 36, paddingHorizontal: 6, borderRadius: 18, borderWidth: 1, borderColor: opts.active ? t.accent : t.line2, backgroundColor: t.card, opacity: opts.faded ? 0.55 : 1, ...(opts.grow ? { flexGrow: 1, flexShrink: 0 } : null) }}>
      {opts.icon ? <View style={{ flexShrink: 0 }}>{opts.icon}</View> : null}
      <Text numberOfLines={1} style={{ color: t.fg, fontSize: 14, fontWeight: "500", flexShrink: 1 }}>{opts.prefix ? <Text style={{ color: t.muted }}>{opts.prefix}</Text> : null}{label}</Text>
      {opts.chevron ? <ChevronDown size={12} color={t.fg} /> : null}
    </Pressable>
  );

  // The web's stage: a dashed card the size of the clip's shape, with the history row under it once there are clips.
  const PW: [number, number][] = [[1, 215], [9 / 16, 134], [16 / 9, 304]];
  const wantR = shown ? ratioOf(shown) : (() => { const [a, b] = ratio.split(":").map(Number); return a && b ? a / b : 16 / 9; })();
  const stageW = PW.reduce((best, c) => (Math.abs(Math.log(c[0] / wantR)) < Math.abs(Math.log(best[0] / wantR)) ? c : best), PW[0])[1];
  const preview = (
    <View style={{ alignItems: "center", gap: 18, marginTop: -14 }}>
      <Text style={{ color: t.muted, fontSize: 15 }}>{shown ? "" : "Describe the clip you imagine."}</Text>
      <Pressable disabled={shown?.status !== "completed"} onPress={() => shown && setOpen(shown)} style={{ width: stageW, aspectRatio: shown ? ratioOf(shown) : 16 / 9, borderRadius: 20, overflow: "hidden", borderWidth: 1, borderStyle: shown ? "solid" : "dashed", borderColor: t.line2, backgroundColor: t.card, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOpacity: t.mode === "dark" ? 0.5 : 0.12, shadowRadius: 30, shadowOffset: { width: 0, height: 18 } }}>
        {shown?.status === "pending" ? <View style={{ alignItems: "center", gap: 10 }}><ActivityIndicator color={t.accent} /><Text style={{ color: t.muted, fontSize: 13 }}>{shown.queued ? "Queued" : "Making your video..."}</Text></View> :
          shown?.status === "failed" ? <Text style={{ color: t.danger, padding: 16, textAlign: "center", fontSize: 13 }}>{shown.error ?? "This one did not finish."}</Text> :
          shown ? <View style={{ alignItems: "center", gap: 8 }}><Clapperboard size={30} color={t.fg} strokeWidth={1.4} /><Text style={{ color: t.fg, fontSize: 13 }}>Tap to watch</Text></View> :
          <View style={{ alignItems: "center", gap: 8, paddingHorizontal: 4 }}><Clapperboard size={30} color={t.muted} strokeWidth={1.4} /><Text style={{ color: t.muted, fontSize: 13, textAlign: "center" }}>Your video appears here</Text></View>}
      </Pressable>
      {shown?.status === "pending" ? <Pressable disabled={cancelling === shown.id} onPress={() => cancelVideo(shown)} style={{ height: 34, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>Cancel</Text></Pressable> : null}
      {shown?.status === "completed" && shown.draft && shown.draftOver && !shown.finalMade ? <Text style={{ color: t.muted, fontSize: 14 }}>Draft expired</Text> : null}
      {shown?.status === "completed" && shown.draft && !shown.draftOver && !shown.finalMade ? (
        <View style={{ flexDirection: "row", gap: 8 }}>
          {(["1080p", "4k"] as const).map((r) => <Pressable key={r} disabled={finaling === shown.id} onPress={() => makeFinal(shown, r)} style={{ height: 34, paddingHorizontal: 16, borderRadius: 999, backgroundColor: t.accent, justifyContent: "center" }}><Text style={{ color: t.onAccent, fontSize: 14, fontWeight: "600" }}>{finaling === shown.id ? "Starting…" : `Generate in ${r === "4k" ? "4K" : "1080p"}`}</Text></Pressable>)}
        </View>
      ) : null}
      {items.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {items.slice(0, 5).map((r) => <Tile key={r.id} size={32} onPress={() => setSelected(r.id === selected ? null : r.id)}>{r.status === "pending" ? <ActivityIndicator color={t.accent} /> : r.imageUrl ? <LoopClip src={r.imageUrl} style={{ width: 32, height: 32 }} /> : <Clapperboard size={14} color={t.muted} />}</Tile>)}
          <Pressable onPress={() => router.navigate("/library")} style={{ width: 32, height: 32, borderRadius: 999, borderWidth: 1, borderStyle: "dashed", borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><ArrowRight size={16} color={t.fg} /></Pressable>
        </ScrollView>
      ) : null}
    </View>
  );

  const footer = (
    <View style={{ paddingHorizontal: 9, paddingTop: 8, paddingBottom: 21, backgroundColor: t.bg }}>
      {toolVid ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2, flexGrow: 1, justifyContent: "center" }} style={{ marginBottom: 10, flexGrow: 0 }} accessibilityLabel="Video tools">
          {([["Relight", <Sun key="r" size={14} color={t.fg} />, () => { setToolErr(""); setPanel("light"); }], ["Editor", <Film key="e" size={14} color={t.fg} />, () => setPanel("edit")], ["Upscale", <ZoomIn key="u" size={14} color={t.fg} />, () => setPanel("up")]] as [string, ReactNode, () => void][]).map(([label, icon, fn]) => (
            <Pressable key={label} onPress={fn} style={{ flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}>
              {icon}<Text style={{ color: t.fg, fontSize: 15, fontWeight: "500" }}>{label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      {error ? <Text style={{ color: t.danger, fontSize: 14, marginBottom: 6 }}>{error}</Text> : null}
      <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 28, backgroundColor: t.box, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 10, gap: 10 }}>
        {start || end || refs.length || vrefs.length || arefs.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 6 }} style={{ flexGrow: 0 }}>
            {[...(start ? [{ k: "start", tag: mc ? "Picture" : "Start", url: start.url, rm: () => setStart(null), open: () => setViewing({ kind: "picture", uri: start.url, name: "Start frame" }) }] : []), ...(end ? [{ k: "end", tag: "End", url: end.url, rm: () => setEnd(null), open: () => setViewing({ kind: "picture", uri: end.url, name: "End frame" }) }] : []),
              ...refs.map((r, n) => ({ k: `r${r.id}`, tag: String(n + 1), url: r.url, rm: () => setRefs((l) => l.filter((x) => x.id !== r.id)), open: () => setViewing({ kind: "picture", uri: r.url, name: `Picture ${n + 1}` }) })),
              ...vrefs.map((v, n) => ({ k: `v${v.id}`, tag: mc ? "Motion" : `V${n + 1}`, url: v.url, clip: v.id, rm: () => setVrefs((l) => l.filter((x) => x.id !== v.id)), open: () => void openClip(v.id, v.label) }))].map((a) => (
              <AttachTile key={a.k} label={a.tag} uri={"clip" in a ? null : a.url || null} onOpen={a.open} onRemove={a.rm}>{"clip" in a ? <ClipStill id={String(a.clip)} url={a.url} /> : null}</AttachTile>
            ))}
            {arefs.map((a, n) => (
              <Pressable key={a.id} accessibilityLabel={`Open sound ${a.label}`} onPress={() => void openSound(a.id, a.label)} style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 36, paddingHorizontal: 10, borderRadius: 18, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, alignSelf: "center" }}>
                <Music size={13} color={t.fg} /><Text style={{ color: t.fg, fontSize: 13, fontWeight: "700" }}>A{n + 1}</Text><Text numberOfLines={1} style={{ color: t.muted, fontSize: 13, maxWidth: 90 }}>{a.label}</Text>
                <Pressable onPress={() => setArefs((l) => l.filter((x) => x.id !== a.id))}><X size={12} color={t.fg} /></Pressable>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
        {shotList ? (
          <View style={{ gap: 8 }}>
            {shotList.map((sh, n) => (
              <View key={n} style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
                <Text style={{ color: t.muted, fontSize: 13, fontWeight: "700", width: 18, paddingTop: 8 }}>{n + 1}</Text>
                <TextInput value={sh.prompt} onChangeText={(v) => setShots((l) => (l ?? []).map((x, j) => (j === n ? { ...x, prompt: v } : x)))} maxLength={caps.multiShot?.promptMax} placeholder="What happens in this shot" placeholderTextColor={t.placeholder} multiline style={{ flex: 1, color: t.fg, fontSize: 15, borderWidth: 1, borderColor: t.line, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 }} />
                <MenuPick options={Array.from({ length: (caps.multiShot?.maxSec ?? 15) - (caps.multiShot?.minSec ?? 1) + 1 }, (_, k) => ({ id: String(k + (caps.multiShot?.minSec ?? 1)), label: `${k + (caps.multiShot?.minSec ?? 1)} s` }))} value={String(sh.duration)} onChange={(v) => setShots((l) => (l ?? []).map((x, j) => (j === n ? { ...x, duration: Number(v) } : x)))}>{chip(`${sh.duration} s`, { chevron: true })}</MenuPick>
                <Pressable onPress={() => setShots((l) => { const r = (l ?? []).filter((_, j) => j !== n); return r.length ? r : null; })} style={{ paddingTop: 8 }}><X size={14} color={t.fg} /></Pressable>
              </View>
            ))}
            {!caps.durations.includes(shotSum) ? <Text style={{ color: t.danger, fontSize: 13 }}>{`The shots add up to ${shotSum} s; ${m.label} makes clips of ${caps.durations[0]} to ${caps.durations[caps.durations.length - 1]} seconds.`}</Text> : null}
            {shotList.length < (caps.multiShot?.max ?? 6) ? <Pressable onPress={() => setShots((l) => [...(l ?? []), { prompt: "", duration: 3 }])} style={{ flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start" }}><Plus size={13} color={t.fg} /><Text style={{ color: t.fg, fontSize: 14 }}>Add a shot</Text></Pressable> : null}
          </View>
        ) : null}
        {mc ? (
          <View style={{ gap: 8, borderWidth: 1, borderColor: t.line, borderRadius: 16, padding: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>Motion + subject</Text><Pressable accessibilityLabel="Close Motion" onPress={leaveMotion}><X size={16} color={t.fg} /></Pressable></View>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={{ color: t.muted, fontSize: 14 }}>Engine</Text>
              <MenuPick options={[{ id: "kling3", label: "Kling 3.0 Motion Control" }, { id: "kling26", label: "Kling 2.6 Motion Control" }, { id: "genjutsu", label: "Genjutsu Motion transfer" }, { id: "eclone", label: "Eclone: change what is in a video you made" }]} value={mcEngine} onChange={(v) => { setMcEngine(v as typeof mcEngine); setQuality(""); }}>{chip({ kling3: "Kling 3.0 Motion Control", kling26: "Kling 2.6 Motion Control", genjutsu: "Genjutsu Motion transfer", eclone: "Eclone" }[mcEngine], { chevron: true })}</MenuPick>
            </View>
            {mcEngine === "eclone" ? <Pressable disabled={!vrefs[0]} onPress={() => setSheet("eclone")} style={{ height: 38, borderRadius: 999, backgroundColor: vrefs[0] ? t.accent : t.line2, alignItems: "center", justifyContent: "center" }}><Text style={{ color: vrefs[0] ? t.onAccent : t.muted, fontSize: 14, fontWeight: "600" }}>{vrefs[0] ? "Open Eclone" : "Choose a video in Ingredients first"}</Text></Pressable> : null}
            {mcEngine === "kling3" ? (
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Text style={{ color: t.muted, fontSize: 14 }}>Scene control</Text><Pressable onPress={() => setMcScene((v) => !v)} style={{ width: 34, height: 20, borderRadius: 10, backgroundColor: mcScene ? t.accent : t.line2, padding: 2, alignItems: mcScene ? "flex-end" : "flex-start" }}><View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: "#fff" }} /></Pressable></View>
                <MenuPick disabled={!mcScene} options={[{ id: "video", label: "From the video" }, { id: "image", label: "From the picture" }]} value={mcSceneFrom} onChange={(v) => setMcSceneFrom(v as "video" | "image")}>{chip(mcSceneFrom === "video" ? "From the video" : "From the picture", { chevron: true, faded: !mcScene })}</MenuPick>
              </View>
            ) : null}
            {mcEngine === "kling3" || mcEngine === "kling26" ? (
              <>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Text style={{ color: t.muted, fontSize: 14 }}>Orientation</Text>
                  <MenuPick options={[{ id: "video", label: "From the video" }, { id: "image", label: "From the picture" }]} value={mcOrient} onChange={(v) => setMcOrient(v as "video" | "image")}>{chip(mcOrient === "video" ? "From the video" : "From the picture", { chevron: true })}</MenuPick></View>
                <Pressable onPress={() => setMcSound((v) => !v)} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><View style={{ width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: mcSound ? t.accent : t.line2, backgroundColor: mcSound ? t.accent : "transparent", alignItems: "center", justifyContent: "center" }}>{mcSound ? <Text style={{ color: t.onAccent, fontSize: 12, fontWeight: "700" }}>✓</Text> : null}</View><Text style={{ color: t.fg, fontSize: 14 }}>Keep the clip’s sound</Text></Pressable>
              </>
            ) : null}
          </View>
        ) : null}
        <MentionMenu text={prompt} caret={caret} onText={setPrompt} />
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 5 }}>
          <PlusMenu onSelect={(src) => void addFromDevicePlus(src)}><View accessibilityLabel="Add a picture" style={{ width: 30, height: 30, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, alignItems: "center", justifyContent: "center", marginTop: 2 }}>{plusBusy ? <ActivityIndicator size="small" color={t.fg} /> : <Plus size={16} color={t.fg} />}</View></PlusMenu>
          <TextInput value={prompt} onChangeText={setPrompt} onSelectionChange={(e) => setCaret(e.nativeEvent.selection.end)} multiline placeholder="Describe the clip you imagine..." placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 16, lineHeight: 24, minHeight: 48, paddingTop: 4 }} />
        </View>
        {counts ? <Text style={{ color: t.muted, fontSize: 13 }}>{counts}</Text> : null}
        {!mc ? <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {caps.soundAlways ? <View accessible accessibilityLabel="Sound included" style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, alignItems: "center", justifyContent: "center" }}><Volume2 size={14} color={t.fg} /></View> : caps.audio ? <Pressable onPress={() => setSound((x) => !x)} style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, alignItems: "center", justifyContent: "center" }}>{sound ? <Volume2 size={14} color={t.fg} /> : <VolumeX size={14} color={t.muted} />}</Pressable> : null}
          {caps.ratios.length ? <MenuPick options={caps.ratios.map((r) => ({ id: r, label: r }))} value={ratio} onChange={setRatio}>{chip(ratio, { chevron: true })}</MenuPick> : null}
          {durations.length ? <MenuPick options={durations.map((d) => ({ id: String(d), label: `${d} s` }))} value={String(secs)} onChange={(v) => setSecs(Number(v))}>{chip(`${secs} s`, { chevron: true })}</MenuPick> : null}
          <MenuPick disabled={!caps.qualities.length} options={caps.qualities.map((q) => ({ id: q, label: qLabel(q) }))} value={quality} onChange={setQuality}>{chip(caps.qualities.length ? quality : "Fixed", { chevron: true, faded: !caps.qualities.length })}</MenuPick>
          <Pressable onPress={() => setSheet("model")} style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", height: 36, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}>
            <Text numberOfLines={1} style={{ color: t.fg, fontSize: 14, fontWeight: "500", flexShrink: 1 }}><Text style={{ color: t.muted, fontWeight: "400" }}>Model: </Text>{m.label}</Text>
            <ChevronDown size={12} color={t.fg} />
          </Pressable>
        </View> : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} onLayout={(e) => setRowW(e.nativeEvent.layout.width)} contentContainerStyle={{ gap: 6 }} style={{ flexGrow: 0 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4, minWidth: rowW || undefined }}>
          {mc ? <MenuPick options={mcEngine === "genjutsu" ? caps.qualities.map((q) => ({ id: q, label: q })) : [{ id: "pro", label: "Pro" }, { id: "std", label: "Standard" }]} value={mcEngine === "genjutsu" ? quality : mcTier} onChange={(v) => (mcEngine === "genjutsu" ? setQuality(v) : setMcTier(v as "pro" | "std"))}>{chip(mcEngine === "genjutsu" ? quality : mcTier === "pro" ? "Pro" : "Standard", { chevron: true })}</MenuPick> : <>
          {m.gate && !m.startFrame ? null : <>
          {chip("Start frame", { icon: <ImageIcon size={14} color={t.fg} />, grow: true, faded: !m.startFrame || refs.length > 0 || vrefs.length > 0 || arefs.length > 0, onPress: m.startFrame && !(refs.length > 0 || vrefs.length > 0 || arefs.length > 0) ? () => setSheet("start") : undefined })}
          {chip(end ? "End frame (1)" : "End frame", { icon: <ImageIcon size={14} color={t.fg} />, grow: true, faded: !caps.endFrame, onPress: caps.endFrame ? () => setSheet("end") : undefined })}
          </>}
          </>}
          {chip(refs.length + vrefs.length + arefs.length ? `Ingredients (${refs.length + vrefs.length + arefs.length})` : "Ingredients", { icon: <Layers size={14} color={t.fg} />, grow: true, faded: !mc && ((!caps.refMax && !caps.refVideoMax) || !!start || !!end), onPress: (mc || ((caps.refMax || caps.refVideoMax) && !start && !end)) ? () => setSheet("refs") : undefined })}
          {chip(motion ? "Motion: subject" : "Motion", { icon: <Video size={14} color={t.fg} />, grow: true, active: !!motion, onPress: () => setMotionMenu(true) })}
          {chip(agentName, { icon: <AgentBall size={16} color={t.fg} />, grow: true, onPress: () => setAgentMenu(true) })}
          <Pressable onPress={() => { const on = !agentOn; setAgentOn(on); if (on) setAtlasOpen(true); }} style={{ width: 34, height: 20, borderRadius: 10, backgroundColor: agentOn ? t.accent : t.line2, padding: 2, alignItems: agentOn ? "flex-end" : "flex-start" }}><View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: "#fff" }} /></Pressable>
        </View>
          <Pressable accessibilityLabel="Settings" onPress={() => setSheet("settings")} style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: settingsInUse ? t.accent : t.line2, backgroundColor: t.card, alignItems: "center", justifyContent: "center" }}><Settings size={16} color={t.fg} />{settingsInUse ? <View style={{ position: "absolute", top: 5, right: 5, width: 7, height: 7, borderRadius: 4, backgroundColor: t.accent }} /> : null}</Pressable>
        </ScrollView>
        <Pressable onPress={() => generate()} disabled={busy || !canGo || (mc && mcEngine === "eclone")} style={{ height: 42, borderRadius: 21, backgroundColor: canGo ? t.accent : t.line2, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6 }}>
          {busy ? <ActivityIndicator color={t.onAccent} /> : <><Text style={{ color: canGo ? t.onAccent : t.muted, fontSize: 16, fontWeight: "600" }}>Generate</Text>{price != null ? <><View style={{ width: 1, height: 16, backgroundColor: canGo ? t.onAccent : t.muted, opacity: 0.5 }} /><Text style={{ color: canGo ? t.onAccent : t.muted, fontSize: 14, fontWeight: "600" }}>◎ {fmtCredits(price)}</Text></> : null}</>}
        </Pressable>
      </View>
    </View>
  );

  return (
    <Page onRefresh={reload} title="Video Studio" footer={footer}>
      {toolVid ? <>
        <RelightPanel open={panel === "light"} uri={still} tiers={["480p", "720p", "1080p"]} unit={relightUnit} freeLeft={0} busy={toolBusy} error={toolErr} onClose={() => setPanel("")} onRun={(r: RelightRun) => void runRelight(r)} />
        <UpscalePanel open={panel === "up"} uri="" source={{ id: toolVid.id, width: toolVid.width, height: toolVid.height, kind: "video" }} onClose={() => setPanel("")} onStarted={(id) => { if (id) setSelected(id); reload(); }} />
        <VideoEditorView open={panel === "edit"} video={{ id: toolVid.id, fileName: toolVid.fileName, durationSec: toolVid.durationSec, aspectRatio: toolVid.aspectRatio }} projectId={current?.id ?? ""} onClose={() => setPanel("")} onSaved={(id) => { setPanel(""); if (id) setSelected(id); reload(); }} />
      </> : null}
      <AtlasPanel open={atlasOpen} onClose={() => setAtlasOpen(false)} />
      {!current ? <Muted>Create a project on the Dashboard first.</Muted> : preview}
      <Sheet open={sheet === "ratio"} onClose={() => setSheet("")} title="Aspect ratio"><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{m.ratios.map((r) => <Chip key={r} label={r} active={r === ratio} onPress={() => { setRatio(r); setSheet(""); }} />)}</View></Sheet>
      <Sheet open={sheet === "secs"} onClose={() => setSheet("")} title="Length"><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{durations.map((d) => <Chip key={d} label={`${d} s`} active={d === secs} onPress={() => { setSecs(d); setSheet(""); }} />)}</View></Sheet>
      <Sheet open={sheet === "quality"} onClose={() => setSheet("")} title="Quality"><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{m.qualities.map((q) => <Chip key={q} label={q} active={q === quality} onPress={() => { setQuality(q); setSheet(""); }} />)}</View></Sheet>
      <VideoModelPicker open={sheet === "model"} onClose={() => setSheet("")} value={mid} onPick={(x) => setMid(x.id)} creditsOn={!!config?.creditsOn} direct={config?.direct ?? []} />
      <Modal visible={motionMenu} transparent animationType="fade" onRequestClose={() => setMotionMenu(false)}>
        <ScaleView>
          <Pressable style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }} onPress={() => setMotionMenu(false)} />
          <View style={{ position: "absolute", left: 244, width: 317, bottom: 201, backgroundColor: t.card, borderWidth: 1, borderColor: t.line2, borderRadius: 16, paddingVertical: 6 }}>
            {([[Video, "Motion + subject", "Moves your subject picture like the person in one of your clips (Kling Motion Control or Genjutsu), or changes what is in a video you made (Eclone)."], [Clapperboard, "ShotMap", "Direct the shot yourself: build the set, pick the camera move, then generate from the guide video."]] as const).map(([Ic, title, text]) => (
              <Pressable key={title} onPress={() => { setMotionMenu(false); setError(""); if (title === "ShotMap") { setMotion(null); setShotOpen(true); return; } if (motion === "subject") leaveMotion(); else { setMotion("subject"); setVrefs([]); setStart(null); } }} style={{ paddingHorizontal: 14, paddingVertical: 9, gap: 2 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Ic size={14} color={t.fg} /><Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>{title}</Text></View>
                <Text style={{ color: t.muted, fontSize: 13 }}>{text}</Text>
              </Pressable>
            ))}
          </View>
        </ScaleView>
      </Modal>
      <VideoRefsSheet open={sheet === "start"} onClose={() => setSheet("")} title="Start frame" projectId={current?.id} pics={start ? [start] : []} onPics={(l) => { setStart(l[0] ?? null); }} picMax={1} clips={[]} onClips={() => {}} clipMax={0} sounds={[]} onSounds={() => {}} soundMax={0} />
      <VideoRefsSheet open={sheet === "end"} onClose={() => setSheet("")} title="End frame" projectId={current?.id} pics={end ? [end] : []} onPics={(l) => { setEnd(l[0] ?? null); }} picMax={1} clips={[]} onClips={() => {}} clipMax={0} sounds={[]} onSounds={() => {}} soundMax={0} />
      <VideoRefsSheet open={sheet === "refs"} onClose={() => setSheet("")} title="Ingredients" projectId={current?.id}
        pics={mc ? (start ? [start] : []) : refs} onPics={(l) => (mc ? setStart(l[l.length - 1] ?? null) : setRefs(l))} picMax={mc ? 1 : Math.max(caps.refMax, 0)}
        clips={vrefs} onClips={setVrefs} clipMax={mc ? caps.refVideoMax || 1 : caps.refVideoMax} sounds={arefs} onSounds={setArefs} soundMax={mc ? 0 : caps.refAudioMax} />
      {vrefs[0] ? <EcloneSheet open={sheet === "eclone"} onClose={() => setSheet("")} sourceId={vrefs[0].id} sourceLabel={vrefs[0].label} pictureIds={start?.type === "upload" ? [start.id] : []} pictureSkipped={start?.type === "render"} onStarted={(id) => { setSelected(id); reload(); }} /> : null}
      <ShotMapSheet open={shotOpen} onClose={() => { setShotOpen(false); setFilm(null); }} film={film} projectId={current?.id} model={shotParam ? { id: String(shotParam), name: String(shotName ?? "Model") } : null} onUse={(u: ShotUse) => {
        setShotOpen(false); setFilm(null); setMid("seedance_2_5"); setStart(null); setEnd(null); setMotion(null);
        setRefs(u.refs.slice(0, 8).map((r) => ({ type: r.type, id: r.id, label: r.label ?? "Picture", url: r.url.startsWith("/") ? `${API_URL}${r.url}` : r.url })));
        setVrefs([{ type: "render", id: u.guide.id, label: "ShotMap guide", url: "", sec: u.guide.seconds }]);
        if (u.aspect) setRatio(u.aspect);
        setPrompt(u.prompt); setSecs(Math.min(30, Math.max(4, Math.round(u.seconds))));
      }} />
      <AgentMenu open={agentMenu} onClose={() => setAgentMenu(false)} onPick={setAgentName} />
      <VideoSettingsSheet open={sheet === "settings"} onClose={() => setSheet("")} label={m.label} seed={caps.seed} seedLocked={seedLocked} onSeedLocked={setSeedLocked} seedText={seedText} onSeedText={setSeedText} seedBad={seedBad} negMax={caps.negativePrompt} negative={negative} onNegative={setNegative} cfg={caps.cfgScale} creative={creative} onCreative={setCreative} multiShot={!!caps.multiShot} shotsOn={!!shotList} onShots={(on) => setShots(on ? [{ prompt: "", duration: 3 }, { prompt: "", duration: 3 }] : null)} />
      <RenderDetails collapsible item={open} onClose={() => setOpen(null)} onChanged={reload} />
    <AttachmentViewer item={viewing} onClose={() => setViewing(null)} />
    </Page>
  );
}
