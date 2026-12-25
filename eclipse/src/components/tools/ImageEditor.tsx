import { Grab, SwipeArea, SwipeRoot, SwipeScroll, useSwipeDown } from "@/components/SwipeDown";
import { save } from "@/lib/save";
import { useDraftText } from "@/lib/draft";
import { File as KeepFile, Paths } from "expo-file-system";
import { freshRenderLink } from "@/lib/pick-refresh";
import * as ImageManipulator from "expo-image-manipulator";
import { Bandage, Brush, Check, ChevronDown, Columns2, Download, Hand, History, Lasso, Paperclip, Pencil, Redo2, Trash2, Undo2, X, ZoomIn, ZoomOut } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Animated, Modal, PanResponder, Pressable, ScrollView, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { Image } from "expo-image";
import Svg, { Circle, Polygon, Polyline } from "react-native-svg";
import { ErrText, GenBtn, Label, NoteField } from "./kit";
import { ScaleView } from "@/components/ScaleView";
import { errText, useApi, useAuthHeaders } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { askRights } from "@/components/RightsGate";
import { tierResolution } from "@/lib/image-start";
import { maskPng, rasterize, toBase64, type Pt, type Shape } from "@/lib/tools/edit-mask";
import { EDIT_NAME, RETOUCH_NAME, problem, promptEdit, retouchEdit, retouchMasked, visualEdit, type EditOp, type Pin } from "@/lib/tools/edit-prompt";
import { toolModel } from "@/lib/tools/picture-tools";
import { usePickPictureFrom } from "@/lib/pick-upload";
import { uploadPicture } from "@/lib/asset-upload";
import type { ImageModel, Render } from "@/lib/types";
import { useTheme } from "@/theme";
import { PlusMenu } from "@/components/PlusMenu";
import type { Source } from "@/lib/device-pick";
import { newId } from "@/lib/id";

type Mode = "edit" | "retouch";
type Tool = "brush" | "lasso";
type Cell = { id: string | null; status: "pending" | "completed" | "failed"; error?: string; url?: string };
type Step = { id: string; parentId: string | null; op: string; prompt: string; createdAt: string };
type MaskModel = ImageModel & { maskEdit?: boolean };
type Session = { sourceId: string; cur: Render; mode: Mode; tab: "prompt" | "visual"; pins: Pin[]; shapes: Shape[]; si: number; steps: Step[] };
const SESSION_FILE = ".draft-editor-session.json";
function readSession(sourceId: string): Session | null {
  try {
    const f = new KeepFile(Paths.document, SESSION_FILE);
    if (!f.exists) return null;
    const v = JSON.parse(f.textSync()) as Session;
    return v && v.sourceId === sourceId && v.cur ? v : null;
  } catch { return null; }
}
function writeSession(sourceId: string, rest: Omit<Session, "sourceId">) {
  try {
    const f = new KeepFile(Paths.document, SESSION_FILE);
    if (!f.exists) f.create();
    f.write(JSON.stringify({ sourceId, ...rest }));
  } catch { /* nothing to keep */ }
}
const OP_LABEL: Record<string, string> = { original: "Original", prompt: "Edit", visual: "Edit (pins)", replace: "Replace", erase: "Erase" };
const MASK_W = 384;

/** The image editor: Edit (Prompt, Visual) changes a picture with words; Retouch (Replace, Erase) changes only a selected area. Every edit makes variations to choose from. */
export function ImageEditor({ open, onClose, source, projectId, recent, freeLeft }: { open: boolean; onClose: () => void; source: Render; projectId?: string; recent: Render[]; freeLeft: number }) {
  const t = useTheme();
  const headers = useAuthHeaders();
  const api = useApi();
  const pick = usePickPictureFrom();
  // The editing session (picture, mode, pins, shapes, history) is kept on the phone and comes back on the same picture.
  const [seed] = useState<Session | null>(() => readSession(source.id));
  const [cur, setCur] = useState<Render>(seed?.cur ?? source);
  const [mode, setMode] = useState<Mode>(seed?.mode ?? "edit");
  const [rop, setRop] = useState<"replace" | "erase">("replace");
  const [tool, setTool] = useState<Tool>("brush");
  const [toolMenu, setToolMenu] = useState(false);
  const [hand, setHand] = useState(false);
  const [size, setSize] = useState(55);
  const [text, setText] = useDraftText("editor");
  const [tab, setTab] = useState<"prompt" | "visual">(seed?.tab ?? "prompt");
  useEffect(() => {
    if (seed?.cur?.id) void freshRenderLink(api, seed.cur.id).then((u) => { if (u) setCur((c) => (c.id === seed.cur?.id ? { ...c, imageUrl: u } : c)); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [pins, setPins] = useState<Pin[]>(seed?.pins ?? []);
  const [userRefs, setUserRefs] = useState<{ id: string; imageUrl: string }[]>([]);
  const [models, setModels] = useState<MaskModel[]>([]);
  const [modelId, setModelId] = useState("auto");
  const [tier, setTier] = useState("2k");
  const [qty, setQty] = useState(2);
  const [chip, setChip] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cells, setCells] = useState<Cell[] | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [keeping, setKeeping] = useState(false);
  const [steps, setSteps] = useState<Step[]>(seed?.steps ?? []);
  const [showHistory, setShowHistory] = useState(false);
  const swipe = useSwipeDown({ open, onClose });
  const [compare, setCompare] = useState(false);
  const [z, setZ] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [shapes, setShapes] = useState<Shape[]>(seed?.shapes ?? []);
  const [si, setSi] = useState(seed?.si ?? 0); // how many shapes are applied (undo and redo move this)
  const [draft, setDraft] = useState<Pt[]>([]);
  const [lastOp, setLastOp] = useState<EditOp>("prompt");
  useEffect(() => {
    writeSession(source.id, { cur, mode, tab, pins, shapes, si, steps });
  }, [source.id, cur, mode, tab, pins, shapes, si, steps]);
  const [box, setBox] = useState({ w: 300, h: 300 });
  const root = steps[0]?.id ?? cur.id;
  const [origUrl, setOrigUrl] = useState<string | null>(null);
  useEffect(() => { if (!compare) return; if (root === cur.id) { setOrigUrl(cur.imageUrl); return; } api.get<{ imageUrl?: string }>(`/api/generations/${root}`).then((d) => setOrigUrl(d.imageUrl ?? null)).catch(() => {}); }, [compare, root, cur.id, cur.imageUrl, api]);

  useEffect(() => { if (open) api.get<{ models?: MaskModel[] }>("/api/models").then((r) => setModels(r.models ?? [])).catch(() => {}); }, [open, api]);
  useEffect(() => { if (open) { setCur(source); setCells(null); setPicked(null); setPins([]); setText(""); setShapes([]); setSi(0); setError(""); setZ(1); setPan({ x: 0, y: 0 }); } }, [open, source.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) api.get<{ steps?: Step[] }>(`/api/edit/history?id=${encodeURIComponent(cur.id)}`).then((d) => { if (Array.isArray(d.steps)) setSteps(d.steps); }).catch(() => {}); }, [open, cur.id, api]);

  const op: EditOp = mode === "edit" ? tab : rop;
  const masked = useMemo(() => models.filter((m) => m.maskEdit && m.maxReferences >= 1), [models]);
  const useMask = mode === "retouch" && masked.length > 0;
  const need = mode === "retouch" && !useMask ? 2 : 1;
  const pool = useMemo(() => (useMask ? masked : models.filter((m) => m.maxReferences >= need)), [models, masked, useMask, need]);
  const model = useMemo(() => (modelId === "auto" ? toolModel(pool, "camera") : pool.find((m) => m.id === modelId) ?? toolModel(pool, "camera")), [pool, modelId]);
  const tiers = useMemo(() => (model ? ["1k", ...(model.resolutions.includes("1080p") ? ["1.5k"] : []), ...(model.resolutions.includes("2k") ? ["2k"] : []), ...(model.resolutions.includes("4k") ? ["4k"] : [])] : ["1k"]), [model]);
  const useTier = tiers.includes(tier) ? tier : tiers.includes("2k") ? "2k" : tiers[tiers.length - 1] ?? "1k";
  const unit = model?.prices ? ((model.prices as Record<string, number>)[(model.resolutions.length ? tierResolution(model.resolutions, useTier) : undefined) ?? "default"] ?? Object.values(model.prices)[0] ?? null) : null;
  const applied = shapes.slice(0, si);
  const hasSel = applied.length > 0;
  const issue = problem(op, text, pins, hasSel);
  const selecting = mode === "retouch" && !hand;
  // The picture box takes the picture's real proportions (read from the loaded picture), so it is never stretched.
  const [loadedRatio, setLoadedRatio] = useState<{ id: string; r: number } | null>(null);
  const ratio = loadedRatio && loadedRatio.id === cur.id ? loadedRatio.r : cur.width && cur.height ? cur.width / cur.height : 1;

  // ---- the picture view: a transformed frame inside a fixed box; touches are mapped back to 0..1 of the picture ----
  const live = useRef({ selecting, tool, size, z, pan, hand, mode, tab, box, pins });
  live.current = { selecting, tool, size, z, pan, hand, mode, tab, box, pins };
  const drag = useRef<null | { kind: "draw" | "pan"; pts: Pt[]; start: { x: number; y: number }; last: { x: number; y: number }; moved: boolean; pan0: { x: number; y: number } }>(null);
  const toNorm = (px: number, py: number): Pt => { const c = live.current; const fx = (px - c.box.w / 2 - c.pan.x) / c.z + c.box.w / 2, fy = (py - c.box.h / 2 - c.pan.y) / c.z + c.box.h / 2; return { x: fx / c.box.w, y: fy / c.box.h }; };
  const finish = useRef<(d: NonNullable<typeof drag.current>) => void>(() => {});
  finish.current = (d) => {
    const c = live.current;
    if (d.kind === "pan") return;
    if (c.selecting) {
      if (c.tool === "brush" && d.pts.length) { setShapes((s) => [...s.slice(0, si), { kind: "brush", pts: d.pts, size: c.size / c.box.w / 1.6 }]); setSi((n) => n + 1); }
      else if (c.tool === "lasso" && d.pts.length > 2) { setShapes((s) => [...s.slice(0, si), { kind: "lasso", pts: d.pts }]); setSi((n) => n + 1); }
      setDraft([]);
      return;
    }
    if (c.mode === "edit" && c.tab === "visual" && !d.moved) {
      const p = d.pts[0];
      if (p && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1 && c.pins.length < 9) setPins((l) => [...l, { x: p.x, y: p.y, text: "" }]);
    }
  };
  const responder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      const { locationX: x, locationY: y } = e.nativeEvent; const c = live.current;
      const panning = !c.selecting && (c.hand || (c.mode === "edit" && c.z > 1 && !(c.mode === "edit" && c.tab === "visual")));
      drag.current = { kind: panning ? "pan" : "draw", pts: panning ? [] : [toNorm(x, y)], start: { x, y }, last: { x, y }, moved: false, pan0: c.pan };
      if (!panning && c.selecting) setDraft([toNorm(x, y)]);
    },
    onPanResponderMove: (e, g) => {
      const d = drag.current; if (!d) return;
      const { locationX: x, locationY: y } = e.nativeEvent;
      if (Math.hypot(g.dx, g.dy) > 5) d.moved = true;
      if (d.kind === "pan") { setPan({ x: d.pan0.x + g.dx, y: d.pan0.y + g.dy }); return; }
      if (!live.current.selecting) return;
      d.pts.push(toNorm(x, y)); setDraft([...d.pts]);
    },
    onPanResponderRelease: () => { const d = drag.current; drag.current = null; if (d) finish.current(d); },
    onPanResponderTerminate: () => { drag.current = null; setDraft([]); },
  })).current;
  const zoomBy = (f: number) => setZ((v) => { const nz = Math.min(8, Math.max(1, v * f)); if (nz === 1) setPan({ x: 0, y: 0 }); return nz; });
  const switchTo = (r: Render) => { setCur(r); setCells(null); setPicked(null); setPins([]); setText(""); setError(""); setZ(1); setPan({ x: 0, y: 0 }); setShapes([]); setSi(0); };

  // ---- results ----
  useEffect(() => {
    if (!cells || cells.every((c) => c.status !== "pending")) return;
    let alive = true;
    const tm = setInterval(async () => {
      const next = await Promise.all(cells.map(async (c): Promise<Cell> => {
        if (c.status !== "pending" || !c.id) return c;
        try {
          const d = await api.get<{ status?: string; error?: string; imageUrl?: string }>(`/api/generations/${c.id}`);
          if (d.status === "completed") return { id: c.id, status: "completed", url: d.imageUrl };
          if (d.status === "failed") return { id: c.id, status: "failed", error: d.error ?? "This one could not be made." };
        } catch {}
        return c;
      }));
      if (alive) setCells(next);
    }, 3000);
    return () => { alive = false; clearInterval(tm); };
  }, [cells, api]);
  const firstDone = cells?.find((c) => c.status === "completed" && c.id)?.id ?? null;
  useEffect(() => { if (firstDone && !picked) setPicked(firstDone); }, [firstDone, picked]);
  const shownCell = cells?.find((c) => c.id === picked) ?? null;

  async function maskUpload(): Promise<{ b64: string; id?: string }> {
    const mh = Math.max(8, Math.round(MASK_W / ratio));
    const png = maskPng(rasterize(applied, MASK_W, mh, ratio), MASK_W, mh);
    const b64 = toBase64(png);
    return { b64 };
  }
  async function uploadMask(b64: string, name: string): Promise<string> {
    if (!(await askRights())) throw new Error("Upload cancelled.");
    const out = await ImageManipulator.manipulateAsync(`data:image/png;base64,${b64}`, [], { format: ImageManipulator.SaveFormat.PNG });
    const up = await uploadPicture(api, out.uri, name, "asset", projectId, undefined, undefined, true);
    return up.id;
  }
  async function generate() {
    if (busy || issue || !model) return;
    setBusy(true); setError(""); setCells(null); setPicked(null);
    try {
      const refs: { type: string; id: string }[] = [{ type: "render", id: cur.id }];
      let maskId: string | undefined;
      if (mode === "retouch" && useMask) { const m = await maskUpload(); maskId = await uploadMask(m.b64, "retouch-mask"); }
      else if (mode === "retouch") throw new Error("Retouch needs a model that takes a real selection, and none is connected yet.");
      const extra = userRefs.slice(0, Math.max(0, model.maxReferences - refs.length));
      refs.push(...extra.map((r) => ({ type: "upload", id: r.id })));
      const prompt = op === "prompt" ? promptEdit(text, extra.length) : op === "visual" ? visualEdit(pins, extra.length) : useMask ? retouchMasked(op as "replace" | "erase", text, extra.length) : retouchEdit(op as "replace" | "erase", text, extra.length);
      const batchId = newId();
      const rs = await Promise.all(Array.from({ length: qty }, () => api.post<{ id: string }>("/api/generate", { prompt, aspectRatio: "auto", model: model.id, batchId, resolution: model.resolutions.length ? tierResolution(model.resolutions, useTier) : undefined, projectId, references: refs, ...(maskId ? { maskId } : {}) }).then((x) => ({ ok: true as const, x })).catch((e) => ({ ok: false as const, e }))));
      const out: Cell[] = rs.map((r) => (r.ok ? { id: r.x.id, status: "pending" as const } : { id: null, status: "failed" as const, error: errText(r.e) }));
      if (!out.some((c) => c.id)) throw new Error(out.find((c) => c.error)?.error ?? "Something went wrong. Please try again.");
      setLastOp(op); setCells(out);
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }
  async function keep() {
    if (!picked || keeping) return;
    setKeeping(true); setError("");
    try {
      let maskB64: string | undefined;
      if (lastOp === "replace" || lastOp === "erase") maskB64 = (await maskUpload()).b64;
      const d = await api.post<{ id?: string }>("/api/edit/keep", { parentId: cur.id, resultId: picked, op: lastOp, prompt: text, pins: lastOp === "visual" ? pins : undefined, mask: maskB64, discardIds: (cells ?? []).flatMap((c) => (c.id && c.id !== picked ? [c.id] : [])) });
      if (typeof d.id !== "string") throw new Error("This edit could not be saved.");
      const g = await api.get<Render>(`/api/generations/${d.id}`);
      switchTo(g);
    } catch (e) { setError(errText(e)); } finally { setKeeping(false); }
  }
  async function addRef(src: Source) { try { const u = await pick(src, projectId); if (u) setUserRefs((l) => [...l, { id: u.id, imageUrl: u.imageUrl }].slice(0, Math.max(1, (model?.maxReferences ?? 2) - need))); } catch (e) { setError(errText(e)); } }

  const total = unit != null ? unit * qty : null;
  const placeholder = mode === "edit" ? "What do you want to change?" : rop === "replace" ? "Describe what to change in the selection" : "Draw a selection to erase";
  const stageUri = compare && origUrl ? origUrl : cur.imageUrl;
  const overUri = shownCell?.url && (lastOp === "prompt" || lastOp === "visual") && !compare ? shownCell.url : null;
  const ic = (label: string, el: React.ReactNode, fn: () => void, opts?: { on?: boolean; off?: boolean }) => (
    <Pressable key={label} accessibilityLabel={label} disabled={opts?.off} onPress={fn} style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: opts?.on ? t.accent : t.line, alignItems: "center", justifyContent: "center", opacity: opts?.off ? 0.35 : 1 }}>{el}</Pressable>
  );
  const seg = (items: { id: string; label: string; icon?: React.ReactNode }[], isOn: (id: string) => boolean, fn: (id: string) => void, full?: boolean) => (
    <View style={{ flexDirection: "row", backgroundColor: t.input, borderWidth: t.edge, borderColor: t.line, borderRadius: 999, padding: 3, ...(full ? {} : { alignSelf: "flex-start" }) }}>
      {items.map((it) => (
        <Pressable key={it.id} onPress={() => fn(it.id)} style={{ flex: full ? 1 : undefined, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: isOn(it.id) ? t.fg : "transparent" }}>
          {it.icon}<Text style={{ color: isOn(it.id) ? t.bg : t.fg, fontSize: 14 }}>{it.label}</Text>
        </Pressable>
      ))}
    </View>
  );
  const W = box.w, H = box.h;
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <SwipeRoot><ScaleView>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)" }} onPress={onClose} />
        <Animated.View style={{ transform: [{ translateY: swipe.y }], position: "absolute", left: 0, right: 0, bottom: 0, maxHeight: "94%", backgroundColor: t.panel, borderTopLeftRadius: 22, borderTopRightRadius: 22 }}>
          <SwipeArea swipe={swipe} style={{ paddingHorizontal: 16, paddingBottom: 10 }}>
            <Grab />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              {cur.imageUrl ? <Image source={{ uri: cur.imageUrl }} style={{ width: 48, height: 48, borderRadius: 10 }} contentFit="cover" /> : null}
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.fg, fontSize: 17, fontWeight: "600" }}>{mode === "edit" ? EDIT_NAME : RETOUCH_NAME}</Text>
                <Text style={{ color: t.muted, fontSize: 13, marginTop: 2 }}>{mode === "edit" ? "Change the picture with words" : "Change only what you select"}</Text>
              </View>
              <View style={{ flexDirection: "row", gap: 6 }}>
                {ic("History", <History size={17} color={t.fg} />, () => setShowHistory((v) => !v), { on: showHistory })}
                {ic("Download", <Download size={17} color={t.fg} />, () => void save(api, { url: `/api/generations/${cur.id}/file?download=1`, name: cur.fileName || `eclipse-${cur.id}.png` }))}
                {ic("Close the editor", <X size={18} color={t.fg} />, onClose)}
              </View>
            </View>
          </SwipeArea>
          <SwipeScroll swipe={swipe} off={selecting || hand || z > 1 || (mode === "edit" && tab === "visual")} keyboardShouldPersistTaps="handled" scrollEnabled={!selecting && !(mode === "edit" && tab === "visual")} contentContainerStyle={{ padding: 16, paddingTop: 0, paddingBottom: 30, gap: 10 }} showsVerticalScrollIndicator={false}>

            {seg([{ id: "edit", label: EDIT_NAME, icon: <Pencil size={15} color={mode === "edit" ? t.bg : t.fg} /> }, { id: "retouch", label: RETOUCH_NAME, icon: <Bandage size={15} color={mode === "retouch" ? t.bg : t.fg} /> }], (id) => mode === id, (id) => setMode(id as Mode), true)}

            <View style={{ alignSelf: "center", width: 300 * Math.max(0.6, Math.min(1.4, ratio)), height: (300 * Math.max(0.6, Math.min(1.4, ratio))) / ratio, borderRadius: 16, overflow: "hidden", backgroundColor: t.stage }} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width || 300, h: e.nativeEvent.layout.height || 300 })} {...responder.panHandlers}>
              <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: [{ translateX: pan.x }, { translateY: pan.y }, { scale: z }] }}>
                {stageUri ? <Image source={{ uri: stageUri }} style={{ width: W, height: H }} contentFit="fill" onLoad={(e) => { const w = e.source?.width, h = e.source?.height; if (w && h) setLoadedRatio({ id: cur.id, r: w / h }); }} /> : null}
                {overUri ? <Image source={{ uri: overUri }} style={{ position: "absolute", left: 0, top: 0, width: W, height: H }} contentFit="fill" /> : null}
                {mode === "retouch" && !compare ? (
                  <Svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, opacity: 0.5 }}>
                    {applied.map((s, i) => s.kind === "brush"
                      ? (s.pts.length === 1 ? <Circle key={i} cx={s.pts[0].x * W} cy={s.pts[0].y * H} r={(s.size * W) / 2} fill="#3b82f6" /> : <Polyline key={i} points={s.pts.map((p) => `${p.x * W},${p.y * H}`).join(" ")} fill="none" stroke="#3b82f6" strokeWidth={s.size * W} strokeLinecap="round" strokeLinejoin="round" />)
                      : <Polygon key={i} points={s.pts.map((p) => `${p.x * W},${p.y * H}`).join(" ")} fill="#3b82f6" />)}
                    {selecting && tool === "brush" && draft.length ? <Polyline points={draft.map((p) => `${p.x * W},${p.y * H}`).join(" ")} fill="none" stroke="#3b82f6" strokeWidth={size / 1.6} strokeLinecap="round" strokeLinejoin="round" /> : null}
                  </Svg>
                ) : null}
                {selecting && tool === "lasso" && draft.length > 1 ? <Svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}><Polyline points={draft.map((p) => `${p.x * W},${p.y * H}`).join(" ")} fill="none" stroke="#fff" strokeWidth={1.5} strokeDasharray="6 4" /></Svg> : null}
                {mode === "edit" && tab === "visual" && !compare ? pins.map((p, i) => (
                  <View key={i} style={{ position: "absolute", left: p.x * W - 11, top: p.y * H - 11, width: 22, height: 22, borderRadius: 11, backgroundColor: t.accent, borderWidth: 2, borderColor: "#fff", alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}>{i + 1}</Text></View>
                )) : null}
              </View>
              <View style={{ position: "absolute", right: 8, bottom: 8, flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(20,20,22,0.78)", borderRadius: 999, padding: 3, borderWidth: 1, borderColor: "rgba(255,255,255,0.12)" }}>
                <Pressable accessibilityLabel="Zoom out" onPress={() => zoomBy(1 / 1.3)} style={{ width: 26, height: 26, alignItems: "center", justifyContent: "center" }}><ZoomOut size={15} color="#f4f1ed" /></Pressable>
                <Text style={{ color: "#f4f1ed", fontSize: 12, minWidth: 34, textAlign: "center" }}>{Math.round(z * 100)}%</Text>
                <Pressable accessibilityLabel="Zoom in" onPress={() => zoomBy(1.3)} style={{ width: 26, height: 26, alignItems: "center", justifyContent: "center" }}><ZoomIn size={15} color="#f4f1ed" /></Pressable>
                <Pressable accessibilityLabel="Move the picture" onPress={() => setHand((v) => !v)} style={{ width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: hand ? t.accent : "transparent" }}><Hand size={15} color="#f4f1ed" /></Pressable>
                <Pressable accessibilityLabel="Compare with the original" onPress={() => setCompare((v) => !v)} style={{ width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: compare ? t.accent : "transparent" }}><Columns2 size={15} color="#f4f1ed" /></Pressable>
              </View>
            </View>

            {showHistory ? (
              <View style={{ gap: 8 }}>
                <Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>History</Text>
                {steps.length < 2 ? <Text style={{ color: t.muted, fontSize: 13 }}>Edits you keep appear here, starting from the original.</Text> : null}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {steps.map((s, i) => (
                    <Pressable key={s.id} onPress={() => api.get<Render>(`/api/generations/${s.id}`).then(switchTo).catch(() => {})} style={{ width: 120, gap: 4, padding: 6, borderRadius: 12, borderWidth: s.id === cur.id ? 2 : 1, borderColor: s.id === cur.id ? t.accent : t.line }}>
                      <Text style={{ color: t.fg, fontSize: 13, fontWeight: "600" }}>{i === 0 ? "Original" : OP_LABEL[s.op] ?? "Edit"}</Text>
                      <Text style={{ color: t.muted, fontSize: 12 }} numberOfLines={2}>{i === 0 ? "Start here" : s.prompt}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} style={{ flexGrow: 0 }}>
              {recent.filter((r) => r.kind !== "video" && r.status === "completed" && r.imageUrl).slice(0, 12).map((r) => (
                <Pressable key={r.id} accessibilityLabel="Edit this picture" onPress={() => switchTo(r)} style={{ width: 40, height: 40, borderRadius: 8, overflow: "hidden", borderWidth: r.id === cur.id ? 2 : 1, borderColor: r.id === cur.id ? t.accent : t.line }}><Image source={{ uri: `${API_URL}/api/generations/${r.id}/thumb`, headers }} cachePolicy="disk" style={{ width: "100%", height: "100%" }} contentFit="cover" /></Pressable>
              ))}
            </ScrollView>

            {mode === "retouch" ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                {ic("Undo", <Undo2 size={17} color={t.fg} />, () => setSi((n) => Math.max(0, n - 1)), { off: si === 0 })}
                {ic("Redo", <Redo2 size={17} color={t.fg} />, () => setSi((n) => Math.min(shapes.length, n + 1)), { off: si >= shapes.length })}
                {ic("Clear the selection", <Trash2 size={17} color={t.fg} />, () => { setShapes([]); setSi(0); }, { off: !hasSel })}
                <View>
                  <Pressable onPress={() => setToolMenu((v) => !v)} style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: t.line }}>
                    {tool === "brush" ? <Brush size={15} color={t.fg} /> : <Lasso size={15} color={t.fg} />}<Text style={{ color: t.fg, fontSize: 14 }}>{tool === "brush" ? "Brush" : "Lasso"}</Text><ChevronDown size={13} color={t.muted} />
                  </Pressable>
                  {toolMenu ? <View style={{ position: "absolute", top: 40, left: 0, zIndex: 5, borderRadius: 12, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, minWidth: 120 }}>{(["brush", "lasso"] as Tool[]).map((k) => <Pressable key={k} onPress={() => { setTool(k); setHand(false); setToolMenu(false); }} style={{ paddingHorizontal: 12, paddingVertical: 11, flexDirection: "row", justifyContent: "space-between" }}><Text style={{ color: t.fg, fontSize: 15 }}>{k === "brush" ? "Brush" : "Lasso"}</Text>{tool === k ? <Check size={14} color={t.accent} /> : null}</Pressable>)}</View> : null}
                </View>
                {tool === "brush" ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Pressable onPress={() => setSize((v) => Math.max(8, v - 12))} style={{ width: 30, height: 30, borderRadius: 999, borderWidth: 1, borderColor: t.line, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 17 }}>−</Text></Pressable>
                    <Text style={{ color: t.fg, fontSize: 14, minWidth: 28, textAlign: "center" }}>{size}</Text>
                    <Pressable onPress={() => setSize((v) => Math.min(160, v + 12))} style={{ width: 30, height: 30, borderRadius: 999, borderWidth: 1, borderColor: t.line, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 17 }}>+</Text></Pressable>
                  </View>
                ) : null}
              </View>
            ) : null}

            {cells ? (
              <View style={{ gap: 8 }}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, alignItems: "center" }}>
                  {cells.map((c, i) => (
                    <Pressable key={i} disabled={c.status !== "completed"} onPress={() => c.id && setPicked(c.id)} style={{ width: 64, height: 64, borderRadius: 10, overflow: "hidden", borderWidth: c.id && c.id === picked ? 2 : 1, borderColor: c.id && c.id === picked ? t.accent : t.line, backgroundColor: t.input, alignItems: "center", justifyContent: "center" }}>
                      {c.status === "completed" && c.url ? <Image source={{ uri: c.url }} style={{ width: "100%", height: "100%" }} contentFit="cover" /> : c.status === "pending" ? <ActivityIndicator color={t.accent} /> : <Text style={{ color: t.danger, fontSize: 11 }}>Failed</Text>}
                    </Pressable>
                  ))}
                  {picked ? <Pressable onPress={() => void keep()} disabled={keeping} style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 40, paddingHorizontal: 14, borderRadius: 999, backgroundColor: t.accent }}>{keeping ? <ActivityIndicator size="small" color={t.onAccent} /> : <Check size={14} color={t.onAccent} />}<Text style={{ color: t.onAccent, fontSize: 14 }}>Keep this one</Text></Pressable> : null}
                </ScrollView>
                {cells.every((c) => c.status !== "pending") ? <Text style={{ color: t.muted, fontSize: 12 }}>The others go to the Bin.</Text> : null}
              </View>
            ) : null}

            <ErrText>{error}</ErrText>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              {mode === "edit"
                ? seg([{ id: "prompt", label: "Prompt" }, { id: "visual", label: "Visual" }], (id) => tab === id, (id) => setTab(id as "prompt" | "visual"))
                : seg([{ id: "replace", label: "Replace" }, { id: "erase", label: "Erase" }], (id) => rop === id, (id) => setRop(id as "replace" | "erase"))}
              <View style={{ flex: 1 }} />
              <PlusMenu onSelect={(src) => void addRef(src)}><Pressable accessibilityLabel="Attach a reference picture" style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: t.line, alignItems: "center", justifyContent: "center" }}>
                <Paperclip size={16} color={t.fg} />
                {userRefs.length ? <View style={{ position: "absolute", top: -3, right: -3, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.onAccent, fontSize: 10 }}>{userRefs.length}</Text></View> : null}
              </Pressable></PlusMenu>
              <View>
                <Pressable onPress={() => setChip((v) => !v)} style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: t.line }}>
                  <Text style={{ color: t.fg, fontSize: 14 }} numberOfLines={1}>{modelId === "auto" ? "Auto" : model?.label ?? "Model"} · {useTier.toUpperCase()}</Text><ChevronDown size={13} color={t.muted} />
                </Pressable>
              </View>
            </View>
            {chip ? (
              <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 14, padding: 12, gap: 10, backgroundColor: t.card }}>
                <Label>Model</Label>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {[{ id: "auto", label: `Auto${model ? ` (${model.label})` : ""}` }, ...pool.map((m) => ({ id: m.id, label: m.label }))].map((o) => <Pressable key={o.id} onPress={() => setModelId(o.id)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: modelId === o.id ? 2 : 1, borderColor: modelId === o.id ? t.accent : t.line }}><Text style={{ color: t.fg, fontSize: 14 }}>{o.label}</Text></Pressable>)}
                </View>
                <Label>Resolution</Label>
                <View style={{ flexDirection: "row", gap: 6 }}>{tiers.map((x) => <Pressable key={x} onPress={() => setTier(x)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: useTier === x ? 2 : 1, borderColor: useTier === x ? t.accent : t.line }}><Text style={{ color: t.fg, fontSize: 14 }}>{x.toUpperCase()}</Text></Pressable>)}</View>
                <Label>Images</Label>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Pressable accessibilityLabel="Fewer images" onPress={() => setQty((n) => Math.max(1, n - 1))} style={{ width: 32, height: 32, borderRadius: 999, borderWidth: 1, borderColor: t.line, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 17 }}>−</Text></Pressable>
                  <Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>{qty}</Text>
                  <Pressable accessibilityLabel="More images" onPress={() => setQty((n) => Math.min(4, n + 1))} style={{ width: 32, height: 32, borderRadius: 999, borderWidth: 1, borderColor: t.line, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 17 }}>+</Text></Pressable>
                </View>
              </View>
            ) : null}
            {userRefs.length ? (
              <ScrollView horizontal contentContainerStyle={{ gap: 6 }} style={{ flexGrow: 0 }}>
                {userRefs.map((r) => <View key={r.id}><Image source={{ uri: r.imageUrl }} style={{ width: 44, height: 44, borderRadius: 8 }} contentFit="cover" /><Pressable accessibilityLabel="Remove this reference" onPress={() => setUserRefs((l) => l.filter((x) => x.id !== r.id))} style={{ position: "absolute", top: -4, right: -4, width: 18, height: 18, borderRadius: 9, backgroundColor: t.card, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><X size={11} color={t.fg} /></Pressable></View>)}
              </ScrollView>
            ) : null}
            {mode === "edit" && tab === "visual" ? (
              <View style={{ gap: 8 }}>
                {pins.map((p, i) => (
                  <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}>{i + 1}</Text></View>
                    <TextInput value={p.text} maxLength={400} placeholder="Change here…" placeholderTextColor={t.placeholder} onChangeText={(v) => setPins((l) => l.map((q, k) => (k === i ? { ...q, text: v } : q)))} style={{ flex: 1, backgroundColor: t.input, color: t.fg, borderWidth: 1, borderColor: t.line, borderRadius: 12, paddingHorizontal: 12, height: 40, fontSize: 16 }} />
                    <Pressable accessibilityLabel={`Remove point ${i + 1}`} onPress={() => setPins((l) => l.filter((_, k) => k !== i))}><X size={16} color={t.muted} /></Pressable>
                  </View>
                ))}
                <Text style={{ color: t.muted, fontSize: 13 }}>{pins.length ? `${pins.length} ${pins.length === 1 ? "point" : "points"}. Tap the picture to add another.` : "Add annotations by tapping on the image"}</Text>
              </View>
            ) : <NoteField value={text} onChange={setText} placeholder={placeholder} />}
            {issue && !error ? <Text style={{ color: t.muted, fontSize: 13 }}>{issue}</Text> : null}
            {models.length && !model ? <ErrText>{mode === "retouch" ? `${RETOUCH_NAME} needs a model that takes a selection, and none is connected yet.` : `${EDIT_NAME} needs a model that edits pictures, and none is connected yet.`}</ErrText> : null}
            <GenBtn label="Generate" price={total} free={unit != null && freeLeft >= qty} busy={busy} disabled={!!issue || !model} onPress={() => void generate()} />
          </SwipeScroll>
        </Animated.View>
      </ScaleView></SwipeRoot>
    </Modal>
  );
}
