import { useRouter } from "expo-router";
import { save } from "@/lib/save";
import { Columns2, Download, Grid3x3, Layers, Maximize2, RectangleHorizontal, Shapes, X, ZoomIn , ArrowLeft } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { Image } from "expo-image";
import { ErrText, GenBtn, Label, NoteField, SelectChip, ToolSheet } from "./kit";
import { ScaleView } from "@/components/ScaleView";
import { errText, useApi } from "@/lib/api";
import { tierResolution } from "@/lib/image-start";
import { toolModel } from "@/lib/tools/picture-tools";
import { ETHNICITIES, FEATURE_NAME, GENDERS, GRIDS, MODES, PEOPLE, PERSPECTIVES, defaultPerspectives, gridCount, initialState, parseScenes, problem, ratioChoices, type GenderId, type GridId, type ModeId, type PeopleId, type VarState } from "@/lib/tools/variations-prompt";
import type { Recipe } from "@/lib/tools/recipe";
import type { ImageModel, Render } from "@/lib/types";
import { useTheme } from "@/theme";
import { newId } from "@/lib/id";

type Cell = { id: string | null; status: "pending" | "completed" | "failed"; error?: string; url?: string };
const MODE_LABEL: Record<string, string> = { reframe: "Reframe", storyboard: "Storyboard", people: "People", custom: "Custom" };

function Seg({ items, isOn, onPick }: { items: { id: string; label: string }[]; isOn: (id: string) => boolean; onPick: (id: string) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {items.map((it) => (
        <Pressable key={it.id} onPress={() => onPick(it.id)} style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: isOn(it.id) ? 2 : 1, borderColor: isOn(it.id) ? t.accent : t.line, backgroundColor: t.input }}>
          <Text style={{ color: t.fg, fontSize: 15 }}>{it.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
function Checks({ items, picked, max, onToggle }: { items: { id: string; label: string }[]; picked: string[]; max: number; onToggle: (id: string) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {items.map((it) => {
        const on = picked.includes(it.id), off = !on && picked.length >= max;
        return (
          <Pressable key={it.id} disabled={off} onPress={() => onToggle(it.id)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: on ? 2 : 1, borderColor: on ? t.accent : t.line, backgroundColor: t.input, opacity: off ? 0.45 : 1, flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={{ width: 14, height: 14, borderRadius: 4, borderWidth: 1, borderColor: on ? t.accent : t.line2, backgroundColor: on ? t.accent : "transparent" }} />
            <Text style={{ color: t.fg, fontSize: 14 }}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function VariationsPanel({ open, onClose, source, models, projectId, freeLeft, onUseAsReference, onUpscale }: {
  open: boolean; onClose: () => void; source: Render; models: ImageModel[]; projectId?: string; freeLeft: number;
  onUseAsReference: (r: { id: string; imageUrl: string }) => void; onUpscale: (id: string) => void;
}) {
  const t = useTheme();
  const router = useRouter();
  const api = useApi();
  const model = useMemo(() => toolModel(models, "camera"), [models]);
  const tiers = useMemo(() => (model ? ["1k", ...(model.resolutions.includes("1080p") ? ["1.5k"] : []), ...(model.resolutions.includes("2k") ? ["2k"] : []), ...(model.resolutions.includes("4k") ? ["4k"] : [])] : ["1k"]), [model]);
  const ratios = useMemo(() => ratioChoices(model?.ratios ?? []), [model]);
  const [s, setS] = useState<VarState>(initialState);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [storyBusy, setStoryBusy] = useState(false);
  const [error, setError] = useState("");
  const [cells, setCells] = useState<Cell[] | null>(null);
  const [sheet, setSheet] = useState<{ id?: string; url?: string; busy: boolean; error: string }>({ busy: false, error: "" });
  const [view, setView] = useState<{ id: string; url: string; sheet?: boolean } | null>(null);
  const [compare, setCompare] = useState(false);
  const [note, setNote] = useState("");
  const [made, setMade] = useState<{ s: VarState; grid: string } | null>(null);
  const n = gridCount(s.grid);
  const tier = tiers.includes(s.tier) ? s.tier : tiers.includes("2k") ? "2k" : tiers[tiers.length - 1] ?? "1k";
  const issue = problem(s, consent);
  const patch = (p: Partial<VarState>) => setS((x) => ({ ...x, ...p }));
  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((v) => v !== id) : list.length >= n ? list : [...list, id]);
  function setGrid(g: GridId) {
    const k = gridCount(g);
    setS((x) => ({ ...x, grid: g, perspectives: x.perspectives.length > k ? x.perspectives.slice(0, k) : x.perspectives.length < k ? [...x.perspectives, ...defaultPerspectives(16).filter((id) => !x.perspectives.includes(id))].slice(0, k) : x.perspectives, ethnicities: x.ethnicities.slice(0, k) }));
  }
  useEffect(() => { setS((x) => ({ ...x, tier: tiers.includes(x.tier) ? x.tier : tiers.includes("2k") ? "2k" : tiers[tiers.length - 1] ?? "1k", ratio: ratios.includes(x.ratio) ? x.ratio : "auto" })); }, [tiers, ratios]);

  async function writeStory(quiet = false): Promise<string[] | null> {
    setStoryBusy(true); if (!quiet) setError("");
    try {
      const d = await api.post<{ scenes?: string[] }>("/api/variations/narrative", { n, hint: "", picture: { type: "render", id: source.id } });
      if (!Array.isArray(d.scenes)) throw new Error("The story could not be written. Please try again.");
      setS((x) => ({ ...x, narrative: d.scenes!.map((tx, i) => `Scene ${i + 1}: ${tx}`).join("\n") }));
      return d.scenes;
    } catch (e) { if (!quiet) setError(errText(e)); return null; } finally { setStoryBusy(false); }
  }

  async function run() {
    if (!model || busy || issue) return;
    setBusy(true); setError("");
    try {
      let state = { ...s, tier };
      if (state.mode === "storyboard" && state.auto && parseScenes(state.narrative).length !== n) {
        const scenes = await writeStory(true);
        if (scenes) state = { ...state, narrative: scenes.map((tx, i) => `Scene ${i + 1}: ${tx}`).join("\n") };
      }
      const sp = model.seed as { supported: boolean; min?: number; max?: number };
      const lo = sp.min ?? 1, hi = sp.max ?? 1000000;
      const seed = sp.supported ? lo + Math.floor(Math.random() * Math.min(hi - lo, 999_999)) : undefined;
      const batchId = newId();
      const out = await Promise.all(Array.from({ length: n }, async (_, i): Promise<Cell> => {
        try {
          const r = await api.post<{ id: string }>("/api/generate", { recipe: { tool: "variation", state, index: i } satisfies Recipe, aspectRatio: state.ratio, model: model.id, batchId, resolution: model.resolutions.length ? tierResolution(model.resolutions, tier) : undefined, projectId, references: [{ type: "render", id: source.id }], ...(sp.supported ? { lockSeed: true, seed: lo + ((seed! - lo + i) % (hi - lo + 1)) } : {}) });
          return { id: r.id, status: "pending" };
        } catch (e) { return { id: null, status: "failed", error: errText(e) }; }
      }));
      if (!out.some((c) => c.id)) throw new Error(out.find((c) => c.error)?.error ?? "Something went wrong. Please try again.");
      setMade({ s: state, grid: state.grid }); setSheet({ busy: false, error: "" }); setCells(out);
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }

  useEffect(() => {
    if (!cells || cells.every((c) => c.status !== "pending")) return;
    let live = true;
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
      if (live) setCells(next);
    }, 3000);
    return () => { live = false; clearInterval(tm); };
  }, [cells, api]);

  const done = cells?.filter((c) => c.status === "completed" && c.id) ?? [];
  const settled = !!cells && cells.every((c) => c.status !== "pending");
  const sheetStarted = useRef(false);
  useEffect(() => { if (!cells) sheetStarted.current = false; }, [cells]);
  useEffect(() => {
    if (!settled || done.length < 2 || sheetStarted.current) return;
    sheetStarted.current = true;
    setSheet({ busy: true, error: "" });
    api.post<{ id?: string }>("/api/variations/sheet", { ids: done.map((c) => c.id), grid: made?.grid ?? s.grid, mode: made?.s.mode, referenceId: source.id })
      .then(async (d) => { if (typeof d.id !== "string") throw new Error("The sheet could not be made."); const g = await api.get<{ imageUrl?: string }>(`/api/generations/${d.id}`); setSheet({ id: d.id, url: g.imageUrl, busy: false, error: "" }); })
      .catch((e) => setSheet({ busy: false, error: errText(e) }));
  }, [settled, done.length]); // eslint-disable-line react-hooks/exhaustive-deps

  async function toCanvas(ids: string[]) {
    if (!projectId) { setNote("Open a project first."); return; }
    setNote("Making a canvas…");
    const nodes = ids.map((id, i) => ({ id: `n-${Date.now().toString(36)}${i}`, type: "image", position: { x: (i % 3) * 340, y: Math.floor(i / 3) * 420 }, data: { ref: { type: "render", id, label: `Variation ${i + 1}` } } }));
    try { const r = await api.post<{ item: { id: string } }>("/api/canvases", { projectId, name: "Variations", data: { nodes, edges: [], viewport: null }, thumbId: null }); setNote(""); setView(null); onClose(); router.push({ pathname: "/canvas", params: { c: r.item.id } }); } catch (e) { setNote(errText(e)); }
  }

  const cols = Number((made?.grid ?? s.grid).split("x")[1]);
  const tierOpts = tiers.map((x) => ({ id: x, label: x.toUpperCase() }));
  const unit = model ? (model.prices ? (model.prices as Record<string, number>)[tierResolution(model.resolutions, tier) ?? "default"] ?? Object.values(model.prices)[0] ?? null : null) : null;
  const act = (label: string, icon: React.ReactNode, fn: () => void, off?: boolean) => (
    <Pressable key={label} disabled={off} onPress={fn} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, opacity: off ? 0.5 : 1 }}>{icon}<Text style={{ color: t.fg, fontSize: 14 }}>{label}</Text></Pressable>
  );
  return (
    <>
      <ToolSheet open={open && !view} onClose={onClose} title={FEATURE_NAME} subtitle={cells ? `${MODE_LABEL[made?.s.mode ?? ""] ?? "Variations"}, ${made?.grid}` : "One picture, a set of controlled versions"} thumb={source.imageUrl ?? undefined}>
        {!cells ? (<>
          <Label>Mode</Label>
          <Seg items={MODES.map((m) => ({ id: m.id, label: m.label }))} isOn={(id) => s.mode === id} onPick={(id) => patch({ mode: id as ModeId })} />
          <Text style={{ color: t.muted, fontSize: 13 }}>{MODES.find((m) => m.id === s.mode)?.hint}</Text>
          {s.mode === "reframe" ? (<><Label>{`Perspectives ${s.perspectives.length}/${n}`}</Label><Checks items={PERSPECTIVES.map((p) => ({ id: p.id, label: p.label }))} picked={s.perspectives} max={n} onToggle={(id) => patch({ perspectives: toggle(s.perspectives, id) })} /></>) : null}
          {s.mode === "storyboard" ? (<>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Label>Narrative</Label>
              <Pressable onPress={() => patch({ auto: !s.auto })} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><View style={{ width: 14, height: 14, borderRadius: 4, borderWidth: 1, borderColor: s.auto ? t.accent : t.line2, backgroundColor: s.auto ? t.accent : "transparent" }} /><Text style={{ color: t.fg, fontSize: 14 }}>Auto</Text></Pressable>
            </View>
            <NoteField value={s.narrative} onChange={(v) => patch({ narrative: v })} placeholder={s.auto ? "Eclipse writes the story from your picture. You can edit it before you generate." : "Describe the storyboard, one scene per line"} />
            {s.auto ? <Pressable disabled={storyBusy} onPress={() => void writeStory()} style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: t.line2 }}>{storyBusy ? <ActivityIndicator size="small" color={t.fg} /> : null}<Text style={{ color: t.fg, fontSize: 14 }}>{storyBusy ? "Writing" : s.narrative.trim() ? "Write it again" : "Write the story"}</Text></Pressable> : null}
            <Text style={{ color: t.muted, fontSize: 13 }}>{n} scenes needed{parseScenes(s.narrative).length ? `, you have ${parseScenes(s.narrative).length}` : ""}.</Text>
          </>) : null}
          {s.mode === "people" ? (<>
            <Label>Change</Label>
            <Seg items={PEOPLE.map((p) => ({ id: p.id, label: p.label }))} isOn={(id) => s.people === id} onPick={(id) => patch({ people: id as PeopleId })} />
            <Text style={{ color: t.muted, fontSize: 13 }}>{PEOPLE.find((p) => p.id === s.people)?.hint}{s.people === "age" ? " Adult ages only." : ""}</Text>
            {s.people === "demographics" ? (<>
              <Label>{`Ethnicity ${s.ethnicities.length}/${n}`}</Label>
              <Checks items={ETHNICITIES.map((e) => ({ id: e, label: e }))} picked={s.ethnicities} max={n} onToggle={(id) => patch({ ethnicities: toggle(s.ethnicities, id) })} />
              <Label>Gender</Label>
              <Seg items={GENDERS} isOn={(id) => s.gender === id} onPick={(id) => patch({ gender: id as GenderId })} />
            </>) : null}
            <Pressable onPress={() => setConsent((v) => !v)} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><View style={{ width: 18, height: 18, borderRadius: 5, borderWidth: 1, borderColor: consent ? t.accent : t.line2, backgroundColor: consent ? t.accent : "transparent" }} /><Text style={{ color: t.fg, fontSize: 14, flex: 1 }}>This is my own picture, or the person in it agreed to this.</Text></Pressable>
          </>) : null}
          {s.mode === "custom" ? (<><Label>Custom</Label><NoteField value={s.custom} onChange={(v) => patch({ custom: v })} placeholder="e.g. hair colour, lighting, tell a story, show different seasons…" /></>) : null}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <SelectChip label="Aspect ratio" icon={<RectangleHorizontal size={14} color={t.fg} />} value={s.ratio} options={ratios.map((r) => ({ id: r, label: r === "auto" ? "Auto" : r }))} onChange={(v) => patch({ ratio: v })} />
            <SelectChip label="Grid" icon={<Grid3x3 size={14} color={t.fg} />} value={s.grid} options={GRIDS.map((g) => ({ id: g, label: g }))} onChange={(v) => setGrid(v as GridId)} />
            <SelectChip label="Quality" icon={<Maximize2 size={14} color={t.fg} />} value={tier} options={tierOpts} onChange={(v) => patch({ tier: v })} />
          </View>
          <ErrText>{error || issue}</ErrText>
          {models.length && !model ? <ErrText>Variations needs a model that edits pictures, and none is connected yet.</ErrText> : null}
          <GenBtn price={unit != null ? unit * n : null} free={unit != null && freeLeft >= n} busy={busy} disabled={!!issue || !model} onPress={() => void run()} />
        </>) : (<>
          <Pressable onPress={() => { setCells(null); setSheet({ busy: false, error: "" }); }} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><ArrowLeft size={16} color={t.fg} /><Text style={{ color: t.fg, fontSize: 15 }}>Back to the settings</Text></Pressable>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {cells.map((c, i) => (
              <Pressable key={i} disabled={c.status !== "completed"} onPress={() => c.id && c.url && setView({ id: c.id, url: c.url })} style={{ width: `${100 / cols - 2}%`, aspectRatio: 1, borderRadius: 10, overflow: "hidden", backgroundColor: t.input, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: t.line }}>
                {c.status === "completed" && c.url ? <Image source={{ uri: c.url }} style={{ width: "100%", height: "100%" }} contentFit="cover" /> : c.status === "pending" ? <ActivityIndicator color={t.accent} /> : <Text style={{ color: t.danger, fontSize: 12, padding: 6, textAlign: "center" }}>{c.error ?? "Failed"}</Text>}
              </Pressable>
            ))}
          </View>
          {!settled ? <Text style={{ color: t.muted, fontSize: 13 }}>Making {cells.filter((c) => c.status === "pending").length} of {cells.length}… You can close this; they keep rendering and land in your Gallery.</Text> : null}
          {settled && cells.some((c) => c.status === "failed") ? <ErrText>{`${cells.filter((c) => c.status === "failed").length} of ${cells.length} could not be made. Nothing was charged for those.`}</ErrText> : null}
          {settled && done.length >= 2 ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {act("Open the sheet", sheet.busy ? <ActivityIndicator size="small" color={t.fg} /> : <Layers size={14} color={t.fg} />, () => sheet.id && sheet.url && setView({ id: sheet.id, url: sheet.url, sheet: true }), !sheet.url)}
              {act("Sheet", <Download size={14} color={t.fg} />, () => sheet.id && void save(api, { url: `/api/generations/${sheet.id}/file?download=1`, name: `eclipse-sheet-${sheet.id}.png` }), !sheet.id)}
              {act("Send to canvas", <Shapes size={14} color={t.fg} />, () => void toCanvas(done.map((c) => c.id as string)))}
            </View>
          ) : null}
          {sheet.error ? <ErrText>{sheet.error}</ErrText> : null}
          {note ? <Text style={{ color: t.muted, fontSize: 13 }}>{note}</Text> : null}
        </>)}
      </ToolSheet>
      <Modal visible={!!view} transparent animationType="fade" onRequestClose={() => setView(null)}>
        <ScaleView>
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.92)", justifyContent: "center", padding: 16, gap: 14 }}>
            {view ? (
              <View style={{ flexDirection: compare && !view.sheet ? "row" : "column", gap: 8, height: "62%" }}>
                {compare && !view.sheet && source.imageUrl ? <Image source={{ uri: source.imageUrl }} style={{ flex: 1 }} contentFit="contain" /> : null}
                <Image source={{ uri: view.url }} style={{ flex: 1 }} contentFit="contain" />
              </View>
            ) : null}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
              {view && !view.sheet ? act("Compare", <Columns2 size={14} color={t.fg} />, () => setCompare((v) => !v)) : null}
              {view ? act("Download", <Download size={14} color={t.fg} />, () => void save(api, { url: `/api/generations/${view.id}/file?download=1`, name: `eclipse-${view.id}.png` })) : null}
              {view && !view.sheet ? act("Use as new reference", <Maximize2 size={14} color={t.fg} />, () => { onUseAsReference({ id: view.id, imageUrl: view.url }); setView(null); onClose(); }) : null}
              {view && !view.sheet ? act("Upscale", <ZoomIn size={14} color={t.fg} />, () => { onUpscale(view.id); setView(null); onClose(); }) : null}
              {view && !view.sheet ? act("Canvas", <Shapes size={14} color={t.fg} />, () => void toCanvas([view.id])) : null}
              {act("Close", <X size={14} color={t.fg} />, () => setView(null))}
            </View>
          </View>
        </ScaleView>
      </Modal>
    </>
  );
}
