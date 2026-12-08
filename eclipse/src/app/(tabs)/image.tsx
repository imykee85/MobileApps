import { useRouter } from "expo-router";
import { ArrowUp, Image as ImageIcon, Layers, Minus, Plus, X } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Image } from "expo-image";
import { Page } from "@/components/Shell";
import { RenderDetails, ratioOf } from "@/components/RenderDetails";
import { Chip, Muted, Row, Sheet, Tile } from "@/components/kit";
import { errText, useApi } from "@/lib/api";
import { useRenders } from "@/lib/hooks";
import { RATIOS, TIERS, creditsText, pickModel, price, tierResolution } from "@/lib/image-start";
import { usePickPicture } from "@/lib/pick-upload";
import { useSession } from "@/lib/session";
import type { ImageModel, Render } from "@/lib/types";
import { useTheme } from "@/theme";

type Ref = { id: string; imageUrl: string; name: string };

export default function ImageStudio() {
  const t = useTheme();
  const api = useApi();
  const router = useRouter();
  const { current } = useSession();
  const pick = usePickPicture();
  const { items, reload } = useRenders({ projectId: current?.id, kind: "image", limit: 24, enabled: !!current });
  const [models, setModels] = useState<ImageModel[]>([]);
  const [model, setModel] = useState<ImageModel | null>(null); // null = Auto
  const [ratio, setRatio] = useState("1:1");
  const [tier, setTier] = useState("1k");
  const [qty, setQty] = useState(1);
  const [prompt, setPrompt] = useState("");
  const [refs, setRefs] = useState<Ref[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState<"" | "model" | "ratio" | "refs">("");
  const [selected, setSelected] = useState<string | null>(null);
  const [open, setOpen] = useState<Render | null>(null);
  const [uploads, setUploads] = useState<Ref[]>([]);

  useEffect(() => { api.get<{ models: ImageModel[] }>("/api/models").then((r) => setModels(r.models ?? [])).catch(() => {}); }, [api]);
  const loadUploads = useCallback(() => api.get<{ items: (Ref & { kind: string })[] }>("/api/uploads").then((r) => setUploads(r.items ?? [])).catch(() => {}), [api]);

  const shown = items.find((r) => r.id === selected) ?? items[0] ?? null;
  const ratios = useMemo(() => (model ? RATIOS.filter((r) => r === "auto" || model.ratios.includes(r)) : RATIOS), [model]);
  useEffect(() => { if (!ratios.includes(ratio)) setRatio(ratios[0] ?? "1:1"); }, [ratios, ratio]);
  const eachCost = price(model ?? pickModel(models, null, ratio, tier, refs.length), tier);
  const needsPicture = !!model?.requiresReference && refs.length === 0;

  async function generate() {
    if (!prompt.trim() || busy) return;
    setBusy(true); setError("");
    try {
      const batchId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const results = await Promise.all(Array.from({ length: qty }, async () => {
        const m = pickModel(models, model, ratio, tier, refs.length);
        if (!m) throw new Error("No image model is available right now.");
        return api.post<{ id: string }>("/api/generate", { prompt: prompt.trim(), aspectRatio: ratio, model: m.id, batchId, resolution: m.resolutions.length ? tierResolution(m.resolutions, tier) : undefined, projectId: current?.id, references: refs.map((r) => ({ type: "upload", id: r.id })) }).then((x) => ({ ok: true as const, x }), (e: unknown) => ({ ok: false as const, e }));
      }));
      const bad = results.find((r) => !r.ok);
      if (bad && !bad.ok) setError(errText(bad.e));
      const first = results.find((r) => r.ok);
      if (first && first.ok) { setSelected(first.x.id); setPrompt(""); }
      reload();
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }
  async function addFromPhone() {
    try { const u = await pick(current?.id); if (u) { setRefs((r) => [...r, { id: u.id, imageUrl: u.imageUrl, name: u.name }].slice(0, Math.max(1, model?.maxReferences ?? 8))); setSheet(""); loadUploads(); } } catch (e) { setError(errText(e)); }
  }

  const preview = (
    <View style={{ alignItems: "center", gap: 12 }}>
      <Muted>{shown ? "" : "Describe the shot you imagine."}</Muted>
      <Pressable disabled={!shown?.imageUrl} onPress={() => shown && setOpen(shown)} style={{ width: shown ? Math.min(300, 300 * Math.min(1, ratioOf(shown))) : 215, aspectRatio: shown ? ratioOf(shown) : 1, borderRadius: 18, overflow: "hidden", backgroundColor: t.card, borderWidth: 1, borderColor: t.line, alignItems: "center", justifyContent: "center" }}>
        {shown?.status === "completed" && shown.imageUrl ? <Image source={{ uri: shown.imageUrl }} style={{ width: "100%", height: "100%" }} contentFit="cover" /> :
          shown?.status === "pending" ? <View style={{ alignItems: "center", gap: 10 }}><ActivityIndicator color={t.accent} /><Muted>Creating your image...</Muted></View> :
          shown?.status === "failed" ? <Text style={{ color: t.danger, padding: 16, textAlign: "center" }}>{shown.error ?? "This one did not finish."}</Text> :
          <View style={{ alignItems: "center", gap: 8 }}><ImageIcon size={30} color={t.muted} /><Muted>Your preview appears here</Muted></View>}
      </Pressable>
      {items.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {items.slice(0, 12).map((r) => <Tile key={r.id} size={56} uri={r.status === "completed" ? r.imageUrl : null} onPress={() => setSelected(r.id)}>{r.status === "pending" ? <ActivityIndicator color={t.accent} /> : null}</Tile>)}
          <Pressable onPress={() => router.navigate("/gallery")} style={{ width: 56, height: 56, borderRadius: 12, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><Layers size={20} color={t.fg} /></Pressable>
        </ScrollView>
      ) : null}
    </View>
  );

  const footer = (
    <View style={{ padding: 12, gap: 8, borderTopWidth: 1, borderTopColor: t.line, backgroundColor: t.bg }}>
      {error ? <Text style={{ color: t.danger, fontSize: 14 }}>{error}</Text> : needsPicture ? <Text style={{ color: t.muted, fontSize: 14 }}>{model?.label} edits a picture. Add one with +.</Text> : null}
      <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 22, backgroundColor: t.input, padding: 10, gap: 8 }}>
        {refs.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {refs.map((r, i) => (
              <View key={r.id}><Tile size={52} uri={r.imageUrl} /><Pressable onPress={() => setRefs((x) => x.filter((y) => y.id !== r.id))} style={{ position: "absolute", top: -4, right: -4, backgroundColor: t.card, borderRadius: 10, borderWidth: 1, borderColor: t.line2 }}><X size={14} color={t.fg} /></Pressable><Text style={{ position: "absolute", bottom: 2, left: 4, color: "#fff", fontSize: 11, fontWeight: "700" }}>{i + 1}</Text></View>
            ))}
          </ScrollView>
        ) : null}
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
          <Pressable onPress={() => { loadUploads(); setSheet("refs"); }} style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><Plus size={18} color={t.fg} /></Pressable>
          <TextInput value={prompt} onChangeText={setPrompt} multiline placeholder="Describe the shot you imagine..." placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 16, maxHeight: 96, minHeight: 34, paddingTop: 6 }} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, alignItems: "center" }}>
          <Chip label={ratio === "auto" ? "Auto" : ratio} onPress={() => setSheet("ratio")} />
          <View style={{ flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: t.line2, borderRadius: 18, minHeight: 36 }}>
            <Pressable hitSlop={6} onPress={() => setQty((q) => Math.max(1, q - 1))} style={{ paddingHorizontal: 10 }}><Minus size={16} color={t.fg} /></Pressable>
            <Text style={{ color: t.fg, fontSize: 15, minWidth: 14, textAlign: "center" }}>{qty}</Text>
            <Pressable hitSlop={6} onPress={() => setQty((q) => Math.min(4, q + 1))} style={{ paddingHorizontal: 10 }}><Plus size={16} color={t.fg} /></Pressable>
          </View>
          {TIERS.map((x) => {
            const ok = !model || !model.resolutions.length || !!tierResolution(model.resolutions, x.id);
            return <Chip key={x.id} label={x.label} active={tier === x.id} disabled={!ok} onPress={() => setTier(x.id)} />;
          })}
          <Chip label={model ? model.label : "Auto"} onPress={() => setSheet("model")} />
        </ScrollView>
        <Pressable onPress={generate} disabled={!prompt.trim() || busy || needsPicture} style={{ minHeight: 48, borderRadius: 24, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8, opacity: !prompt.trim() || busy || needsPicture ? 0.5 : 1 }}>
          {busy ? <ActivityIndicator color={t.onAccent} /> : <><Text style={{ color: t.onAccent, fontSize: 17, fontWeight: "600" }}>Generate</Text>{eachCost != null ? <Text style={{ color: t.onAccent, fontSize: 15, opacity: 0.9 }}>{creditsText(eachCost * qty)} credits</Text> : <ArrowUp size={18} color={t.onAccent} />}</>}
        </Pressable>
      </View>
    </View>
  );

  return (
    <Page title="Image Studio" footer={footer}>
      {!current ? <Muted>Create a project on the Dashboard first.</Muted> : preview}

      <Sheet open={sheet === "ratio"} onClose={() => setSheet("")} title="Aspect ratio">
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{ratios.map((r) => <Chip key={r} label={r === "auto" ? "Auto" : r} active={r === ratio} onPress={() => { setRatio(r); setSheet(""); }} />)}</View>
      </Sheet>
      <Sheet open={sheet === "model"} onClose={() => setSheet("")} title="Model" tall>
        <Row label="Auto" sub="Eclipse picks a fitting model for each image." selected={!model} onPress={() => { setModel(null); setSheet(""); }} />
        {models.map((m) => <Row key={m.id} label={m.label} sub={m.blurb} selected={model?.id === m.id} right={price(m, tier) != null ? <Text style={{ color: t.muted }}>{creditsText(price(m, tier)!)}</Text> : undefined} onPress={() => { setModel(m); setSheet(""); }} />)}
      </Sheet>
      <Sheet open={sheet === "refs"} onClose={() => setSheet("")} title="Add a picture" tall>
        <Row label="Upload from your phone" onPress={addFromPhone} />
        <Text style={{ color: t.muted2, fontSize: 12, fontWeight: "700", letterSpacing: 1.1, marginTop: 6 }}>YOUR ASSETS</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {uploads.filter((u) => u.imageUrl).slice(0, 60).map((u) => <Tile key={u.id} size={92} uri={u.imageUrl} onPress={() => { setRefs((r) => (r.some((x) => x.id === u.id) ? r : [...r, u].slice(0, Math.max(1, model?.maxReferences ?? 8)))); setSheet(""); }} />)}
        </View>
      </Sheet>
      <RenderDetails item={open} onClose={() => setOpen(null)} onChanged={reload} />
    </Page>
  );
}
