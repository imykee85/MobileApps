import { GlassTabs } from "@/components/GlassTabs";
import { ReportLink } from "@/components/ReportLink";
import { CloseButton } from "@/components/CloseButton";
import { pickDeviceDocs, pickDocsFromSource, type Source } from "@/lib/device-pick";
import { useFloatingAtlas } from "@/lib/atlas/float";
import { ArrowRight, Camera, Check, Download, Pencil, Rotate3d, Search, Trash2, X, Box, Clapperboard, ChevronDown, FolderOpen, Layers, MonitorPlay, Music, Palette, SlidersHorizontal, LayoutTemplate, Workflow, AudioLines, Clock, Focus, Gem, Grid3x3, Mic, PersonStanding, RectangleHorizontal, Repeat, RotateCcw, ShieldCheck } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { kindOf, uploadAsset } from "@/lib/asset-upload";
import { File as FsFile } from "expo-file-system";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Image } from "expo-image";
import { useDock } from "@/lib/dock";
import { MotionEditor } from "@/components/MotionEditor";
import { VideoRefsSheet, type PicPick } from "@/components/VideoRefsSheet";
import { TemplateArt } from "@/components/TemplateArt";
import { DEFAULT_SETTINGS, DURATIONS, MOTION_ASPECTS, MOTION_MODELS, TEMPLATES, cleanSettings, type BrandKitItem, type MotionSettings, type MotionSummary } from "@/lib/motion-spec";
import { MODEL_EXTENSIONS } from "@/lib/model-formats";
import { setLocalModel } from "@/lib/local-model";
import { Viewer3D, FORMATS, type Bg, type ModelInfo, type ViewerApi } from "@/components/Viewer3D";
import { Row, Sheet } from "@/components/kit";
import { Bar } from "@/components/tools/kit";
import { errText, useApi, pictureSource, useAuthHeaders } from "@/lib/api";
import { askRights } from "@/components/RightsGate";
import { BoxAtlas, BoxCard, BoxGo, BoxIcon, BoxMenu, BoxModel, BoxPlus, BoxRow, MenuAct, MenuField, MenuHead, MenuLine, MenuList, MenuMore, MenuPad, MenuSwitch, useFieldStyle } from "@/components/Box";
import { API_URL } from "@/lib/config";
import { useSession } from "@/lib/session";
import { Text, TextInput } from "@/components/AppText";
import { AtlasPanel } from "@/components/AtlasPanel";
import { useAtlasHost } from "@/lib/atlas/store";
import { toolLines, type ToolDef } from "@/lib/atlas/tools";
import { makeAsset } from "@/lib/make-asset";
import type { ImageModel } from "@/lib/types";
import { Page } from "@/components/Shell";
import { useTheme } from "@/theme";
import { newId } from "@/lib/id";

export type Model3DInfo = { id: string; label: string; maker: string; modes: ("image" | "multi" | "text")[]; minImages: number; maxImages: number; blurb: string; polyMin: number; polyMax: number; polyDefault: number; rig: boolean; credits: number | null };
export type Item3D = { id: string; model: string; modelLabel: string; mode: string; name: string; prompt: string; status: string; error: string | null; sizeBytes: number | null; createdAt: string; fileUrl: string | null };
type Mode3 = "image" | "multi" | "text";
type Pic = { id: string; imageUrl: string; name: string; type: "upload" | "render" };
// Design Studio, copied from the web page at its phone layout (design.css + the 3D and Motion docks). Two tabs, an empty stage, and the prompt box at the bottom.
type Tab = "3d" | "motion";


export default function DesignStudio() {
  const t = useTheme();
  const [tab, setTab] = useState<Tab>("3d");
  const [colour, setColour] = useState(true);
  const [prompt, setPrompt] = useState("");
  const [atlasOpen, setAtlasOpen] = useState(false);
  const [agentOn, setAgentOn] = useState(false);
  useFloatingAtlas(agentOn && !atlasOpen, () => setAtlasOpen(true));
  const api = useApi();
  const headers = useAuthHeaders();
  const router = useRouter();
  const { current } = useSession();
  const [items, setItems] = useState<Item3D[] | null>(null);
  const [models, setModels] = useState<Model3DInfo[]>([]);
  const [modelId, setModelId] = useState("");
  const [picked, setPicked] = useState<Pic[]>([]);
  const [pbr, setPbr] = useState(false), [poly, setPoly] = useState<number | null>(null), [detailed, setDetailed] = useState(false), [avoid, setAvoid] = useState(""), [rig, setRig] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [open, setOpen] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"" | "model" | "refs" | "tools" | "m-kit" | "m-templates" | "m-refs">("");
  const [wire, setWire] = useState(false), [grid, setGrid] = useState(true), [bg, setBg] = useState<Bg>("dark"), [bright, setBright] = useState(false);
  const [info, setInfo] = useState<ModelInfo | null>(null), [note, setNote] = useState("");
  const [views, setViews] = useState<Record<string, string>>({});
  const viewer = useRef<ViewerApi>(null);
  const load = useCallback(async () => {
    try { const j = await api.get<{ items?: Item3D[]; models?: Model3DInfo[] }>("/api/design/3d?models=1"); setItems(j.items ?? []); if (j.models) setModels(j.models); } catch { setItems((c) => c ?? []); }
  }, [api]);
  useEffect(() => { void load(); }, [load]);
  const making = (items ?? []).some((i) => i.status === "pending" || i.status === "saving");
  useEffect(() => { if (!making) return; const id = setInterval(() => void load(), 5000); return () => clearInterval(id); }, [making, load]); // keeps looking when one look fails
  const [upBusy, setUpBusy] = useState(0);
  const [upProg, setUpProg] = useState<number | null>(null);
  // "+" adds a file from the device (any picture, video or sound) to Assets, and a picture also becomes the next ingredient, like the web.
  async function fromDevice(src?: Source) {
    if (!(await askRights())) return;
    const r = await (src ? pickDocsFromSource(src, { type: "*/*", copyToCacheDirectory: true, multiple: false }) : pickDeviceDocs({ type: "*/*", copyToCacheDirectory: true, multiple: false })).catch(() => null);
    const a = r && !r.canceled ? r.assets?.[0] : null;
    if (!a) return;
    const kind = kindOf(a.name, a.mimeType ?? "");
    if (!kind) { setNote("That file type can't be used here. Add a picture, a video or a sound."); return; }
    setUpBusy((n) => n + 1);
    try {
      const done = await uploadAsset(api, { uri: a.uri, name: a.name, size: a.size ?? 0, mime: a.mimeType ?? "", kind }, a.name.replace(/\.[^.]+$/, "").slice(0, 80) || "File", current?.id ?? null, setUpProg);
      if (kind !== "picture") { setNote(kind === "video" ? "Video added to Assets." : "Sound added to Assets."); return; }
      const id = (done as { id?: string } | void)?.id;
      if (!id) { setNote("Picture added to Assets."); return; }
      const url = `${API_URL}/api/uploads/${id}/thumb`;
      if (tab === "motion") setMpics((l) => [...l, { type: "upload" as const, id, label: a.name, url }].slice(0, 8)); else setPicked((l) => [...l, { id, imageUrl: url, name: a.name, type: "upload" as const }].slice(0, maxPics));
    } catch (e) { setError(errText(e)); } finally { setUpBusy((n) => n - 1); setUpProg(null); }
  }
  // The model list shows every model. Until one is chosen, the model follows what you add: nothing means words, one picture means one picture, more means several views.
  const want: Mode3 = picked.length === 0 ? "text" : picked.length === 1 ? "image" : "multi";
  const model = models.find((m) => m.id === modelId) ?? models.find((m) => m.modes.includes(want)) ?? models[0];
  const mode: Mode3 = model?.modes.includes(want) ? want : (model?.modes[0] ?? want);
  const needPics = mode !== "text";
  const maxPics = Math.max(1, Math.min(4, models.filter((m) => m.modes.includes("multi")).reduce((a, m) => Math.max(a, m.maxImages ?? 4), 4)));
  const reason = !model ? "" : mode === "text" && picked.length > 0 ? `${model.label} works from words only. Remove the picture or choose another model.`
    : needPics && picked.length === 0 ? `${model.label} needs a picture. Add one with the + or Ingredients.`
    : needPics && picked.length > (model.maxImages ?? maxPics) ? `${model.label} takes at most ${model.maxImages} picture${model.maxImages === 1 ? "" : "s"}.`
    : needPics && picked.length < (mode === "image" ? 1 : model.minImages ?? 1) ? `${model.label} needs at least ${model.minImages} pictures.` : "";
  const canGo = !!model && !busy && !reason && (mode !== "text" || prompt.trim().length >= 3);
  const shown = (items ?? []).find((i) => i.id === open) ?? (items ?? []).find((i) => i.status === "completed") ?? null;
  const VIEW_ORDER = model?.id === "hitem3d_2_0" ? ["Front", "Back", "Left", "Right"] : ["Front", "Left", "Right", "Back"];
  function setView(id: string, v: string) {
    const next: Record<string, string> = { ...views };
    for (const k of Object.keys(next)) if (next[k] === v) delete next[k];
    if (views[id] === v) delete next[id]; else next[id] = v;
    setViews(next);
    const rank = (x: Pic) => { const i = VIEW_ORDER.indexOf(next[x.id] ?? ""); return i < 0 ? 9 : i; };
    setPicked([...picked].sort((a, b) => rank(a) - rank(b)));
  }
  async function openCanvas() {
    const text = prompt.trim();
    if ((!text && !picked.length) || !current) { router.push("/canvas"); return; }
    try {
      const textId = newId("n-"), genId = newId("n-");
      const shots = picked.slice(0, 8).map((p, i) => ({ id: newId("n-"), type: "image", position: { x: 0, y: 420 * (i + 1) }, data: { ref: { type: p.type, id: p.id, label: p.name } } }));
      const wire = (from: string, port: string) => ({ id: `e-${from}-${genId}-${port}`, source: from, sourceHandle: "out", target: genId, targetHandle: port });
      const data = { nodes: [{ id: textId, type: "text", position: { x: 0, y: 0 }, data: { text } }, ...shots, { id: genId, type: "model3d", position: { x: 420, y: 0 }, data: { m3model: model?.id } }], edges: [wire(textId, "description"), ...shots.map((s) => wire(s.id, "ingredients"))], viewport: null };
      const r = await api.post<{ item: { id: string } }>("/api/canvases", { projectId: current.id, name: text.replace(/\s+/g, " ").slice(0, 40) || "From Design Studio", data, thumbId: null });
      router.push({ pathname: "/canvas", params: { c: r.item.id } });
    } catch { router.push("/canvas"); }
  }
  async function go() {
    if (!model || !canGo) return;
    setBusy(true); setError("");
    try {
      await api.post("/api/design/3d", { model: model.id, mode, prompt: prompt.trim(), refs: needPics ? picked.slice(0, maxPics).map((p) => ({ type: p.type, id: p.id })) : [], options: { textured: colour, pbr, polycount: poly, detailed, avoid: model.id === "tripo_3d" ? avoid : "", rig: model.rig && rig }, projectId: current?.id ?? null });
      setOpen(null); setLocal(null); // the new model takes the stage when it is ready
      await load();
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }
  const [mq, setMq] = useState("");
  // Motion: the composer's settings, kits, recent motions and the open editor (website MotionStudio).
  const [ms, setMs] = useState<MotionSettings>(DEFAULT_SETTINGS);
  const [mpics, setMpics] = useState<PicPick[]>([]);
  const [kits, setKits] = useState<BrandKitItem[]>([]);
  const [motions, setMotions] = useState<MotionSummary[] | null>(null);
  const [openMotion, setOpenMotion] = useState<string | null>(null);
  // The Library's "Open" lands here with ?tab=3d|motion&open=<id>, like the web.
  const link = useLocalSearchParams<{ tab?: string; open?: string }>();
  useEffect(() => { if (link.tab === "motion") { setTab("motion"); if (link.open) setOpenMotion(String(link.open)); } else if (link.tab === "3d") { setTab("3d"); if (link.open) setOpen(String(link.open)); } }, [link.tab, link.open]);
  const dock = useDock();
  const editHost = useRef<{ set: (t: string) => void; send: () => Promise<string>; tools: () => ToolDef[]; run: (id: string, p: Record<string, unknown>) => Promise<string> | string; make: (o: { kind: "image" | "video"; prompt: string; ratio?: string }) => Promise<string> } | null>(null);
  const [kitText, setKitText] = useState(""); const [kitUrl, setKitUrl] = useState(""); const [kitBusy, setKitBusy] = useState(false); const [kitErr, setKitErr] = useState("");
  const loadMotions = useCallback(() => api.get<{ items?: MotionSummary[] }>("/api/design/motion").then((r) => setMotions(r.items ?? [])).catch(() => setMotions([])), [api]);
  const loadKits = useCallback(() => api.get<{ items?: BrandKitItem[] }>("/api/design/brand-kits").then((r) => setKits(r.items ?? [])).catch(() => {}), [api]);
  useEffect(() => { if (tab === "motion") { void loadMotions(); void loadKits(); } }, [tab, openMotion]); // eslint-disable-line react-hooks/exhaustive-deps
  const kit = kits.find((k) => k.id === ms.brandKitId) ?? null;
  async function makeMotion() {
    if (busy) return;
    if (prompt.trim().length < 3) { setError("Describe the motion first."); return; }
    setBusy(true); setError("");
    try { const r = await api.post<{ id: string }>("/api/design/motion", { prompt, settings: { ...ms, refs: mpics.map((p) => ({ type: p.type, id: p.id, label: p.label })) }, projectId: current?.id ?? null }); setPrompt(""); setOpenMotion(r.id); }
    catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }
  async function uploadVideoFile(uri: string, title: string) {
    if (!(await askRights())) throw new Error("the upload agreement was not accepted.");
    const blob = await (await fetch(uri)).blob();
    const st = await api.post<{ url?: string; key?: string }>("/api/uploads/direct/start", { fileKind: "video", contentType: "video/mp4", size: blob.size });
    if (!st.url || !st.key) throw new Error("Could not start the upload.");
    const put = await fetch(st.url, { method: "PUT", headers: { "Content-Type": "video/mp4" }, body: blob }); if (!put.ok) throw new Error("The upload was refused.");
    await api.post("/api/uploads/direct/finish", { fileKind: "video", key: st.key, name: title, projectId: current?.id ?? null, rights: true });
  }
  const [local, setLocal] = useState<{ b64: string; name: string; ext: string } | null>(null);
  async function openOwn() {
    setError("");
    try {
      const r = await pickDeviceDocs({ type: "*/*", copyToCacheDirectory: true });
      if (r.canceled || !r.assets[0]) return;
      const a = r.assets[0];
      const ext = (a.name.split(".").pop() ?? "").toLowerCase();
      if (!MODEL_EXTENSIONS.includes(ext as (typeof MODEL_EXTENSIONS)[number])) { setError(`${ext ? "." + ext : "That file"} is not supported. Use ${MODEL_EXTENSIONS.map((e) => "." + e).join(", ")}.`); return; }
      setLocal({ b64: new FsFile(a.uri).base64Sync(), name: a.name.replace(/\.[^.]+$/, ""), ext });
    } catch { setError("That file could not be opened."); }
  }
  // A model opened from the device goes to ShotMap too, like the web: the file travels with the page (glb and gltf; another format is saved as GLB from 3D tools first).
  function toShotMapLocal() {
    if (!local) return;
    if (!["glb", "gltf"].includes(local.ext)) { setNote("ShotMap takes .glb models. Download this one as GLB from 3D tools, then open that file."); return; }
    setLocalModel({ b64: local.b64, name: local.name, ext: local.ext });
    router.navigate({ pathname: "/video", params: { shotmap: "local", name: local.name } });
  }
  const [rename, setRename] = useState<string | null>(null), [sure, setSure] = useState(false);
  function composerTools(): ToolDef[] {
    return [
      { id: "set_motion_options", label: "Motion options", params: `aspect (${MOTION_ASPECTS.join(", ")}), seconds (a number 5 to 60, or "auto"), loop (true/false), sound_effects, music, voiceover (true/false each)`, does: "Sets the motion's aspect ratio, length, loop and which sound parts it gets (sound parts are quoted before they start).", ready: true },
      { id: "use_template", label: "Use a template", params: `id: ${TEMPLATES.map((x) => x.id).join(", ")}`, does: "Fills the box, aspect ratio and length from a template, as a starting point to change.", ready: true },
      { id: "pick_brand_kit", label: "Brand kit", params: `name: one of ${kits.map((k) => k.name).join(", ") || "none yet"}, or "none"`, does: "Applies a brand kit's colours, fonts and logos to the motion.", ready: kits.length > 0, reason: "no brand kits yet" },
      { id: "set_approval", label: "Approval", params: "mode: ask (quote sound first) or auto", does: "Chooses whether sound parts wait for an approval or start at once.", ready: true },
      { id: "clear_attachments", label: "Clear pictures and clips", does: "Takes the attached pictures and clips off the motion.", ready: mpics.length > 0 || ms.clips.length > 0, reason: "nothing is attached" },
    ];
  }
  function runComposer(id: string, p: Record<string, unknown>): string {
    const bool = (v: unknown) => v === true || v === "true";
    if (id === "set_motion_options") {
      const next = { ...ms, audio: { ...ms.audio } }; const refused: string[] = [];
      if (p.aspect !== undefined) { const a = String(p.aspect); if ((MOTION_ASPECTS as readonly string[]).includes(a)) next.aspect = a as MotionSettings["aspect"]; else refused.push(`${a} isn't an aspect ratio for motions.`); }
      if (p.seconds !== undefined) { if (p.seconds === "auto") next.duration = "auto"; else { const n = Math.round(Number(p.seconds)); if (n >= 5 && n <= 60) next.duration = n; else refused.push("Length is 5 to 60 seconds, or auto."); } }
      if (p.loop !== undefined) next.loop = bool(p.loop);
      if (p.sound_effects !== undefined) next.audio.sfx = bool(p.sound_effects);
      if (p.music !== undefined) next.audio.music = bool(p.music);
      if (p.voiceover !== undefined) next.audio.voice = bool(p.voiceover);
      setMs(next); return refused.join(" ");
    }
    if (id === "use_template") { const x = TEMPLATES.find((q) => q.id === String(p.id ?? "")); if (!x) return "I can't find that template."; setPrompt(x.prompt); setMs({ ...ms, aspect: x.aspect, duration: x.duration, loop: x.id === "loop" }); return ""; }
    if (id === "pick_brand_kit") { const w = String(p.name ?? "").trim().toLowerCase(); if (w === "none" || !w) { setMs({ ...ms, brandKitId: null }); return ""; } const k = kits.find((q) => q.name.toLowerCase() === w); if (!k) return "I can't find that brand kit."; setMs({ ...ms, brandKitId: k.id }); return ""; }
    if (id === "set_approval") { setMs({ ...ms, approval: String(p.mode) === "auto" ? "auto" : "ask" }); return ""; }
    if (id === "clear_attachments") { setMpics([]); setMs({ ...ms, clips: [] }); return ""; }
    return "That tool isn't on this screen.";
  }
  const fitting = models.filter((m) => m.modes.includes(want));
  function designTools(): ToolDef[] {
    const done = !!shown?.fileUrl && !making;
    return [
      { id: "set_tab", label: "Switch tab", params: "tab: 3d or motion", does: "Switches Design Studio between the 3D generator and Motion (animated graphics).", ready: true },
      { id: "pick_3d_model", label: "Choose a 3D model", params: `model: one of ${fitting.map((m) => `${m.id} = ${m.label}`).join("; ") || "none"}`, does: "Chooses the 3D model maker for this start (the models listed fit what is in the box).", ready: tab === "3d" && fitting.length > 0, reason: tab !== "3d" ? "open the 3D tab first" : "no 3D model fits what is in the box" },
      { id: "set_3d_options", label: "3D options", params: "colour_texture (true/false), realistic_materials (true/false), extra_detail (true/false), rig (true/false), leave_out (text, Tripo text only)", does: "Sets the options under 'More' and the Colour and texture chip for the chosen model. Free; the person presses Make 3D model.", ready: tab === "3d" && !!model, reason: tab !== "3d" ? "open the 3D tab first" : "no 3D model is chosen" },
      { id: "show_model", label: "Show a model", params: "id: one of the recent model ids on screen", does: "Shows an earlier 3D model on the stage.", ready: (items ?? []).some((i) => i.fileUrl), reason: "no models made yet" },
      { id: "add_to_shotmap", label: "Add to ShotMap", does: "Saves the model on the stage into ShotMap and opens Video Studio so it can be placed in a scene.", ready: done, reason: "needs a finished model on the stage" },
    ];
  }
  const startRef = useRef<() => Promise<string>>(async () => "");
  startRef.current = async () => {
    if (tab === "motion" && openMotion) return (await editHost.current?.send()) ?? "Open the motion first.";
    if (tab === "motion") { if (prompt.trim().length < 3) return "Describe the motion first."; await makeMotion(); return ""; }
    if (!canGo) return reason || "Describe the model first.";
    await go(); return "";
  };
  useAtlasHost({
    page: "design",
    context: () => ({ prompt, ingredients: 0, settings: [`Tab: ${tab === "3d" ? "3D" : "Motion"}`, tab === "3d" ? `Colour and texture: ${colour ? "on" : "off"}` : "", `Agent: Atlas (${agentOn ? "on" : "off"})`].filter(Boolean), screen: [`The ${tab === "3d" ? "3D" : "Motion"} tab is open.`, ...(tab === "motion" && openMotion ? ["A motion is open in the editor. What you write goes into the edit box under the player and Generate sends the change as a new version."] : []), making ? "A 3D model is being made." : shown?.fileUrl ? `The stage shows a finished 3D model: "${shown.name}".` : "The preview is empty."], tools: toolLines(tab === "motion" ? (openMotion ? editHost.current?.tools() ?? [] : composerTools()) : designTools()), pictures: [] }),
    dom: () => [
      { name: "3D", kind: "press", state: tab === "3d", run: () => setTab("3d") },
      { name: "Motion", kind: "press", state: tab === "motion", run: () => setTab("motion") },
      ...(tab === "3d" ? [{ name: "Colour and texture", kind: "press" as const, state: colour, run: () => setColour((c) => !c) }] : []),
      { name: "Prompt", kind: "field", value: prompt, run: (v) => setPrompt(v ?? "") },
    ],
    setPrompt: (t) => { if (tab === "motion" && openMotion) editHost.current?.set(t); else setPrompt(t); },
    generate: async (o) => {
      if (o.prompt) { if (tab === "motion" && openMotion) editHost.current?.set(o.prompt); else setPrompt(o.prompt); await new Promise((r) => setTimeout(r, 200)); } // the words Atlas wrote, not the ones that were in the box
      return startRef.current();
    },
    make: async (o) => {
      if (tab !== "motion") return "Open the Motion tab and I can make it there.";
      if (openMotion) return (await editHost.current?.make(o)) ?? "Open the motion first.";
      if (o.kind === "image" ? mpics.length >= 8 : ms.clips.length >= 4) return o.kind === "image" ? "This motion already has 8 pictures. Remove one first." : "This motion already has 4 clips. Remove one first.";
      const models = await api.get<{ models?: ImageModel[] }>("/api/models").then((r) => r.models ?? []).catch(() => [] as ImageModel[]);
      void makeAsset(api, { kind: o.kind, prompt: o.prompt, ratio: o.ratio ?? ms.aspect, defaults: ms.defaults, models, projectId: current?.id ?? null }).then(async (r) => {
        if (!r.ok) { setError(r.error); return; }
        if (r.asset.kind === "image") {
          const g = await api.get<{ imageUrl?: string | null }>(`/api/generations/${r.asset.id}`).catch(() => null);
          setMpics((l) => [...l, { type: "render" as const, id: r.asset.id, label: r.asset.label, url: g?.imageUrl ?? "" }].slice(0, 8));
        } else setMs((x) => ({ ...x, clips: [...x.clips, { id: r.asset.id, label: r.asset.label, duration: r.asset.sec ?? undefined }].slice(0, 4) }));
      });
      return "";
    },
    runTool: (id, p) => {
      if (tab === "motion" && id !== "set_tab") return openMotion ? (editHost.current?.run(id, p) ?? "Open the motion first.") : runComposer(id, p);
      if (id === "set_tab") { const w = String(p.tab ?? "").toLowerCase(); if (w === "3d" || w === "motion") { setTab(w); return ""; } return "Choose 3d or motion."; }
      if (id === "pick_3d_model") { const w = String(p.model ?? "").toLowerCase(); const hit = fitting.find((m) => m.id.toLowerCase() === w || m.label.toLowerCase() === w); if (!hit) return "That model isn't available for what is in the box."; setModelId(hit.id); return ""; }
      if (id === "set_3d_options") {
        const flag = (k: string) => (p[k] === undefined ? undefined : p[k] === true || p[k] === "true");
        const c = flag("colour_texture") ?? (p.on === undefined ? undefined : p.on !== false); if (c !== undefined) setColour(c);
        const r = flag("realistic_materials"); if (r !== undefined) setPbr(r);
        const d = flag("extra_detail"); if (d !== undefined) setDetailed(d);
        const g = flag("rig"); if (g !== undefined) { if (g && !model?.rig) return `${model?.label ?? "This model"} cannot be rigged.`; setRig(g); }
        if (p.leave_out !== undefined) setAvoid(String(p.leave_out).slice(0, 500));
        return "";
      }
      if (id === "show_model") { const hit = (items ?? []).find((i) => i.id === String(p.id ?? "") && i.fileUrl); if (!hit) return "I couldn't find that model."; setOpen(hit.id); return ""; }
      if (id === "add_to_shotmap") { if (!shown?.fileUrl || making) return "There is no finished model on the stage."; router.navigate({ pathname: "/video", params: { shotmap: shown.id, name: shown.name } }); return ""; }
      return "That tool isn't on this screen.";
    },
  });

  const chip = (label: string, opts: { icon?: ReactNode; chevron?: boolean; faded?: boolean; active?: boolean; grow?: boolean; onPress?: () => void } = {}) => (
    <Pressable key={label} onPress={opts.onPress} style={{ flexDirection: "row", alignItems: "center", justifyContent: opts.chevron ? "space-between" : "center", gap: 4, height: 36, paddingHorizontal: 9, borderRadius: 18, borderWidth: 1, borderColor: opts.active ? t.accent : t.line2, backgroundColor: opts.active ? `${t.accent}26` : t.card, opacity: opts.faded ? 0.55 : 1, ...(opts.grow ? { flexGrow: 1, flexShrink: 0 } : null) }}>
      {opts.icon ? <View style={{ flexShrink: 0 }}>{opts.icon}</View> : null}
      <Text numberOfLines={1} style={{ color: t.fg, fontSize: 14, fontWeight: "500", flexShrink: 1 }}>{label}</Text>
      {opts.chevron ? <ChevronDown size={12} color={t.fg} /> : null}
    </Pressable>
  );
  const atlas = <BoxAtlas on={agentOn} onSwitch={() => { const on = !agentOn; setAgentOn(on); if (on) setAtlasOpen(true); }} />;
  const field = useFieldStyle();

  const footer = (
    <View style={{ paddingHorizontal: 9, paddingTop: 8, paddingBottom: 21, backgroundColor: t.bg }}>
      <BoxCard>
        {tab === "motion" && mpics.length > 0 ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ flexGrow: 0 }}>{mpics.map((p, i) => <View key={p.id} style={{ width: 64, height: 64, borderRadius: 12, overflow: "hidden", borderWidth: 1, borderColor: t.line2 }}><Image source={pictureSource(p.url, headers)} style={{ width: "100%", height: "100%" }} contentFit="cover" /><View style={{ position: "absolute", left: 4, top: 4, minWidth: 18, paddingHorizontal: 4, height: 18, borderRadius: 9, backgroundColor: "rgba(0,0,0,0.65)", alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>{`@${i + 1}`}</Text></View><Pressable onPress={() => setMpics(mpics.filter((x) => x.id !== p.id))} style={{ position: "absolute", right: 3, top: 3, width: 20, height: 20, borderRadius: 10, backgroundColor: "rgba(0,0,0,0.65)", alignItems: "center", justifyContent: "center" }}><X size={12} color="#fff" /></Pressable></View>)}</ScrollView> : null}
        {tab === "3d" && picked.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ flexGrow: 0 }}>
            {picked.map((p, i) => (
              <View key={p.id} style={{ width: 64, height: 64, borderRadius: 12, overflow: "hidden", borderWidth: 1, borderColor: t.line2 }}>
                <Image source={pictureSource(p.imageUrl, headers)} style={{ width: "100%", height: "100%" }} contentFit="cover" />
                <View style={{ position: "absolute", left: 4, top: 4, minWidth: 18, paddingHorizontal: 4, height: 18, borderRadius: 9, backgroundColor: "rgba(0,0,0,0.65)", alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>{views[p.id] ?? i + 1}</Text></View>
                <Pressable accessibilityLabel={`Remove picture ${i + 1}`} onPress={() => setPicked(picked.filter((x) => x.id !== p.id))} style={{ position: "absolute", right: 3, top: 3, width: 20, height: 20, borderRadius: 10, backgroundColor: "rgba(0,0,0,0.65)", alignItems: "center", justifyContent: "center" }}><X size={12} color="#fff" /></Pressable>
              </View>
            ))}
          </ScrollView>
        ) : null}
        <TextInput value={prompt} onChangeText={setPrompt} multiline placeholder={tab === "3d" ? "Describe the model you imagine, or add a picture..." : "A 10-second logo reveal for a coffee brand, warm tones, steam rising..."} placeholderTextColor={t.placeholder} style={field} />
        {error ? <Text style={{ color: t.danger, fontSize: 14 }}>{error}</Text> : tab === "3d" && reason ? <Text style={{ color: t.muted, fontSize: 13 }}>{reason}</Text> : null}
        <BoxRow>
          <BoxPlus label="Add from your device" busy={upBusy > 0} text={upProg != null && upProg < 1 ? String(Math.round(upProg * 100)) : undefined} disabled={upBusy > 0} onSelect={(src) => void fromDevice(src)} />
          {tab === "3d" ? <>
            <BoxModel label="3D model" name={model?.label ?? "Model"} onPress={() => setSheet("model")} />
            <BoxIcon label={picked.length ? `Ingredients (${picked.length})` : "Ingredients"} icon={Layers} count={picked.length} onPress={() => setSheet("refs")} />
            <BoxIcon label="Open canvas" icon={Workflow} onPress={() => void openCanvas()} />
            <BoxMenu label="Settings" dot={detailed || pbr || poly !== null || !colour}>{(close) => (
              <>
                <MenuSwitch icon={Palette} name="Colour and texture" on={colour} onChange={(v) => { setColour(v); if (!v) setPbr(false); }} />
                <MenuSwitch icon={Focus} name="Extra detail" disabled={!colour} on={detailed && colour} onChange={setDetailed} />
                <MenuSwitch icon={Gem} name="Realistic materials" disabled={!colour} on={pbr && colour} onChange={setPbr} />
                {model && model.polyMax > 0
                  ? <MenuPad><Bar label="Detail" min={model.polyMin} max={model.polyMax} value={poly ?? model.polyDefault} text={`${(poly ?? model.polyDefault).toLocaleString()} faces`} onChange={(v) => setPoly(Math.round(v))} /></MenuPad>
                  : <MenuAct icon={Grid3x3} name="Detail" value="Fixed" disabled />}
                {poly !== null ? <MenuAct icon={RotateCcw} name="Use the default detail" onPress={() => setPoly(null)} /> : null}
                {mode === "text" && model?.id === "tripo_3d" ? <MenuField lines label="Things to leave out" value={avoid} onChange={setAvoid} placeholder="Leave out: blurry, flat, extra parts" /> : null}
                <MenuLine />
                <MenuSwitch icon={PersonStanding} name="Rig for animation" disabled={!model?.rig} on={!!(rig && model?.rig)} onChange={setRig} />
                <MenuAct icon={Clapperboard} name="Add to ShotMap" disabled={!(local || shown?.fileUrl)} onPress={() => close(() => { if (local) toShotMapLocal(); else if (shown?.fileUrl) router.navigate({ pathname: "/video", params: { shotmap: shown.id, name: shown.name } }); })} />
                <MenuAct icon={FolderOpen} name="Open your own 3D file" onPress={() => close(openOwn)} />
                {picked.length > 1 ? <>
                  <MenuLine /><MenuHead>Which side each picture shows</MenuHead>
                  {picked.map((p, i) => <MenuList key={p.id} icon={Rotate3d} name={`Picture ${i + 1}`} value={views[p.id] ?? ""} options={[...(views[p.id] ? [] : [{ id: "", label: "Any" }]), ...VIEW_ORDER.map((v) => ({ id: v, label: v }))]} onChange={(v) => { if (v) setView(p.id, v); }} />)}
                </> : null}
              </>
            )}</BoxMenu>
          </> : <>
            <BoxModel plain label="Brand kit" name={kit ? kit.name : "Brand kit"} icon={Palette} onPress={() => { void loadKits(); setSheet("m-kit"); }} />
            <BoxIcon label={mpics.length + ms.clips.length ? `Ingredients (${mpics.length + ms.clips.length})` : "Ingredients"} icon={Layers} count={mpics.length + ms.clips.length} onPress={() => setSheet("m-refs")} />
            <BoxIcon label="Templates" icon={LayoutTemplate} onPress={() => setSheet("m-templates")} />
            <BoxMenu label="Motion settings" dot={ms.audio.music || ms.audio.voice || ms.audio.sfx}>{() => (
              <>
                <MenuList icon={RectangleHorizontal} name="Aspect ratio" value={ms.aspect} options={MOTION_ASPECTS.map((a) => ({ id: a, label: a }))} onChange={(v) => setMs({ ...ms, aspect: v as MotionSettings["aspect"] })} />
                <MenuList icon={Clock} name="Length" value={String(ms.duration)} options={[{ id: "auto", label: "Auto" }, ...DURATIONS.map((d) => ({ id: String(d), label: d < 60 ? `${d} s` : "1 min" }))]} onChange={(v) => setMs({ ...ms, duration: v === "auto" ? "auto" : Number(v) })} />
                <MenuSwitch icon={Repeat} name="Loop" on={ms.loop} onChange={(loop) => setMs({ ...ms, loop })} />
                <MenuLine />
                {([["sfx", "Sound effects", AudioLines], ["music", "Music", Music], ["voice", "Voiceover", Mic]] as const).map(([k, name, icon]) => <MenuSwitch key={k} icon={icon} name={name} on={ms.audio[k]} onChange={(v) => setMs({ ...ms, audio: { ...ms.audio, [k]: v } })} />)}
                <MenuLine />
                <MenuMore>
                  <MenuList icon={SlidersHorizontal} name="Model" value={ms.model} options={MOTION_MODELS.map((x) => ({ id: x.id, label: x.name }))} onChange={(v) => setMs({ ...ms, model: v as MotionSettings["model"] })} />
                  <MenuList icon={ShieldCheck} name="Paid sound" value={ms.approval} options={[{ id: "ask", label: "Ask first" }, { id: "auto", label: "Auto approve" }]} onChange={(v) => setMs({ ...ms, approval: v as MotionSettings["approval"] })} />
                </MenuMore>
              </>
            )}</BoxMenu>
          </>}
          {atlas}
        </BoxRow>
        <BoxGo label={tab === "3d" ? "Make 3D model" : "Generate"} price={tab === "3d" && model?.credits ? String(model.credits) : null} ready={tab === "3d" ? canGo : !!prompt.trim()} busy={busy} disabled={tab === "3d" ? !canGo : !prompt.trim()} onPress={() => { if (tab === "3d") void go(); else void makeMotion(); }} />
      </BoxCard>
    </View>
  );

  return (
    <Page onRefresh={() => Promise.allSettled([load(), loadMotions(), loadKits()])} title="Design Studio" footer={tab === "motion" && openMotion ? dock : footer}>
      <AtlasPanel open={atlasOpen} onClose={() => setAtlasOpen(false)} />
      {tab === "motion" && openMotion ? <MotionEditor atlas={atlas} register={(h) => { editHost.current = h; }} id={openMotion} kits={kits} projectId={current?.id} uploadVideoFile={uploadVideoFile} onBack={() => setOpenMotion(null)} onRecreate={(r) => { setPrompt(r.prompt); setMs(cleanSettings(r.settings)); setMpics((r.settings.refs ?? []).map((x) => ({ type: x.type, id: x.id, label: x.label ?? "Picture", url: `${API_URL}/api/${x.type === "upload" ? "uploads" : "generations"}/${x.id}/thumb` }))); setOpenMotion(null); }} /> : <View style={{ alignItems: "center", gap: 16, marginTop: -4 }}>
        <Text style={{ color: t.muted, fontSize: 15 }}>3D models and motion graphics</Text>
        <GlassTabs value={tab} onChange={setTab} padX={26} items={[{ id: "3d", label: "3D", icon: (c) => <Box size={16} color={c} /> }, { id: "motion", label: "Motion", icon: (c) => <Clapperboard size={16} color={c} /> }]} style={{ alignSelf: "center" }} />
        <View style={{ width: "100%", aspectRatio: 16 / 9, borderRadius: 20, borderWidth: 1, borderStyle: tab === "3d" && !making && !shown?.fileUrl ? "dashed" : "solid", borderColor: t.line2, backgroundColor: t.card, alignItems: "center", justifyContent: "center", gap: 10, marginTop: 18, overflow: "hidden", shadowColor: "#000", shadowOpacity: t.mode === "dark" ? 0.5 : 0.12, shadowRadius: 30, shadowOffset: { width: 0, height: 18 } }}>
          {tab === "3d" && local && !making ? <Viewer3D ref={viewer} path="" b64={local.b64} ext={local.ext} label={local.name} wire={wire} grid={grid} bg={bg} bright={bright} onInfo={setInfo} onNote={setNote} />
            : tab === "3d" && making ? <><ActivityIndicator color={t.accent} /><Text style={{ color: t.muted, fontSize: 13 }}>Making your model…</Text></>
            : tab === "3d" && shown?.fileUrl ? <Viewer3D ref={viewer} path={shown.fileUrl.startsWith("/") ? shown.fileUrl : new URL(shown.fileUrl).pathname} label={shown.name} wire={wire} grid={grid} bg={bg} bright={bright} onInfo={setInfo} onNote={setNote} />
            : <>{tab === "3d" ? <Box size={30} color={t.muted} strokeWidth={1.4} /> : <MonitorPlay size={30} color={t.muted} strokeWidth={1.4} />}<Text style={{ color: t.muted, fontSize: 13 }}>{tab === "3d" ? "Your model appears here" : "Your motion appears here"}</Text></>}
        </View>
        {tab === "3d" && local && !making ? (
          <View style={{ alignSelf: "stretch", flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text numberOfLines={1} style={{ color: t.fg, fontSize: 16, fontWeight: "600", flex: 1 }}>{local.name} <Text style={{ color: t.muted, fontSize: 13, fontWeight: "400" }}>on this device only</Text></Text>
            <CloseButton onPress={() => setLocal(null)} />
          </View>
        ) : null}
        {tab === "3d" && local && !making ? (
          <View style={{ alignSelf: "stretch", gap: 10 }}>
            <View style={{ flexDirection: "row", gap: 6 }}>
              {chip("3D tools", { icon: <Rotate3d size={14} color={t.fg} />, onPress: () => setSheet("tools") })}
              {chip("Picture", { icon: <Camera size={14} color={t.fg} />, onPress: () => viewer.current?.still() })}
            </View>
            {note ? <Text style={{ color: t.muted, fontSize: 13 }}>{note}</Text> : null}
          </View>
        ) : null}
        {tab === "3d" && !local && !making && shown?.fileUrl ? (
          <View style={{ alignSelf: "stretch", gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              {rename === null ? <Text numberOfLines={1} style={{ color: t.fg, fontSize: 16, fontWeight: "600", flex: 1 }}>{shown.name}</Text>
                : <TextInput value={rename} autoFocus onChangeText={setRename} onSubmitEditing={async () => { const n = rename.trim(); setRename(null); if (n && n !== shown.name) { try { await api.patch(`/api/design/3d/${shown.id}`, { name: n }); await load(); } catch (e) { setNote(errText(e)); } } }} style={{ flex: 1, color: t.fg, fontSize: 16, borderBottomWidth: 1, borderBottomColor: t.line2, paddingVertical: 2 }} />}
              <Pressable accessibilityLabel="Rename" onPress={() => setRename(shown.name)} style={{ padding: 6 }}><Pencil size={16} color={t.fg} /></Pressable>
              <ReportLink kind="model3d" targetId={shown.id} size={16} box={28} />
              <Pressable accessibilityLabel="Download .glb" onPress={() => viewer.current?.download("glb")} style={{ padding: 6 }}><Download size={16} color={t.fg} /></Pressable>
              <Pressable accessibilityLabel={sure ? "Confirm delete" : "Delete"} onPress={async () => { if (!sure) { setSure(true); setTimeout(() => setSure(false), 3000); return; } setSure(false); try { await api.del(`/api/design/3d/${shown.id}`); setOpen(null); await load(); } catch (e) { setNote(errText(e)); } }} style={{ padding: 6 }}><Trash2 size={16} color={sure ? t.danger : t.fg} /></Pressable>
            </View>
            <View style={{ flexDirection: "row", gap: 6 }}>
              {chip("3D tools", { icon: <Rotate3d size={14} color={t.fg} />, onPress: () => setSheet("tools") })}
              {chip("Picture", { icon: <Camera size={14} color={t.fg} />, onPress: () => viewer.current?.still() })}
            </View>
            {note ? <Text style={{ color: t.muted, fontSize: 13 }}>{note}</Text> : null}
          </View>
        ) : null}
        {tab === "3d" && (items ?? []).slice(0, 1).filter((i) => i.status === "failed").map((i) => <Text key={i.id} style={{ color: t.danger, fontSize: 14 }}>{i.error}</Text>)}
        {tab === "3d" && (items ?? []).filter((i) => i.status === "completed").length > 0 ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {(items ?? []).filter((i) => i.status === "completed").slice(0, 5).map((i) => (
              <Pressable key={i.id} accessibilityLabel={i.name} onPress={() => setOpen(i.id)} style={{ width: 40, height: 40, borderRadius: 999, borderWidth: shown?.id === i.id ? 2 : 1, borderColor: shown?.id === i.id ? t.accent : t.line2, backgroundColor: t.card, alignItems: "center", justifyContent: "center" }}><Box size={18} color={t.fg} /></Pressable>
            ))}
            <Pressable accessibilityLabel="See all in your Library" onPress={() => router.navigate("/library")} style={{ width: 40, height: 40, borderRadius: 999, borderWidth: 1, borderStyle: "dashed", borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><ArrowRight size={16} color={t.fg} /></Pressable>
          </View>
        ) : null}
        {tab === "motion" ? (
          <View style={{ alignSelf: "stretch", gap: 8 }}>
            {(motions ?? []).length ? <Text style={{ color: t.muted2, fontSize: 12, fontWeight: "700", letterSpacing: 1.1 }}>YOUR MOTIONS</Text> : null}
            {(motions ?? []).slice(0, 12).map((x) => (
              <Pressable key={x.id} onPress={() => setOpenMotion(x.id)} style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: t.line }}>
                <View style={{ flex: 1 }}><Text numberOfLines={1} style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>{x.title}</Text><Text style={{ color: t.muted, fontSize: 13 }}>{x.aspect} · {x.versions} version{x.versions === 1 ? "" : "s"}</Text></View>
                <ArrowRight size={15} color={t.muted} />
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>}
      <VideoRefsSheet open={sheet === "m-refs"} onClose={() => setSheet("")} title="Ingredients" projectId={current?.id} pics={mpics} onPics={setMpics} picMax={8} clips={ms.clips.map((c) => ({ type: "render" as const, id: c.id, label: c.label ?? "Clip", url: "", sec: c.duration ?? null }))} onClips={(l) => setMs((x) => ({ ...x, clips: l.map((c) => ({ id: c.id, label: c.label, duration: c.sec ?? undefined })) }))} clipMax={4} sounds={[]} onSounds={() => {}} soundMax={0} />
      <Sheet open={sheet === "m-templates"} onClose={() => setSheet("")} title="Templates">
        <Text style={{ color: t.muted, fontSize: 15 }}>Start from a template</Text>
        {TEMPLATES.map((x) => (
          <Pressable key={x.id} accessibilityRole="menuitem" onPress={() => { setPrompt(x.prompt); setMs({ ...ms, aspect: x.aspect, duration: x.duration, loop: x.id === "loop" }); setSheet(""); }} style={{ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 44, paddingVertical: 6 }}>
            <TemplateArt id={x.id} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ color: t.fg, fontSize: 17, fontWeight: "600" }}>{x.name}</Text>
              <Text style={{ color: t.muted, fontSize: 15 }}>{`${x.aspect} · ${x.duration}s`}</Text>
            </View>
          </Pressable>
        ))}
      </Sheet>
      <Sheet open={sheet === "m-kit"} onClose={() => setSheet("")} title="Brand kit" tall>
        <Row label="No brand kit" selected={!ms.brandKitId} onPress={() => { setMs({ ...ms, brandKitId: null }); setSheet(""); }} />
        {kits.map((k) => <Row key={k.id} label={k.name} sub={k.colors.join("  ")} selected={ms.brandKitId === k.id} onPress={() => { setMs({ ...ms, brandKitId: k.id }); setSheet(""); }} />)}
        <Text style={{ color: t.muted2, fontSize: 12, fontWeight: "700", letterSpacing: 1.1, marginTop: 6 }}>CREATE FROM A WEBSITE</Text>
        <TextInput value={kitUrl} onChangeText={setKitUrl} autoCapitalize="none" keyboardType="url" placeholder="https://yourbrand.com" placeholderTextColor={t.placeholder} style={{ color: t.fg, fontSize: 16, borderWidth: 1, borderColor: t.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 }} />
        <Text style={{ color: t.muted2, fontSize: 12, fontWeight: "700", letterSpacing: 1.1 }}>OR DESCRIBE IT</Text>
        <TextInput value={kitText} onChangeText={setKitText} multiline placeholder="Confident and minimal. Deep blue and white, fast cuts." placeholderTextColor={t.placeholder} style={{ color: t.fg, fontSize: 16, minHeight: 60, borderWidth: 1, borderColor: t.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, textAlignVertical: "top" }} />
        {kitErr ? <Text style={{ color: t.danger, fontSize: 14 }}>{kitErr}</Text> : null}
        <Pressable disabled={kitBusy || (!kitUrl.trim() && !kitText.trim())} onPress={async () => { setKitBusy(true); setKitErr(""); try { const r = await api.post<{ id: string }>("/api/design/brand-kits", { name: "My brand", ...(kitUrl.trim() ? { fromUrl: kitUrl.trim() } : { fromText: kitText }) }); await loadKits(); setMs((x) => ({ ...x, brandKitId: r.id })); setKitUrl(""); setKitText(""); setSheet(""); } catch (e) { setKitErr(errText(e)); } finally { setKitBusy(false); } }} style={{ height: 42, borderRadius: 21, backgroundColor: kitUrl.trim() || kitText.trim() ? t.accent : t.line2, alignItems: "center", justifyContent: "center" }}>{kitBusy ? <ActivityIndicator color={t.onAccent} /> : <Text style={{ color: kitUrl.trim() || kitText.trim() ? t.onAccent : t.muted, fontSize: 15, fontWeight: "600" }}>Create brand kit</Text>}</Pressable>
      </Sheet>
      <Sheet open={sheet === "model"} onClose={() => { setSheet(""); setMq(""); }} tall>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={{ color: t.fg, fontSize: 18, fontWeight: "700" }}>3D model</Text>
          <CloseButton onPress={() => { setSheet(""); setMq(""); }} />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 42, paddingHorizontal: 12, borderRadius: 21, borderWidth: 1, borderColor: t.line, backgroundColor: t.input }}>
          <Search size={16} color={t.muted} />
          <TextInput value={mq} onChangeText={setMq} placeholder="Search" placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 16 }} />
        </View>
        {(() => {
          const term = mq.trim().toLowerCase();
          const list = models.filter((m) => !term || `${m.label} ${m.maker} ${m.blurb}`.toLowerCase().includes(term));
          if (!list.length) return <Text style={{ color: t.muted, fontSize: 15 }}>{`No model matches "${mq}".`}</Text>;
          return Array.from(new Set(list.map((m) => m.maker))).map((mk) => (
            <View key={mk} style={{ gap: 4 }}>
              <Text style={{ color: t.muted2, fontSize: 12, fontWeight: "700", letterSpacing: 1.1 }}>{mk.toUpperCase()}</Text>
              {list.filter((m) => m.maker === mk).map((m) => (
                <Pressable key={m.id} onPress={() => { setModelId(m.id); setSheet(""); setMq(""); }} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 10, paddingVertical: 10, borderRadius: 12, backgroundColor: model?.id === m.id ? t.active : "transparent" }}>
                  <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontSize: 16, fontWeight: "600" }}>{m.label}</Text>{m.blurb ? <Text style={{ color: t.muted, fontSize: 13 }}>{m.blurb}</Text> : null}</View>
                  {m.credits != null ? <Text style={{ color: t.muted, fontSize: 14 }}>{m.credits}</Text> : null}
                  {model?.id === m.id ? <Check size={16} color={t.fg} /> : null}
                </Pressable>
              ))}
            </View>
          ));
        })()}
      </Sheet>
      {/* The website's Ingredients picker for the 3D tab: Ingredients, Assets, My images tabs; several pictures up to the model's limit. */}
      <VideoRefsSheet open={sheet === "refs"} onClose={() => setSheet("")} title="Ingredients" projectId={current?.id}
        pics={picked.map((p) => ({ type: p.type ?? "upload", id: p.id, label: p.name, url: p.imageUrl }))}
        onPics={(l) => setPicked(l.slice(0, maxPics).map((p) => ({ id: p.id, imageUrl: p.url, name: p.label, type: p.type })))} picMax={maxPics} clips={[]} onClips={() => {}} clipMax={0} sounds={[]} onSounds={() => {}} soundMax={0} />
      <Sheet open={sheet === "tools"} onClose={() => setSheet("")} title="3D tools">
        <Text style={{ color: t.muted, fontSize: 15 }}>{local?.name ?? shown?.name}</Text>
        {(() => {
          const pill = (l: string, on: boolean, f?: () => void, soon?: boolean) => (
            <Pressable key={l} disabled={!f} onPress={f} style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: on ? t.accent : t.line2, backgroundColor: on ? t.active : t.card, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8, opacity: soon ? 0.6 : 1 }}>
              <Text style={{ color: t.fg, fontSize: 15, fontWeight: "500" }}>{l}</Text>
              {soon ? <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}><Text style={{ color: t.muted, fontSize: 11, fontWeight: "600", letterSpacing: 0.6 }}>SOON</Text></View> : null}
            </Pressable>
          );
          const label = (x: string) => <Text style={{ color: t.muted2, fontSize: 13, fontWeight: "600", letterSpacing: 1.1, marginTop: 4 }}>{x}</Text>;
          const row = (kids: ReactNode) => <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{kids}</View>;
          return (
            <>
              {label("VIEW")}
              {row([pill("Wireframe", wire, () => setWire(!wire)), pill("Grid", grid, () => setGrid(!grid)), pill("Light", bright, () => setBright(!bright)), pill("Picture", false, () => viewer.current?.still()), pill(`Background: ${bg}`, false, () => setBg(bg === "dark" ? "light" : bg === "light" ? "studio" : "dark"))])}
              {info ? <>{label("INFO")}{row([`${info.faces.toLocaleString()} faces`, `${info.parts} ${info.parts === 1 ? "part" : "parts"}`, `${(info.w * 100).toFixed(0)} × ${(info.h * 100).toFixed(0)} × ${(info.d * 100).toFixed(0)}`].map((x) => pill(x, false)))}</> : null}
              {label("DOWNLOAD AS")}
              {row(FORMATS.map(([id, l]) => pill(l, false, () => { viewer.current?.download(id); setSheet(""); })))}
              {label("COMING SOON")}
              {row(["Retexture", "Remesh", "Animate", "Versions"].map((x) => pill(x, false, undefined, true)))}
            </>
          );
        })()}
      </Sheet>
    </Page>
  );
}
