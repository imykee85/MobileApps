import { AgentBall } from "@/components/NavIcons";
import { AttachTile } from "@/components/AttachTile";
import { useFloatingAtlas } from "@/lib/atlas/float";
import { pickFromSource, type Source } from "@/lib/device-pick";
import { PlusMenu } from "@/components/PlusMenu";
import { useSendPicture } from "@/lib/pick-upload";
import * as SecureStore from "expo-secure-store";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { takeHandoff } from "@/lib/handoff";
import type { ReactNode } from "react";
import { ArrowRight, ArrowUp, Camera as CameraIcon, Eraser, Pencil, ScanFace, Sun, ZoomIn, ChevronDown, ChevronLeft, ChevronRight, Shuffle, Image as ImageIcon, Layers, Minus, Plus, Sprout, Workflow } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { AttachmentViewer, type Viewed } from "@/components/AttachmentViewer";
import { Image } from "expo-image";
import { Page } from "@/components/Shell";
import { RenderDetails, ratioOf } from "@/components/RenderDetails";
import { ModelPicker } from "@/components/ModelPicker";
import { useDraftList, useDraftText } from "@/lib/draft";
import { MenuPick } from "@/components/MenuPick";
import { AtlasPanel } from "@/components/AtlasPanel";
import { reportEvent, useAtlasHost, type ControlPatch } from "@/lib/atlas/store";
import { toolLines, type ToolDef } from "@/lib/atlas/tools";
import { VariationsPanel } from "@/components/tools/Variations";
import { ImageEditor } from "@/components/tools/ImageEditor";
import { CameraPanel, LayersPanel, RelightPanel, SkinPanel, UpscalePanel, type CameraRun, type RelightRun, type SkinRun } from "@/components/tools/Panels";
import { CAMERA, RELIGHT, toolModel, toolPrompt, toolTier, type ToolId, type ToolOption } from "@/lib/tools/picture-tools";
import { cameraPrompt } from "@/lib/tools/camera-prompt";
import { relightPrompt } from "@/lib/tools/relight-prompt";
import { skinPrompt } from "@/lib/tools/skin-prompt";
import { Chip, Muted, Sheet, Tile } from "@/components/kit";
import { errText, useApi } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { useRenders } from "@/lib/hooks";
import { taskPrice, type PictureTask } from "@/lib/nano3";
import { fmtCredits } from "@/lib/credit-units";
import { RATIOS, TIERS, tiersFor, pickModel, price, tierResolution } from "@/lib/image-start";
import { VideoRefsSheet } from "@/components/VideoRefsSheet";
import { IngredientDialog } from "@/components/IngredientDialog";
import { SoulIdSheet, type SoulVersion } from "@/components/SoulIdSheet";
import { MentionMenu } from "@/components/MentionMenu";
import { resolveMentions } from "@/lib/mentions";
import { useSession } from "@/lib/session";
import type { ImageModel, Render } from "@/lib/types";
import { useTheme } from "@/theme";
import { newId, randomInt } from "@/lib/id";

type Ref = { id: string; imageUrl: string; name: string; type?: "render" };

const REPORTED = new Set<string>();
export default function ImageStudio() {
  const t = useTheme();
  const api = useApi();
  const router = useRouter();
  const { current } = useSession();
  const [addingPic, setAddingPic] = useState(false);
  const { items, reload } = useRenders({ projectId: current?.id, kind: "image", limit: 24, enabled: !!current });
  const [models, setModels] = useState<ImageModel[]>([]);
  const [model, setModel] = useState<ImageModel | null>(null); // null = Auto
  const [ratio, setRatio] = useState("1:1");
  const [tier, setTier] = useState("1k");
  const [clearBg, setClearBg] = useState(false); // Transparent background (models that can)
  const [seedOn, setSeedOn] = useState(false);
  const [seedText, setSeedText] = useState("");
  const [agentOn, setAgentOn] = useState(false);
  const [atlasOpen, setAtlasOpen] = useState(false);
  useFloatingAtlas(agentOn && !atlasOpen, () => setAtlasOpen(true));
  const [credits, setCredits] = useState<{ freeImages?: number } | null>(null);
  useEffect(() => { api.get<{ freeImages?: number }>("/api/credits").then(setCredits).catch(() => {}); }, [api]);
  const [panel, setPanel] = useState<"" | "skin" | "light" | "cam" | "var" | "edit" | "up" | "layers">(""); // not kept: the picture it worked on is not kept either, so an old panel would open by itself over the next picture
  const [upAvailable, setUpAvailable] = useState(false);
  const [asSvg, setAsSvg] = useState(false); // Layered SVG (Nano Banana 3)
  const nanoFor = (task: PictureTask) => models.find((m) => m.tasks?.includes(task)) ?? null; // Nano Banana 3, for the tools that are switched on
  const svgPrice = asSvg && model?.tasks?.includes("svg") ? taskPrice("svg", model.prices, tier) : null; // it costs more than a picture, so the button says so
  const upNano = nanoFor("upscale"), layerModel = nanoFor("layers");
  useEffect(() => { api.get<{ available?: boolean }>("/api/upscale/quote").then((d) => setUpAvailable(!!d?.available)).catch(() => {}); }, [api]);
  const [submitting, setSubmitting] = useState(false);
  const [toolErr, setToolErr] = useState("");
  const [toolNote, setToolNote] = useState("");
  const [qty, setQty] = useState(1);
  const { prompt: carried, tool: toolParam, panel: panelParam } = useLocalSearchParams<{ prompt?: string; tool?: string; panel?: string }>();
  const [prompt, setPrompt] = useDraftText("image");
  const [caret, setCaret] = useState(1e6); // where the text cursor is, for the @names
  useEffect(() => { if (carried) setPrompt(carried); }, [carried, setPrompt]);
  const [refs, setRefs] = useDraftList<Ref>("image-refs");
  // A prompt sent on from another screen, with the pictures it was written about, takes the place of what was left in the box.
  useFocusEffect(useCallback(() => {
    const h = takeHandoff("image");
    if (!h) return;
    if (h.prompt) setPrompt(h.prompt);
    setRefs((h.pictures ?? []).map((p) => ({ id: p.id, imageUrl: p.url ?? "", name: p.label, ...(p.type === "render" ? { type: "render" as const } : {}) })));
  }, [setPrompt, setRefs]));
  const [viewing, setViewing] = useState<Viewed | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sheetKeep, setSheetKeep] = useDraftText("image-sheet"); // open sheet and tool panel are kept too
  const sheet = sheetKeep as "" | "model" | "ratio" | "refs";
  const setSheet = (v: "" | "model" | "ratio" | "refs") => setSheetKeep(v);
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => { if (toolParam) setSelected(toolParam); }, [toolParam]);
  const [open, setOpen] = useState<Render | null>(null);
  // Soul ID (Soul models only): the trained character and how closely to follow it, kept per Soul version like the website's localStorage.
  const soulVersion: SoulVersion | null = model?.id === "soul" ? "v1" : model?.id === "soul_v2" ? "v2" : model?.id === "soul_cinema" ? "cinema" : null;
  const [soul, setSoul] = useState<{ id: string; name: string } | null>(null);
  const [soulStrength, setSoulStrength] = useState(1);
  const [soulOpen, setSoulOpen] = useState(false);
  useEffect(() => {
    if (!soulVersion) { setSoul(null); return; }
    SecureStore.getItemAsync(`eclipse-soul-id-${soulVersion}`).then((v) => { try { const x = v ? JSON.parse(v) : null; setSoul(x && typeof x.id === "string" ? x : null); } catch { setSoul(null); } }).catch(() => setSoul(null));
  }, [soulVersion]);
  const pickSoul = (id: string | null, name?: string) => {
    const v = id ? { id, name: name ?? "Soul ID" } : null;
    setSoul(v);
    if (soulVersion) (v ? SecureStore.setItemAsync(`eclipse-soul-id-${soulVersion}`, JSON.stringify(v)) : SecureStore.deleteItemAsync(`eclipse-soul-id-${soulVersion}`)).catch(() => {});
  };

  useEffect(() => { api.get<{ models: ImageModel[] }>("/api/models").then((r) => setModels(r.models ?? [])).catch(() => {}); }, [api]);

  const shown = items.find((r) => r.id === selected) ?? null; // empty until a picture is made or one is tapped in the history row, like the website
  const ratios = useMemo(() => (model ? RATIOS.filter((r) => r === "auto" || model.ratios.includes(r)) : RATIOS), [model]);
  useEffect(() => { if (!ratios.includes(ratio)) setRatio(ratios[0] ?? "1:1"); }, [ratios, ratio]);
  const needsPicture = !!model?.requiresReference && refs.length === 0;
  const seedSpec = model?.seed as { supported: boolean; min?: number; max?: number } | undefined;
  const seedSupported = model ? !!seedSpec?.supported : true; // with Auto, models that take a seed are preferred while the switch is on
  const seedLive = seedOn && seedSupported;
  const seedNum = /^\d+$/.test(seedText) ? Number(seedText) : null;
  const seedBad = seedLive && !!seedSpec && seedText !== "" && (seedNum == null || (seedSpec.min != null && seedNum < seedSpec.min) || (seedSpec.max != null && seedNum > seedSpec.max));
  const randomizeSeed = () => setSeedText(String(randomInt(seedSpec?.min ?? 1, seedSpec?.max ?? 1_000_000)));
  const tierOk = (id: string) => !model || !!tierResolution(model.resolutions, id);
  const tierDisabled = !!model && !model.resolutions.length;
  // Kept pictures are shown from our own address: the storage links they came with stop working after a few minutes.
  const refPath = (r: Ref) => `${API_URL}/api/${r.type === "render" ? "generations" : "uploads"}/${r.id}`;
  async function openRef(r: Ref, i: number) { setViewing({ kind: "picture", uri: `${refPath(r)}/file`, headers: await api.headers(), name: `Picture ${i + 1}` }); }
  async function openCanvas() {
    const text = prompt.trim();
    if ((!text && !refs.length) || !current) { router.push("/canvas"); return; }
    try {
      const textId = newId("n-"), genId = newId("n-");
      const data = { nodes: [{ id: textId, type: "text", position: { x: 0, y: 0 }, data: { text } }, { id: genId, type: "generator", position: { x: 420, y: 0 }, data: { ratio, qty, tier, model: model?.id ?? "auto", refs: refs.map((r) => ({ type: r.type ?? "upload", id: r.id, label: r.name })) } }], edges: [{ id: `e-${textId}-${genId}-description`, source: textId, sourceHandle: "out", target: genId, targetHandle: "description" }], viewport: null };
      const r = await api.post<{ item: { id: string } }>("/api/canvases", { projectId: current.id, name: text.replace(/\s+/g, " ").slice(0, 40) || "From Image Studio", data, thumbId: null });
      router.push({ pathname: "/canvas", params: { c: r.item.id } });
    } catch { router.push("/canvas"); }
  }

  async function generate() {
    if (!prompt.trim() || busy) return;
    if (!current) { setError("Create a project on the Dashboard first."); return; }
    setBusy(true); setError("");
    try {
      // @names in the prompt attach the named pictures as references (sounds do not belong in an image).
      const named = await resolveMentions(api, prompt);
      if (named.error) { setError(named.error); return; }
      const extra = named.pics.filter((n) => !refs.some((r) => r.id === n.id));
      const batchId = newId();
      const send = async (i: number, base: number | null) => {
        const m = pickModel(models, model, ratio, tier, refs.length + extra.length);
        if (!m) throw new Error("No image model is available right now.");
        const sp = m.seed as { supported: boolean; min?: number; max?: number };
        const lock = seedOn && !!sp?.supported;
        const lo = sp?.min ?? 1, hi = sp?.max ?? 1000000;
        const seed = lock && base != null ? lo + ((base - lo + i) % (hi - lo + 1)) : undefined;
        return api.post<{ id: string; seed?: number }>("/api/generate", { prompt: prompt.trim(), aspectRatio: ratio, model: m.id, batchId, resolution: m.resolutions.length ? tierResolution(m.resolutions, tier) : undefined, projectId: current?.id, references: [...refs.map((r) => ({ type: r.type ?? "upload", id: r.id })), ...extra], ...(asSvg && m.tasks?.includes("svg") ? { task: "svg" } : clearBg && m.transparent ? { transparent: true } : {}), ...(soul && soulVersion && /^soul/.test(m.id) ? { soulId: soul.id, soulStrength } : {}), ...(lock ? { lockSeed: true, ...(seed != null ? { seed } : {}) } : {}) }).then((x) => ({ ok: true as const, x })).catch((e) => ({ ok: false as const, e }));
      };
      let results: Awaited<ReturnType<typeof send>>[] = [];
      if (seedOn && seedNum == null && seedSupported) {
        const r0 = await send(0, null); results.push(r0);
        const base = r0.ok && typeof r0.x.seed === "number" ? r0.x.seed : null;
        results.push(...await Promise.all(Array.from({ length: qty - 1 }, (_, i) => send(i + 1, base))));
      } else results = await Promise.all(Array.from({ length: qty }, (_, i) => send(i, seedNum)));
      const bad = results.find((r) => !r.ok);
      if (bad && !bad.ok) setError(errText(bad.e));
      const first = results.find((r) => r.ok);
      if (first && first.ok) { setSelected(first.x.id); setPrompt(""); }
      reload();
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }
  const genRef = useRef<() => void>(() => {});
  function atlasApply(p: ControlPatch) {
    const set: string[] = [], refused: string[] = [];
    let m = model;
    if (p.model) {
      const want = p.model.trim().toLowerCase();
      if (want === "auto") { setModel(null); m = null; set.push("Model Auto"); }
      else { const hit = models.find((x) => x.id.toLowerCase() === want || x.label.toLowerCase() === want); if (hit) { setModel(hit); m = hit; set.push(`Model ${hit.label}`); } else refused.push(`The model "${p.model}" isn't in the list.`); }
    }
    if (p.ratio) { const r = p.ratio.trim(); if (r === "auto" || (m ? m.ratios : RATIOS).includes(r)) { setRatio(r); set.push(r === "auto" ? "Aspect ratio Auto" : `Aspect ratio ${r}`); } else refused.push(`${r} isn't an aspect ratio this model makes.`); }
    if (p.count != null) { const n = Math.min(4, Math.max(1, Math.round(p.count))); setQty(n); set.push(`${n} image${n > 1 ? "s" : ""}`); }
    if (p.quality) { const q = p.quality.trim().toLowerCase(); if (TIERS.some((x) => x.id === q) && (!m || !m.resolutions.length || tierResolution(m.resolutions, q))) { setTier(q); set.push(`Quality ${q.toUpperCase()}`); } else refused.push(`${p.quality} quality isn't available for this model.`); }
    if (p.fixed_seed != null) { if (!m || (m.seed as { supported?: boolean })?.supported) { setSeedOn(!!p.fixed_seed); set.push(`Fixed seed ${p.fixed_seed ? "on" : "off"}`); } else refused.push("This model doesn't support a fixed seed."); }
    if (p.prompt) { setPrompt(p.prompt); set.push("Prompt"); }
    return { set, refused };
  }
  const imageScreen = (): string[] => {
    const open2 = [panel === "var" && "the Variations window", panel === "edit" && "the picture editor", panel === "up" && "the Upscale panel", panel === "light" && "the Relight panel", panel === "cam" && "the Change camera panel", panel === "skin" && "the Skin enhancer panel"].filter(Boolean);
    const recent = items.filter((g) => g.status === "completed" && g.imageUrl).slice(0, 5);
    return [
      busy ? "A picture is being made: the preview shows a spinner." : toolPic ? `The preview shows a finished picture (you can see it): "${toolPic.prompt.slice(0, 120)}", ${toolPic.aspectRatio ?? ""}.` : "The preview is empty: no picture is selected.",
      toolPic ? "The tool tray above the prompt box is open: Edit, Variations, Relight, Change camera, Skin enhancer, Upscale, Remove background." : "The tool tray is hidden until a finished picture is in the preview.",
      open2.length ? `Open now: ${open2.join(", ")}.` : "No panel or window is open.",
      recent.length ? `Recent pictures under the preview (id = prompt): ${recent.map((g) => `${g.id} = ${g.prompt.slice(0, 40)}${toolPic && g.id === toolPic.id ? " (shown)" : ""}`).join("; ")}.` : "",
      refs.length ? `${refs.length} ingredient picture${refs.length > 1 ? "s" : ""} in the prompt box.` : "No ingredient pictures in the prompt box.",
    ].filter(Boolean) as string[];
  };
  const imageTools = (): ToolDef[] => {
    const pic = !!toolPic, need = "needs a finished picture in the preview", free = !submitting && !busy;
    const editing = (k: ToolId) => !!toolModel(models, k);
    return [
      { id: "edit_picture", label: "Edit", does: "Opens the picture editor on the picture in the preview: change it with words (Prompt, Visual pins) or retouch a selected area (Replace, Erase). The person draws selections and presses the editor's own buttons.", ready: pic, reason: need },
      { id: "variations", label: "Variations", does: "Opens the Variations window: a set of controlled versions of the picture (several modes) with a contact sheet. The person picks the mode and presses Make.", ready: pic && free, reason: pic ? "a picture is being made" : need },
      { id: "relight", label: "Relight", params: `look (optional): ${RELIGHT.map((o) => o.id).join(", ")}`, does: "Makes a NEW picture lit differently; the original stays. With a look it runs at once (uses credits); without one it opens the light placement panel.", ready: pic && free && editing("relight"), reason: pic ? "a picture is being made, or no editing model is connected" : need },
      { id: "change_camera", label: "Change camera", params: `angle (optional): ${CAMERA.map((o) => o.id).join(", ")}`, does: "Makes a NEW picture of the same moment from another camera position. With an angle it runs at once (uses credits); without one it opens the camera panel.", ready: pic && free && editing("camera"), reason: pic ? "a picture is being made, or no editing model is connected" : need },
      { id: "skin_enhancer", label: "Skin enhancer", does: "Opens the Skin enhancer panel: natural, realistic skin on a portrait. The person sets the options and presses Make.", ready: pic && free, reason: pic ? "a picture is being made" : need },
      { id: "upscale", label: "Upscale", does: "A sharper, higher-resolution copy of the picture (uses credits). Runs at once, or opens the Upscale panel where the real upscaler is on.", ready: pic && free && (upAvailable || editing("upscale")), reason: pic ? "a picture is being made, or no upscaler is connected" : need },
      { id: "remove_background", label: "Remove background", does: "A new picture of the subject on a plain white background (uses credits).", ready: pic && free && editing("removebg"), reason: pic ? "a picture is being made, or no editing model is connected" : need },
      { id: "show_picture", label: "Show a picture", params: "id: one of the recent picture ids on screen", does: "Puts an earlier picture from the five under the preview into the preview, so the tools work on it.", ready: items.some((g) => g.status === "completed" && g.imageUrl), reason: "there are no earlier pictures" },
      { id: "use_as_ingredient", label: "Use as ingredient", does: "Adds the picture in the preview to the prompt box as an ingredient (a reference the next picture is made from).", ready: pic && refs.length < 8, reason: pic ? "the box already holds 8 pictures" : need },
      { id: "clear_ingredients", label: "Clear ingredients", does: "Takes every ingredient picture out of the prompt box.", ready: refs.length > 0, reason: "there are no ingredients" },
      { id: "open_canvas", label: "Open canvas", does: "Moves the prompt into a new canvas (a node board), wired into an image generator.", ready: true },
    ];
  };
  async function runImageTool(tool: string, p: Record<string, unknown>): Promise<string> {
    const def = imageTools().find((d) => d.id === tool);
    if (!def) return "That tool isn't on this screen.";
    if (!def.ready) return `It can't run now: ${def.reason ?? "not available"}.`;
    const str = (k: string) => (typeof p[k] === "string" ? (p[k] as string).trim().toLowerCase() : "");
    switch (tool) {
      case "edit_picture": setAtlasOpen(false); setPanel("edit"); return "";
      case "variations": setAtlasOpen(false); setPanel("var"); return "";
      case "skin_enhancer": setAtlasOpen(false); setToolErr(""); setPanel("skin"); return "";
      case "relight": { const o = RELIGHT.find((x) => x.id === str("look")); if (o) return runTool("relight", o); setAtlasOpen(false); setToolErr(""); setPanel("light"); return ""; }
      case "change_camera": { const o = CAMERA.find((x) => x.id === str("angle")); if (o) return runTool("camera", o); setAtlasOpen(false); setToolErr(""); setPanel("cam"); return ""; }
      case "upscale": if (upAvailable || upNano) { setAtlasOpen(false); setPanel("up"); return ""; } return runTool("upscale");
      case "remove_background": return runTool("removebg");
      case "show_picture": { const hit = items.find((g) => g.id === (typeof p.id === "string" ? p.id : "") && g.status === "completed" && g.imageUrl); if (!hit) return "I couldn't find that picture."; setSelected(hit.id); return ""; }
      case "use_as_ingredient": if (!toolPic) return "There is no picture in the preview."; setRefs((l) => (l.some((r) => r.id === toolPic.id) ? l : [...l, { id: toolPic.id, imageUrl: toolPic.imageUrl ?? "", name: toolPic.prompt.slice(0, 40), type: "render" as const }])); return "";
      case "clear_ingredients": setRefs([]); return "";
      case "open_canvas": await openCanvas(); return "";
    }
    return "That tool isn't on this screen.";
  }
  useAtlasHost({
    page: "studio",
    context: () => ({
      prompt, ratio, qty, model: model ? model.label : "Auto", ingredients: refs.length,
      settings: [model?.resolutions.length ? `Quality: ${tier.toUpperCase()}` : "", seedSupported ? (seedOn ? `Fixed seed on${seedNum != null ? `: ${seedNum}` : ""}` : "Fixed seed off") : "Fixed seed: not available for this model", `Agent: Atlas (${agentOn ? "on" : "off"})`].filter(Boolean),
      screen: imageScreen(), tools: toolLines(imageTools()),
      pictures: [
        ...refs.map((r, i) => ({ type: r.type ?? ("upload" as const), id: r.id, role: `ingredient ${i + 1}`, url: r.imageUrl })),
        ...(toolPic ? [{ type: "render" as const, id: toolPic.id, role: "shown in the preview", url: toolPic.imageUrl ?? undefined }] : []),
      ],
    }),
    // The "Using" row: every picture in the prompt box, then the picture shown in the preview (chosen from the history row or the newest finished one), as on the website.
    pictures: () => [
      ...refs.map((r, i) => ({ type: r.type ?? ("upload" as const), id: r.id, role: `ingredient ${i + 1}`, url: r.imageUrl })),
      ...(toolPic ? [{ type: "render" as const, id: toolPic.id, role: "shown in the preview", url: toolPic.imageUrl ?? undefined }] : []),
    ],
    setPrompt,
    generate: async (o) => { if (o.prompt) setPrompt(o.prompt); await new Promise((r) => setTimeout(r, 200)); genRef.current(); return ""; },
    runTool: runImageTool,
    useFrame: async (f, as) => {
      if (as === "start") return "Image Studio takes frames as ingredients. Open Video Studio to use one as a start frame.";
      try { const r = await api.get<{ items: (Ref & { kind: string })[] }>("/api/uploads"); const u = (r.items ?? []).find((x) => x.id === f.id); if (!u?.imageUrl) return "I couldn't find that frame in Assets."; setRefs((l) => (l.some((x) => x.id === u.id) ? l : [...l, u].slice(0, 8))); return ""; } catch (e) { return errText(e); }
    },
    dom: () => [
      { name: "Aspect ratio", kind: "select", value: ratio === "auto" ? "Auto" : ratio, options: ratios.map((r) => (r === "auto" ? "Auto" : r)), run: (v) => setRatio((v ?? "").toLowerCase() === "auto" ? "auto" : v ?? ratio) },
      { name: "Images", kind: "select", value: String(qty), options: ["1", "2", "3", "4"], run: (v) => setQty(Number(v) || 1) },
      { name: "Quality", kind: "select", value: tier.toUpperCase(), options: tiersFor(model).filter((x) => tierOk(x.id)).map((x) => x.id.toUpperCase()), run: (v) => setTier((v ?? "1k").toLowerCase()) },
      { name: "Model", kind: "select", value: model ? model.label : "Auto", options: ["Auto", ...models.map((m) => m.label)], run: (v) => setModel(models.find((m) => m.label === v) ?? null) },
      { name: "Ingredients", kind: "press", run: () => { setSheet("refs"); } },
      { name: "Canvas", kind: "press", run: () => void openCanvas() },
      ...(seedSupported ? [{ name: "Fixed seed", kind: "press" as const, state: seedLive, run: () => setSeedOn((v) => !v) }] : []),
      ...(seedLive ? [{ name: "Seed", kind: "field" as const, value: seedText, run: (v?: string) => setSeedText((v ?? "").replace(/\D/g, "").slice(0, 10)) }] : []),
      { name: "Describe the shot you imagine", kind: "field", value: prompt, run: (v) => setPrompt(v ?? "") },
    ],
    controls: {
      options: () => {
        const list = models.map((m) => `${m.id} = ${m.label}${m.requiresReference ? " (needs a picture)" : ""}`).join("; ");
        return [
          `Models (id = name): auto = Auto (Eclipse picks); ${list}`,
          `Aspect ratios for the chosen model: ${(model?.ratios ?? [ratio]).join(", ")}${model ? ", auto" : ""}. Now: ${ratio}`,
          `Images per run: 1 to 4. Now: ${qty}`,
          `Quality: ${model?.resolutions.length ? TIERS.filter((x) => tierResolution(model.resolutions, x.id)).map((x) => x.id).join(", ") : "this model has one fixed quality"}. Now: ${tier}`,
          `Fixed seed: ${seedSupported ? "can be on or off" : "not available for this model"}. Now: ${seedOn ? "on" : "off"}`,
        ];
      },
      apply: atlasApply,
    },
  });
  // The "+" beside the prompt box: the iPhone menu (Photo Library, Take Photo or Video, Choose Files); the picture is uploaded to Assets and joins the prompt box as an ingredient, like the website.
  const sendPicture = useSendPicture();
  const [plusBusy, setPlusBusy] = useState(false);
  async function addFromDevicePlus(src: Source) {
    setPlusBusy(true);
    try {
      const r = await pickFromSource(src);
      if (!r) return;
      if (r.kind !== "picture") { setToolNote("Add a picture here."); return; }
      const u = await sendPicture(r.uri, r.name.replace(/\.[^.]+$/, "").slice(0, 80), "asset", current?.id ?? null, r.width, r.height);
      setRefs((x) => [...x, { id: u.id, imageUrl: u.imageUrl, name: u.name }].slice(0, Math.max(1, model?.maxReferences ?? 8)));
    } catch (e) { setToolNote(errText(e)); } finally { setPlusBusy(false); }
  }
  // The web's "Upload a new picture" opens the Add dialog (Character / Product / Scene, Name, Upload). The sheet closes first; the new picture joins the prompt box when it is added.
  function pictureAdded(u: { id: string; name: string; imageUrl: string } | null) {
    if (!u) return;
    setRefs((r) => [...r, { id: u.id, imageUrl: u.imageUrl, name: u.name }].slice(0, Math.max(1, model?.maxReferences ?? 8)));
  }

  const toolPic = shown && shown.status === "completed" && shown.imageUrl ? shown : null;
  // The details sheet's Edit image and Variations land here with ?tool=<id>&panel=edit|var and open that panel once the picture is shown.
  const openedFor = useRef("");
  useEffect(() => { if (toolParam && (panelParam === "edit" || panelParam === "var") && toolPic?.id === toolParam && openedFor.current !== `${toolParam}:${panelParam}`) { openedFor.current = `${toolParam}:${panelParam}`; setPanel(panelParam); } }, [toolParam, panelParam, toolPic?.id, setPanel]);
  // A picture that finishes while Atlas is on is reported once: he offers a suggestion, and only a press on his button spends credits.
  useEffect(() => {
    if (!toolPic || !agentOn || REPORTED.has(toolPic.id)) return;
    REPORTED.add(toolPic.id);
    reportEvent(`Picture ready: "${toolPic.prompt.slice(0, 90)}".`, { label: "Ask Atlas for one next step", text: "The picture that just finished is shown in the preview. Look at it and suggest one next step (relight, change the camera, upscale, a variation or an edit) with a one-line reason. Do not render anything." });
  }, [toolPic?.id, agentOn]); // eslint-disable-line react-hooks/exhaustive-deps
  const tiersOf = (m: ImageModel | null) => (m ? ["1k", ...(m.resolutions.includes("1080p") ? ["1.5k"] : []), ...(m.resolutions.includes("2k") ? ["2k"] : []), ...(m.resolutions.includes("4k") ? ["4k"] : [])] : ["1k"]);
  const editModel = toolModel(models, "relight");
  const camModel = toolModel(models, "camera");
  const unitOf = (m: ImageModel | null) => (tier2: string) => (m ? price(m, tier2) : null);
  const freeLeft = credits?.freeImages ?? 0;
  // One picture tool run: the picture goes in as the only ingredient with a fixed instruction; the result is a NEW picture and the original stays.
  async function startTool(m: ImageModel, prompt2: string, tier2: string, qty2: number): Promise<{ first?: string; failed: number; why: string }> {
    let first: string | undefined, failed = 0, why = "";
    const batchId = newId();
    const one = () => api.post<{ id: string }>("/api/generate", { prompt: prompt2, aspectRatio: "auto", model: m.id, batchId, resolution: m.resolutions.length ? tierResolution(m.resolutions, tier2) : undefined, projectId: current?.id, references: [{ type: "render", id: toolPic!.id }] });
    const rs = await Promise.all(Array.from({ length: qty2 }, () => one().then((x) => ({ ok: true as const, x })).catch((e) => ({ ok: false as const, e }))));
    for (const r of rs) { if (r.ok) first = first ?? r.x.id; else { failed++; why = errText(r.e); } }
    return { first, failed, why };
  }
  async function runTool(tool: ToolId, option?: ToolOption): Promise<string> {
    if (!toolPic || submitting) return "A picture is being made.";
    const m = toolModel(models, tool);
    if (!m) { const why = "This needs a model that edits pictures, and none is connected yet."; setToolNote(why); return why; }
    setToolErr(""); setToolNote(""); setError(""); setSubmitting(true);
    try {
      const r = await startTool(m, toolPrompt(tool, option), toolTier(m, tool), 1);
      if (!r.first) throw new Error(r.why || "Something went wrong. Please try again.");
      setSelected(r.first); reload();
      return "";
    } catch (e) { setError(errText(e)); return errText(e); } finally { setSubmitting(false); } // it starts from the tray, with no panel open to show it
  }
  async function upscaleId(id: string) {
    const m = toolModel(models, "upscale");
    if (!m || submitting) { setToolNote("Upscale needs a model that edits pictures, and none is connected yet."); return; }
    setSubmitting(true);
    try { const r = await api.post<{ id: string }>("/api/generate", { prompt: toolPrompt("upscale"), aspectRatio: "auto", model: m.id, batchId: `${Date.now()}`, resolution: m.resolutions.length ? tierResolution(m.resolutions, toolTier(m, "upscale")) : undefined, projectId: current?.id, references: [{ type: "render", id }] }); setSelected(r.id); reload(); } catch (e) { setError(errText(e)); } finally { setSubmitting(false); }
  }
  async function runPanel(m: ImageModel | null, jobs: { prompt: string }[], tier2: string, qty2: number) {
    if (!toolPic || submitting) return;
    if (!m) { setToolErr("This needs a model that edits pictures, and none is connected yet."); return; }
    setToolErr(""); setSubmitting(true);
    try {
      let first: string | undefined, failed = 0, why = "";
      for (const j of jobs) { const r = await startTool(m, j.prompt, tier2, qty2); first = first ?? r.first; failed += r.failed; why = r.why || why; }
      if (!first) throw new Error(why || "Something went wrong. Please try again.");
      setPanel(""); setSelected(first); reload();
      if (failed) setError(`${failed} could not be started: ${why}`);
    } catch (e) { setToolErr(errText(e)); } finally { setSubmitting(false); }
  }

  genRef.current = generate;
  const PW: Record<string, number> = { "1:1": 215, "4:5": 188, "9:16": 134, "16:9": 304 };
  const rs = (shown?.aspectRatio ?? (ratio === "auto" ? "1:1" : ratio)) || "1:1";
  const stageW = PW[rs] ?? 215;
  const preview = (
    <View style={{ alignItems: "center", gap: 18, marginTop: -14 }}>
      <Text style={{ color: t.muted, fontSize: 15 }}>{shown ? "" : "Describe the shot you imagine."}</Text>
      <Pressable disabled={!shown?.imageUrl} onPress={() => shown && setOpen(shown)} style={{ width: stageW, aspectRatio: shown ? ratioOf(shown) : (() => { const [a, b] = rs.split(":").map(Number); return a && b ? a / b : 1; })(), borderRadius: 20, overflow: "hidden", borderWidth: 1, borderStyle: shown?.imageUrl ? "solid" : "dashed", borderColor: shown?.imageUrl ? t.line2 : t.line2, backgroundColor: t.card, alignItems: "center", justifyContent: "center" }}>
        {shown?.status === "completed" && shown.imageUrl ? <Image source={{ uri: shown.imageUrl }} style={{ width: "100%", height: "100%" }} contentFit="cover" /> :
          shown?.status === "pending" ? <View style={{ alignItems: "center", gap: 10 }}><ActivityIndicator color={t.accent} /><Text style={{ color: t.muted, fontSize: 13 }}>Creating your image...</Text></View> :
          shown?.status === "failed" ? <Text style={{ color: t.danger, padding: 16, textAlign: "center", fontSize: 13 }}>{shown.error ?? "This one did not finish."}</Text> :
          <View style={{ alignItems: "center", gap: 8, paddingHorizontal: 4 }}><ImageIcon size={26} color={t.muted} strokeWidth={1.5} /><Text style={{ color: t.muted, fontSize: 13, textAlign: "center" }}>Your preview appears here</Text></View>}
      </Pressable>
      {items.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {items.slice(0, 5).map((r) => <Tile key={r.id} size={32} thumb={{ type: "render", id: r.id }} uri={r.status === "completed" ? r.imageUrl : null} onPress={() => setSelected(r.id === selected ? null : r.id)}>{r.status === "pending" ? <ActivityIndicator color={t.accent} /> : null}</Tile>)}
          <Pressable onPress={() => router.navigate("/library")} style={{ width: 32, height: 32, borderRadius: 999, borderWidth: 1, borderStyle: "dashed", borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><ArrowRight size={16} color={t.fg} /></Pressable>
        </ScrollView>
      ) : null}
    </View>
  );

  const chip = (label: string, onPress?: () => void, extra?: { disabled?: boolean; h?: number; grow?: boolean; active?: boolean }, icon?: ReactNode) => (
    <Pressable key={label} onPress={onPress} disabled={extra?.disabled} style={{ flexDirection: "row", alignItems: "center", gap: 3, height: extra?.h ?? 36, paddingHorizontal: 6, justifyContent: "center", ...(extra?.grow ? { flexGrow: 1, flexShrink: 0 } : null), borderRadius: 18, borderWidth: 1, borderColor: extra?.active ? t.accent : t.line2, backgroundColor: t.card, opacity: extra?.disabled ? 0.55 : 1 }}>
      {icon ? <View style={{ flexShrink: 0 }}>{icon}</View> : null}
      <Text numberOfLines={1} style={{ color: t.fg, fontSize: 14, fontWeight: "500", flexShrink: 1 }}>{label}</Text>
    </Pressable>
  );
  const footer = (
    <View style={{ paddingHorizontal: 9, paddingTop: 8, paddingBottom: 21, backgroundColor: t.bg }}>
      {error ? <Text style={{ color: t.danger, fontSize: 14, marginBottom: 6 }}>{error}</Text> : needsPicture ? <Text style={{ color: t.muted, fontSize: 14, marginBottom: 6 }}>{model?.label} edits a picture. Add one with +.</Text> : null}
      {toolPic ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }} style={{ marginBottom: 10, flexGrow: 0 }}>
          {([
            ["Edit", <Pencil key="e" size={14} color={t.fg} />, () => setPanel("edit"), false],
            ["Variations", <Shuffle key="v" size={14} color={t.fg} />, () => setPanel("var"), submitting],
            ["Relight", <Sun key="r" size={14} color={t.fg} />, () => { setToolErr(""); setPanel("light"); }, submitting],
            ["Change camera", <CameraIcon key="c" size={14} color={t.fg} />, () => { setToolErr(""); setPanel("cam"); }, submitting],
            ["Skin enhancer", <ScanFace key="s" size={14} color={t.fg} />, () => { setToolErr(""); setPanel("skin"); }, submitting],
            ["Upscale", <ZoomIn key="u" size={14} color={t.fg} />, () => { if (upAvailable || upNano) setPanel("up"); else void runTool("upscale"); }, submitting],
            ["Remove background", <Eraser key="b" size={14} color={t.fg} />, () => void runTool("removebg"), submitting],
            ...(layerModel ? [["Layers", <Layers key="l" size={14} color={t.fg} />, () => setPanel("layers"), submitting]] : []),
          ] as [string, ReactNode, () => void, boolean][]).map(([label, icon, fn, off]) => (
            <Pressable key={label} disabled={off} onPress={fn} style={{ flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, opacity: off ? 0.5 : 1 }}>
              {icon}<Text style={{ color: t.fg, fontSize: 15, fontWeight: "500" }}>{label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      {toolNote && toolPic ? <Text style={{ color: t.muted, fontSize: 14, marginBottom: 6 }}>{toolNote}</Text> : null}
      <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 28, backgroundColor: t.box, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 10, gap: 10 }}>
        {refs.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {refs.map((r, i) => (
              <View key={r.id}>
                <AttachTile label={`picture ${i + 1}`} uri={`${refPath(r)}/thumb`} onOpen={() => void openRef(r, i)} onRemove={() => setRefs((x) => x.filter((y) => y.id !== r.id))} />
                {refs.length > 1 ? (
                  <View style={{ flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 4 }}>
                    <Pressable disabled={i === 0} onPress={() => setRefs((l) => { const n = [...l]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; return n; })} style={{ opacity: i === 0 ? 0.3 : 1 }}><ChevronLeft size={14} color={t.fg} /></Pressable>
                    <Pressable disabled={i === refs.length - 1} onPress={() => setRefs((l) => { const n = [...l]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; return n; })} style={{ opacity: i === refs.length - 1 ? 0.3 : 1 }}><ChevronRight size={14} color={t.fg} /></Pressable>
                  </View>
                ) : null}
              </View>
            ))}
          </ScrollView>
        ) : null}
        <MentionMenu text={prompt} caret={caret} onText={setPrompt} />
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 5 }}>
          <PlusMenu onSelect={(src) => void addFromDevicePlus(src)}><View accessibilityLabel="Add a picture" style={{ width: 30, height: 30, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, alignItems: "center", justifyContent: "center", marginTop: 2 }}>{plusBusy ? <ActivityIndicator size="small" color={t.fg} /> : <Plus size={16} color={t.fg} />}</View></PlusMenu>
          <TextInput value={prompt} onChangeText={setPrompt} onSelectionChange={(e) => setCaret(e.nativeEvent.selection.end)} multiline placeholder="Describe the shot you imagine..." placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 16, lineHeight: 24, minHeight: 48, paddingTop: 4 }} />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <MenuPick options={ratios.map((r) => ({ id: r, label: r === "auto" ? "Auto" : r }))} value={ratio} onChange={setRatio}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4, height: 36, paddingHorizontal: 10, borderRadius: 18, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}>
            <Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>{ratio === "auto" ? "Auto" : ratio}</Text>
            <ChevronDown size={12} color={t.fg} />
          </View>
          </MenuPick>
          <View style={{ flexDirection: "row", alignItems: "center", height: 36, borderRadius: 18, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}>
            <Pressable hitSlop={6} onPress={() => setQty((q) => Math.max(1, q - 1))} style={{ width: 30, alignItems: "center" }}><Minus size={14} color={t.fg} /></Pressable>
            <Text style={{ color: t.fg, fontSize: 14, fontWeight: "500", minWidth: 14, textAlign: "center" }}>{qty}</Text>
            <Pressable hitSlop={6} onPress={() => setQty((q) => Math.min(4, q + 1))} style={{ width: 30, alignItems: "center" }}><Plus size={14} color={t.fg} /></Pressable>
          </View>
          <MenuPick disabled={tierDisabled} options={tiersFor(model).filter((x) => tierOk(x.id)).map((x) => ({ id: x.id, label: x.label }))} value={tier} onChange={setTier}>
          <View style={{ opacity: tierDisabled ? 0.55 : 1, flexDirection: "row", alignItems: "center", gap: 4, height: 36, paddingHorizontal: 10, borderRadius: 18, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}>
            <Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>{tiersFor(model).find((x) => x.id === tier)?.label ?? tier.toUpperCase()}</Text>
            <ChevronDown size={12} color={t.fg} />
          </View>
          </MenuPick>
          <Pressable onPress={() => setSheet("model")} style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", height: 36, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}>
            <Text style={{ color: t.fg, fontSize: 14 }} numberOfLines={1}><Text style={{ color: t.muted }}>Model: </Text>{model ? model.label : "Auto"}</Text>
            <ChevronDown size={12} color={t.fg} />
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ flexGrow: 1, alignItems: "center", gap: 6 }}>
          {chip(refs.length ? `Ingredients (${refs.length})` : "Ingredients", () => { setSheet("refs"); }, { grow: true }, <Layers size={14} color={t.fg} />)}
          {soulVersion ? chip(soul ? `Soul ID: ${soul.name}` : "Soul ID", () => setSoulOpen(true), { grow: true, active: !!soul }, <ScanFace size={14} color={t.fg} />) : null}
          {chip("Canvas", openCanvas, { grow: true }, <Workflow size={14} color={t.fg} />)}
          {model?.tasks?.includes("svg") ? <>
          {chip("Layered SVG", () => { setAsSvg((v) => !v); setClearBg(false); }, { grow: true })}
          <Pressable accessibilityRole="switch" accessibilityState={{ checked: asSvg }} accessibilityLabel="Layered SVG" onPress={() => { setAsSvg((v) => !v); setClearBg(false); }} style={{ width: 34, height: 20, borderRadius: 10, backgroundColor: asSvg ? t.accent : t.line2, padding: 2, alignItems: asSvg ? "flex-end" : "flex-start" }}><View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: "#fff" }} /></Pressable>
          </> : null}
          {model?.transparent ? <>
          {chip("Transparent background", () => { setClearBg((v) => !v); setAsSvg(false); }, { grow: true })}
          <Pressable accessibilityRole="switch" accessibilityState={{ checked: clearBg }} accessibilityLabel="Transparent background" onPress={() => { setClearBg((v) => !v); setAsSvg(false); }} style={{ width: 34, height: 20, borderRadius: 10, backgroundColor: clearBg ? t.accent : t.line2, padding: 2, alignItems: clearBg ? "flex-end" : "flex-start" }}><View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: "#fff" }} /></Pressable>
          </> : <>
          {chip("Fixed seed", seedSupported ? () => setSeedOn((v) => !v) : undefined, { grow: true, disabled: !seedSupported }, <Sprout size={14} color={t.fg} />)}
          <Pressable onPress={() => { if (seedSupported) setSeedOn((v) => !v); }} style={{ width: 34, height: 20, borderRadius: 10, backgroundColor: seedLive ? t.accent : t.line2, padding: 2, alignItems: seedLive ? "flex-end" : "flex-start", opacity: seedSupported ? 1 : 0.4 }}><View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: "#fff" }} /></Pressable>
          </>}
          {chip("Atlas", () => { setAgentOn(true); setAtlasOpen(true); }, { grow: true }, <AgentBall size={16} color={t.fg} />)}
          <Pressable onPress={() => { const on = !agentOn; setAgentOn(on); if (on) setAtlasOpen(true); }} style={{ width: 34, height: 20, borderRadius: 10, backgroundColor: agentOn ? t.accent : t.line2, padding: 2, alignItems: agentOn ? "flex-end" : "flex-start" }}><View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: "#fff" }} /></Pressable>
        </ScrollView>
        {seedLive ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8, height: 36, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: seedBad ? t.danger : t.line2, backgroundColor: t.card }}>
              <Text style={{ color: t.muted, fontSize: 14 }}>Seed</Text>
              <TextInput value={seedText} onChangeText={(v) => setSeedText(v.replace(/\D/g, "").slice(0, 10))} keyboardType="number-pad" placeholder={seedSpec?.min != null ? `${seedSpec.min.toLocaleString("en-US")} to ${(seedSpec.max ?? 0).toLocaleString("en-US")}` : "Number"} placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 14, paddingVertical: 0 }} />
            </View>
            {chip("Randomize", randomizeSeed, undefined, <Shuffle size={14} color={t.fg} />)}
          </View>
        ) : null}
        <Pressable onPress={generate} disabled={!prompt.trim() || busy || needsPicture || seedBad} style={{ height: 42, borderRadius: 24, backgroundColor: prompt.trim() && !busy && !needsPicture ? t.accent : t.line2, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 }}>
          {busy ? <ActivityIndicator color={t.onAccent} /> : <><Text style={{ color: prompt.trim() && !needsPicture ? t.onAccent : t.muted, fontSize: 16, fontWeight: "600" }}>Generate</Text>{svgPrice != null ? <Text style={{ color: prompt.trim() ? t.onAccent : t.muted, fontSize: 14, fontWeight: "600" }}>◎ {fmtCredits(svgPrice * qty)}</Text> : <ArrowUp size={16} color={prompt.trim() && !needsPicture ? t.onAccent : t.muted} />}</>}
        </Pressable>
      </View>
    </View>
  );

  return (
    <Page title="Image Studio" footer={footer}>
      {!current ? <Muted>Create a project on the Dashboard first.</Muted> : preview}
      {toolPic ? <>
        <SkinPanel open={panel === "skin"} uri={toolPic.imageUrl!} tiers={tiersOf(editModel)} unit={unitOf(editModel)} freeLeft={freeLeft} busy={submitting} error={toolErr} onClose={() => setPanel("")} onRun={(r: SkinRun) => void runPanel(editModel, [{ prompt: skinPrompt(r.settings, r.note) }], r.tier, 1)} />
        <RelightPanel open={panel === "light"} uri={toolPic.imageUrl!} sourceId={toolPic.id} tiers={tiersOf(editModel)} unit={unitOf(editModel)} freeLeft={freeLeft} busy={submitting} error={toolErr} onClose={() => setPanel("")} onRun={(r: RelightRun) => void runPanel(editModel, [{ prompt: relightPrompt(r.lights, r.note) }], r.tier, r.count)} />
        {layerModel ? <LayersPanel open={panel === "layers"} uri={toolPic.imageUrl!} model={layerModel} sourceId={toolPic.id} projectId={current?.id} onClose={() => setPanel("")} onStarted={(id) => { setSelected(id); reload(); }} /> : null}
        <UpscalePanel nano={upNano} projectId={current?.id} open={panel === "up"} uri={toolPic.imageUrl!} source={{ id: toolPic.id, width: toolPic.width, height: toolPic.height }} onClose={() => setPanel("")} onStarted={(id) => { if (id) setSelected(id); reload(); }} />
        <VariationsPanel open={panel === "var"} onClose={() => setPanel("")} source={toolPic} models={models} projectId={current?.id} freeLeft={freeLeft} onUseAsReference={(r) => setRefs([{ id: r.id, imageUrl: r.imageUrl, name: "Variation", type: "render" }])} onUpscale={(id) => { void upscaleId(id); }} />
        <ImageEditor open={panel === "edit"} onClose={() => { setPanel(""); reload(); }} source={toolPic} projectId={current?.id} recent={items} freeLeft={freeLeft} />
        <CameraPanel open={panel === "cam"} uri={toolPic.imageUrl!} sourceId={toolPic.id} tiers={tiersOf(camModel)} unit={unitOf(camModel)} freeLeft={freeLeft} busy={submitting} error={toolErr} onClose={() => setPanel("")} onRun={(r: CameraRun) => void runPanel(camModel, r.cams.map((c) => ({ prompt: cameraPrompt(c, r.note) })), r.tier, 1)} />
      </> : null}
      <AtlasPanel open={atlasOpen} onClose={() => setAtlasOpen(false)} />

      <Sheet open={sheet === "ratio"} onClose={() => setSheet("")} title="Aspect ratio">
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{ratios.map((r) => <Chip key={r} label={r === "auto" ? "Auto" : r} active={r === ratio} onPress={() => { setRatio(r); setSheet(""); }} />)}</View>
      </Sheet>
      <ModelPicker open={sheet === "model"} onClose={() => setSheet("")} models={models} value={model?.id ?? null} tier={tier} onPick={(m) => setModel(m)} />
      <VideoRefsSheet open={sheet === "refs"} onClose={() => setSheet("")} title="Ingredients" projectId={current?.id}
        pics={refs.map((r) => ({ type: r.type === "render" ? "render" as const : "upload" as const, id: r.id, label: r.name, url: r.imageUrl }))}
        onPics={(l) => setRefs(l.map((p) => ({ id: p.id, imageUrl: p.url, name: p.label, type: p.type === "render" ? "render" as const : undefined })))}
        picMax={Math.max(1, model?.maxReferences ?? 8)} clips={[]} onClips={() => {}} clipMax={0} sounds={[]} onSounds={() => {}} soundMax={0} />
      {soulVersion ? <SoulIdSheet open={soulOpen} version={soulVersion} selected={soul?.id ?? null} strength={soulStrength} onPick={pickSoul} onStrength={setSoulStrength} onClose={() => setSoulOpen(false)} /> : null}
      <IngredientDialog open={addingPic} initial="product" onClose={() => setAddingPic(false)} onDone={pictureAdded} />
      <RenderDetails collapsible item={open} onClose={() => setOpen(null)} onChanged={reload} />
    <AttachmentViewer item={viewing} onClose={() => setViewing(null)} />
    </Page>
  );
}
