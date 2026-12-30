import { Images, Lock, Maximize2, Plus, RotateCcw, Unlock, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { PRESETS as UP_PRESETS, PRESET_HINT, PRESET_LABEL, type Preset } from "@/lib/tools/upscale-models";
import { errText, useApi } from "@/lib/api";
import { LAYER_COUNTS, taskPrice, UPSCALE_SIZES, upscalePlan } from "@/lib/nano3";
import type { ImageModel } from "@/lib/types";
import { Image } from "expo-image";
import { Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { Bar, ErrText, GenBtn, Label, NoteField, Pills, SelectChip, ToolSheet } from "./kit";
import { CustomColor, Stage } from "./Stages";
import { DEFAULT_SKIN, FEATURE_NAME as SKIN_NAME, PRESETS as SKIN_PRESETS, VERSIONS, clean as cleanSkin, type SkinSettings } from "@/lib/tools/skin-prompt";
import { COLORS, DEFAULT_LIGHT, ELEV_MAX, ELEV_MIN, FEATURE_NAME as LIGHT_NAME, INTENSITY_MAX, MAX_LIGHTS, QUICK, clean as cleanLight, type Light } from "@/lib/tools/relight-prompt";
import { DEFAULT_CAM, FEATURE_NAME as CAM_NAME, MAX_CAMERAS, PRESETS as CAM_PRESETS, VERTICAL_MAX, VERTICAL_MIN, ZOOMS, cleanCam, moveCams, startCams, type Cam, type ZoomId } from "@/lib/tools/camera-prompt";
import { useTheme } from "@/theme";

type Common = { open: boolean; uri: string; sourceId?: string; tiers: string[]; unit: (tier: string) => number | null; freeLeft: number; busy: boolean; error: string; onClose: () => void };
const tierOpts = (tiers: string[]) => tiers.map((x) => ({ id: x, label: x.toUpperCase() }));
const firstTier = (tiers: string[]) => (tiers.includes("2k") ? "2k" : tiers[tiers.length - 1] ?? "1k");

export type SkinRun = { settings: SkinSettings; note: string; tier: string };
export function SkinPanel({ open, uri, tiers, unit, freeLeft, busy, error, onRun, onClose }: Common & { onRun: (r: SkinRun) => void }) {
  const t = useTheme();
  const [s, setS] = useState<SkinSettings>(DEFAULT_SKIN);
  const [note, setNote] = useState("");
  const [tier, setTier] = useState(firstTier(tiers));
  const set = (p: Partial<SkinSettings>) => setS((x) => cleanSkin({ ...x, ...p }));
  return (
    <ToolSheet open={open} onClose={onClose} title={SKIN_NAME} subtitle="Natural, realistic skin on the same portrait" thumb={uri}>
      <Label>Preview</Label>
      <View style={{ width: "100%", aspectRatio: 300 / 240, borderRadius: 16, overflow: "hidden", backgroundColor: t.stage }}><Image source={{ uri }} style={{ width: "100%", height: "100%" }} contentFit="contain" /></View>
      <Label>Version</Label>
      <Pills items={VERSIONS.map((v) => ({ id: v.id, label: v.label }))} isOn={(id) => s.version === id} onPick={(id) => set({ version: id as SkinSettings["version"] })} />
      {s.version === "flexible" ? (<><Label>Optimized for</Label><Pills items={SKIN_PRESETS.map((p) => ({ id: p.id, label: p.label }))} isOn={(id) => s.preset === id} onPick={(id) => set({ preset: id as SkinSettings["preset"] })} /></>) : null}
      <Label>Settings</Label>
      {s.version === "faithful" ? <Bar label="Skin detail" min={0} max={100} value={s.detail} unit="%" onChange={(v) => set({ detail: v })} /> : null}
      <Bar label="Sharpen" min={0} max={100} value={s.sharpen} unit="%" onChange={(v) => set({ sharpen: v })} />
      <Bar label="Smart grain" min={0} max={100} value={s.grain} unit="%" onChange={(v) => set({ grain: v })} />
      <View style={{ flexDirection: "row", gap: 8 }}><SelectChip label="Quality" icon={<Maximize2 size={14} color={t.fg} />} value={tier} options={tierOpts(tiers)} onChange={setTier} /></View>
      <NoteField value={note} onChange={setNote} placeholder="Add a note (optional), for example: keep the freckles" />
      <ErrText>{error}</ErrText>
      <GenBtn label="Enhance" busyLabel="Enhancing" price={unit(tier)} free={freeLeft >= 1 && unit(tier) != null} busy={busy} onPress={() => onRun({ settings: s, note, tier })} />
    </ToolSheet>
  );
}

export type RelightRun = { lights: Light[]; note: string; tier: string; count: number };
type RelightProps = Common & { onRun: (r: RelightRun) => void };
/** Opened fresh each time, as on the website. */
export function RelightPanel(p: RelightProps) { return p.open ? <RelightSheet {...p} /> : null; }
function RelightSheet({ open, uri, sourceId, tiers, unit, freeLeft, busy, error, onRun, onClose }: RelightProps) {
  const t = useTheme();
  const [lights, setLights] = useState<Light[]>([DEFAULT_LIGHT]);
  const [sel, setSel] = useState(0);
  const [note, setNote] = useState("");
  const [tier, setTier] = useState(firstTier(tiers));
  const [count, setCount] = useState(1);
  const light = lights[sel] ?? lights[0];
  const changed = lights.length > 1 || lights.some((l) => JSON.stringify(l) !== JSON.stringify(DEFAULT_LIGHT));
  const change = (p: Partial<Light>) => setLights((l) => l.map((x, i) => (i === sel ? cleanLight({ ...x, ...p }) : x)));
  const add = () => setLights((l) => { if (l.length >= MAX_LIGHTS) return l; setSel(l.length); return [...l, cleanLight({ ...DEFAULT_LIGHT, rotate: 90 * l.length })]; });
  const remove = (i: number) => setLights((l) => { if (l.length < 2) return l; setSel(0); return l.filter((_, k) => k !== i); });
  const isCustom = !COLORS.some((c) => c.hex === light.color);
  return (
    <ToolSheet open={open} onClose={onClose} title={LIGHT_NAME} subtitle="The same picture, lit from somewhere else" thumb={uri}>
      <Label>Light preview</Label>
      <View>
        <Stage uri={uri} sourceId={sourceId} kind="light" items={lights} sel={sel} onSelect={setSel} onMove={(i, p) => setLights((l) => l.map((x, k) => (k === i ? cleanLight({ ...x, ...p }) : x)))} />
        {changed ? <Pressable accessibilityLabel="Reset the lights" onPress={() => { setLights([DEFAULT_LIGHT]); setSel(0); }} style={{ position: "absolute", right: 8, bottom: 8, width: 30, height: 30, borderRadius: 999, borderWidth: 1, borderColor: t.line, backgroundColor: t.card, alignItems: "center", justifyContent: "center" }}><RotateCcw size={14} color={t.fg} /></Pressable> : null}
      </View>
      <Label>Quick select</Label>
      <Pills items={QUICK.map((q) => ({ id: q.id, label: q.label }))} isOn={(id) => { const q = QUICK.find((x) => x.id === id)!; const want = q.patch(light); return want.rotate === light.rotate && want.elevation === light.elevation; }} onPick={(id) => change(QUICK.find((x) => x.id === id)!.patch(light))} />
      <Label>Light settings</Label>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
          {lights.map((l, i) => (
            <Pressable key={i} onPress={() => setSel(i)} style={{ minWidth: 38, height: 38, borderRadius: 999, borderWidth: 1, borderColor: i === sel ? t.accent : t.line, backgroundColor: i === sel ? t.input : t.chip, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 8 }}>
              <Text style={{ color: t.fg, fontSize: 15 }}>{i + 1}</Text><View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: l.color, borderWidth: 1, borderColor: "rgba(255,255,255,0.5)" }} />
            </Pressable>
          ))}
          {lights.length < MAX_LIGHTS ? <Pressable accessibilityLabel="Add a light" onPress={add} style={{ width: 38, height: 38, borderRadius: 999, borderWidth: 1, borderColor: t.line, alignItems: "center", justifyContent: "center" }}><Plus size={14} color={t.fg} /></Pressable> : null}
          {lights.length > 1 ? <Pressable accessibilityLabel="Remove this light" onPress={() => remove(sel)} style={{ width: 38, height: 38, borderRadius: 999, borderWidth: 1, borderColor: t.line, alignItems: "center", justifyContent: "center" }}><X size={14} color={t.fg} /></Pressable> : null}
        </View>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {COLORS.map((c) => <Pressable key={c.id} accessibilityLabel={c.label} onPress={() => change({ color: c.hex })} style={{ width: 30, height: 30, borderRadius: 1599, backgroundColor: c.hex, borderWidth: 2, borderColor: light.color === c.hex ? "#fff" : "transparent" }} />)}
          <CustomColor value={light.color} on={isCustom} onChange={(hex) => change({ color: hex })} />
        </View>
      </View>
      <Bar label="Rotate" min={0} max={359} value={light.rotate} unit="°" onChange={(v) => change({ rotate: v })} />
      <Bar label="Elevation" min={ELEV_MIN} max={ELEV_MAX} value={light.elevation} unit="°" onChange={(v) => change({ elevation: v })} />
      <Bar label="Intensity" min={0} max={INTENSITY_MAX} value={light.intensity} onChange={(v) => change({ intensity: v })} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <SelectChip label="Quality" icon={<Maximize2 size={14} color={t.fg} />} value={tier} options={tierOpts(tiers)} onChange={setTier} />
        <SelectChip label="Images" flex={false} icon={<Images size={14} color={t.fg} />} value={String(count)} options={[1, 2, 3, 4].map((n) => ({ id: String(n), label: `x${n}` }))} onChange={(v) => setCount(Number(v))} />
      </View>
      <NoteField value={note} onChange={setNote} placeholder="Add a note (optional), for example: soft shadows" />
      <ErrText>{error}</ErrText>
      <GenBtn price={unit(tier) != null ? (unit(tier) as number) * count : null} free={freeLeft >= count && unit(tier) != null} busy={busy} onPress={() => onRun({ lights, note, tier, count })} />
    </ToolSheet>
  );
}

const ZOOM_SCALE: Record<ZoomId, number> = { initial: 1, medium: 1.25, medium_close: 1.5, closer: 1.9, far: 0.7 };
export type CameraRun = { cams: Cam[]; note: string; tier: string };
type CameraProps = Common & { onRun: (r: CameraRun) => void };
export function CameraPanel(p: CameraProps) { return p.open ? <CameraSheet {...p} /> : null; }
function CameraSheet({ open, uri, sourceId, tiers, unit, freeLeft, busy, error, onRun, onClose }: CameraProps) {
  const t = useTheme();
  const [cams, setCams] = useState<Cam[]>(() => startCams(1));
  const [sel, setSel] = useState(0);
  const [locked, setLocked] = useState(false);
  const [note, setNote] = useState("");
  const [tier, setTier] = useState(firstTier(tiers));
  const cam = cams[sel] ?? cams[0] ?? DEFAULT_CAM;
  const changed = cams.length > 1 || JSON.stringify(cams[0]) !== JSON.stringify(startCams(1)[0]);
  const change = (p: Partial<Cam>) => setCams((l) => moveCams(l, Math.min(sel, l.length - 1), cleanCam({ ...(l[sel] ?? DEFAULT_CAM), ...p }), locked));
  const add = () => setCams((l) => { if (l.length >= MAX_CAMERAS) return l; const last = l[l.length - 1] ?? DEFAULT_CAM; setSel(l.length); return [...l, cleanCam({ ...last, rotate: last.rotate + 180 })]; });
  const remove = (i: number) => setCams((l) => { if (l.length < 2) return l; setSel(0); return l.filter((_, k) => k !== i); });
  const zi = Math.max(0, ZOOMS.findIndex((z) => z.id === cam.zoom));
  const rot = cam.rotate > 180 ? cam.rotate - 360 : cam.rotate;
  return (
    <ToolSheet open={open} onClose={onClose} title={CAM_NAME} subtitle="The same picture from a new camera position" thumb={uri}>
      <Label>Camera preview</Label>
      <View>
        <Stage uri={uri} sourceId={sourceId} kind="camera" items={cams} sel={sel} onSelect={setSel} onMove={(i, p) => setCams((l) => moveCams(l, i, cleanCam({ ...l[i], ...p }), locked))} />
        {changed ? <Pressable accessibilityLabel="Reset the cameras" onPress={() => { setCams(startCams(1)); setSel(0); }} style={{ position: "absolute", left: 8, bottom: 8, width: 30, height: 30, borderRadius: 999, borderWidth: 1, borderColor: t.line, backgroundColor: t.card, alignItems: "center", justifyContent: "center" }}><RotateCcw size={14} color={t.fg} /></Pressable> : null}
        <View style={{ position: "absolute", top: 8, right: 8, width: 64, height: 76, backgroundColor: "#1a1a20", borderRadius: 10, overflow: "hidden", alignItems: "center", justifyContent: "center" }}>
          {/* a layer of its own: on the iPhone the tilted picture otherwise cuts through the word under it */}
          <View collapsable={false} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", overflow: "hidden" }}><Image source={{ uri }} style={{ width: "70%", height: "70%", transform: [{ perspective: 180 }, { rotateY: `${-Math.round(rot)}deg` }, { rotateX: `${Math.round(cam.vertical * 0.5)}deg` }, { scale: ZOOM_SCALE[cam.zoom] }] }} contentFit="contain" /></View>
          <Text style={{ position: "absolute", bottom: 2, left: 0, right: 0, textAlign: "center", fontSize: 11, color: "#bbb" }}>Preview</Text>
        </View>
      </View>
      <Label>Quick select</Label>
      <Pills cols={4} items={CAM_PRESETS.map((p) => ({ id: p.id, label: p.label }))} isOn={(id) => { const p = CAM_PRESETS.find((x) => x.id === id)!; return Object.entries(p.patch).every(([k, v]) => cam[k as keyof Cam] === v); }} onPick={(id) => change(CAM_PRESETS.find((x) => x.id === id)!.patch)} />
      <Label>Camera settings</Label>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {cams.map((_, i) => (
            <Pressable key={i} onPress={() => setSel(i)} style={{ minWidth: 38, height: 38, borderRadius: 999, borderWidth: 1, borderColor: i === sel ? t.accent : t.line, backgroundColor: i === sel ? t.input : t.chip, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 }}><Text style={{ color: t.fg, fontSize: 15 }}>{i + 1}</Text></Pressable>
          ))}
          {cams.length < MAX_CAMERAS ? <Pressable accessibilityLabel="Add a camera" onPress={add} style={{ width: 38, height: 38, borderRadius: 999, borderWidth: 1, borderColor: t.line, alignItems: "center", justifyContent: "center" }}><Plus size={14} color={t.fg} /></Pressable> : null}
          {cams.length > 1 ? <Pressable accessibilityLabel="Remove this camera" onPress={() => remove(sel)} style={{ width: 38, height: 38, borderRadius: 999, borderWidth: 1, borderColor: t.line, alignItems: "center", justifyContent: "center" }}><X size={14} color={t.fg} /></Pressable> : null}
        </View>
        {cams.length > 1 ? (
          <Pressable onPress={() => setLocked((v) => !v)} style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 32, paddingHorizontal: 12, borderRadius: 999, borderWidth: locked ? 2 : 1, borderColor: locked ? t.accent : t.line }}>
            {locked ? <Lock size={13} color={t.fg} /> : <Unlock size={13} color={t.fg} />}<Text style={{ color: t.fg, fontSize: 13 }}>Move together</Text>
          </Pressable>
        ) : null}
      </View>
      <Bar label="Rotate" min={0} max={359} value={cam.rotate} unit="°" onChange={(v) => change({ rotate: v })} />
      <Bar label="Vertical" min={VERTICAL_MIN} max={VERTICAL_MAX} value={cam.vertical} unit="°" onChange={(v) => change({ vertical: v })} />
      <Bar label="Zoom" min={0} max={ZOOMS.length - 1} value={zi} text={ZOOMS[zi].label} onChange={(v) => change({ zoom: ZOOMS[Math.round(v)].id })} />
      <View style={{ flexDirection: "row", gap: 8 }}><SelectChip label="Quality" icon={<Maximize2 size={14} color={t.fg} />} value={tier} options={tierOpts(tiers)} onChange={setTier} /></View>
      <NoteField value={note} onChange={setNote} placeholder="Add a note (optional), for example: keep the sunglasses on" />
      <ErrText>{error}</ErrText>
      <GenBtn price={unit(tier) != null ? (unit(tier) as number) * cams.length : null} free={freeLeft >= cams.length && unit(tier) != null} busy={busy} onPress={() => onRun({ cams, note, tier })} />
    </ToolSheet>
  );
}


type Quote = { ok: true; outW: number; outH: number; credits: number | null } | { ok: false; error: string } | null;
/** Upscale for a finished picture: the same panel shell as Relight and Change camera. The result is a new picture; the original stays. */
/** Takes a finished picture apart (the website's LayersPanel): a clean background and each part on a see-through picture of the same size. */
export function LayersPanel({ open, uri, model, sourceId, projectId, onClose, onStarted }: { open: boolean; uri: string; model: ImageModel; sourceId: string; projectId?: string; onClose: () => void; onStarted: (id: string) => void }) {
  const api = useApi();
  const [count, setCount] = useState(4);
  const [parts, setParts] = useState("");
  const [size, setSize] = useState("2k");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const d = await api.post<{ id: string }>("/api/generate", { model: model.id, task: "layers", layers: count, layerParts: parts.split(/[\n,]/).map((p) => p.trim()).filter(Boolean), resolution: size, aspectRatio: "auto", projectId, references: [{ type: "render", id: sourceId }] });
      onStarted(d.id); onClose();
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }
  return (
    <ToolSheet open={open} onClose={onClose} title="Layers" subtitle="A clean background, and each part on its own see-through picture" thumb={uri || undefined}>
      <Label>How many layers</Label>
      <Pills cols={4} items={LAYER_COUNTS.map((n) => ({ id: String(n), label: String(n) }))} isOn={(id) => count === Number(id)} onPick={(id) => setCount(Number(id))} />
      <Label>Parts to separate (optional)</Label>
      <NoteField value={parts} onChange={setParts} placeholder="the bottle, the flowers, the title" />
      <Label>Size</Label>
      <Pills cols={2} items={[{ id: "1k", label: "1K" }, { id: "2k", label: "2K" }]} isOn={(id) => size === id} onPick={setSize} />
      <ErrText>{error}</ErrText>
      <GenBtn label="Split into layers" busyLabel="Starting" busy={busy} price={taskPrice("layers", model.prices, size, count)} onPress={() => void run()} />
    </ToolSheet>
  );
}

export function UpscalePanel({ open, uri, source, onClose, onStarted, nano, projectId }: { /** Nano Banana 3, while its Upscale is switched on: pictures up to 8K. */ nano?: ImageModel | null; projectId?: string; open: boolean; uri: string; source: { id: string; width: number | null; height: number | null; kind?: "image" | "video" }; onClose: () => void; onStarted: (id?: string) => void }) {
  const t = useTheme();
  const api = useApi();
  const video = source.kind === "video";
  const [target, setTarget] = useState<"1080p" | "4k">(video && (source.height ?? 0) >= 1080 ? "4k" : "1080p");
  const [preset, setPreset] = useState<Preset>("auto");
  const [scale, setScale] = useState(2);
  const [creativity, setCreativity] = useState(3);
  const [quote, setQuote] = useState<Quote>(null);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const seq = useRef(0);
  const sizes = nano ? UPSCALE_SIZES.filter((s) => nano.resolutions.includes(s)) : [];
  const [chosen, setNanoOn] = useState(false), [nSize, setNSize] = useState("4k");
  const nanoOn = !!nano && (chosen || available === false); // the only one there is
  const nanoSize = sizes.includes(nSize) ? nSize : sizes[sizes.length - 1] ?? "2k";
  const plan = nanoOn ? upscalePlan(source.width, source.height, nanoSize) : null;
  useEffect(() => { if (open) api.get<{ available?: boolean }>("/api/upscale/quote").then((d) => setAvailable(!!d?.available)).catch(() => setAvailable(false)); }, [open, api]);
  const body = () => ({ sourceId: source.id, preset, ...(video ? { target } : { scale }), ...(preset === "creative" ? { creativity: video ? creativity / 10 : creativity } : {}) });
  useEffect(() => {
    if (!open || !available) return;
    const mine = ++seq.current; setQuote(null);
    const tm = setTimeout(() => {
      api.post<{ ok?: boolean; outW?: number; outH?: number; credits?: number | null; error?: string }>("/api/upscale/quote", body())
        .then((d) => { if (seq.current === mine) setQuote(d?.ok ? { ok: true, outW: d.outW!, outH: d.outH!, credits: d.credits ?? null } : { ok: false, error: d?.error ?? "Could not work out the price." }); })
        .catch((e) => { if (seq.current === mine) setQuote({ ok: false, error: errText(e) }); });
    }, 250);
    return () => clearTimeout(tm);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, available, preset, scale, target, source.id]);
  async function run() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const d = await api.post<{ item?: { id: string }; id?: string }>(nanoOn ? "/api/generate" : "/api/upscale", nanoOn ? { model: nano!.id, task: "upscale", resolution: nanoSize, aspectRatio: "auto", projectId, references: [{ type: "render", id: source.id }] } : body());
      onStarted(d?.item?.id ?? d?.id); onClose(); } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }
  const ok = quote && quote.ok ? quote : null;
  const note = plan ? (plan.ok ? "" : plan.error) : available === false ? "Upscale isn't available yet." : quote && !quote.ok ? quote.error : "";
  const size = source.width && source.height ? `${source.width} × ${source.height}` : "";
  return (
    <ToolSheet open={open} onClose={onClose} title="Upscale" subtitle={video ? "A sharper, higher-resolution copy of the clip" : "A sharper, higher-resolution copy of the picture"} thumb={uri || undefined}>
      <Label>Style</Label>
      <Pills items={[...(available === false && nano ? [] : UP_PRESETS.map((p) => ({ id: p as string, label: PRESET_LABEL[p] }))), ...(nano ? [{ id: "nano", label: nano.label }] : [])]} isOn={(id) => (nanoOn ? id === "nano" : preset === id)} onPick={(id) => { setError(""); setNanoOn(id === "nano"); if (id !== "nano") setPreset(id as Preset); }} />
      <Text style={{ color: t.muted, fontSize: 13 }}>{nanoOn ? `Keeps the composition and adds fine detail, up to ${sizes[sizes.length - 1]?.toUpperCase()}.` : PRESET_HINT[video ? "video" : "image"][preset]}</Text>
      <Label>{video ? "Output resolution" : "Size"}</Label>
      {video
        ? <Pills cols={2} items={[{ id: "1080p", label: "1080p" }, { id: "4k", label: "4K" }]} isOn={(id) => target === id} onPick={(id) => setTarget(id as "1080p" | "4k")} />
        : nanoOn ? <Pills cols={sizes.length > 2 ? 3 : 2} items={sizes.map((s) => ({ id: s, label: s.toUpperCase() }))} isOn={(id) => nanoSize === id} onPick={setNSize} />
        : <Pills cols={2} items={[2, 4].map((n) => ({ id: String(n), label: `${n}x` }))} isOn={(id) => scale === Number(id)} onPick={(id) => setScale(Number(id))} />}
      {!nanoOn && preset === "creative" ? <Bar label="Creativity" min={1} max={9} value={creativity} onChange={setCreativity} /> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16, minHeight: 18 }}>
        {size ? <Text style={{ color: t.fg, fontSize: 13, opacity: 0.75 }}>From {size}</Text> : null}
        {!nanoOn && ok ? <Text style={{ color: t.fg, fontSize: 13, opacity: 0.75 }}>To {ok.outW} × {ok.outH}</Text> : null}
      </View>
      <ErrText>{error || note}</ErrText>
      <GenBtn label="Upscale" busyLabel="Starting" busy={busy} disabled={nanoOn ? !plan?.ok : !ok || available !== true} price={nanoOn ? (plan?.ok ? taskPrice("upscale", nano!.prices, plan.tier) : null) : ok ? ok.credits : null} onPress={() => void run()} />
    </ToolSheet>
  );
}
