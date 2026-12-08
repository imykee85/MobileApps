import { ArrowRight, ArrowUp, ChevronDown, Clapperboard, Image as ImageIcon, Layers, Plus, Video, Volume2, VolumeX, X } from "lucide-react-native";
import type { ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { useRouter } from "expo-router";
import { MenuPick } from "@/components/MenuPick";
import { AtlasPanel } from "@/components/AtlasPanel";
import { useAtlasHost, type ControlPatch } from "@/lib/atlas/store";
import { toolLines } from "@/lib/atlas/tools";
import { Page } from "@/components/Shell";
import { RenderDetails, ratioOf } from "@/components/RenderDetails";
import { Chip, Muted, Row, Sheet, Tile } from "@/components/kit";
import { ApiError, errText, useApi } from "@/lib/api";
import { useRenders } from "@/lib/hooks";
import { usePickPicture } from "@/lib/pick-upload";
import { useSession } from "@/lib/session";
import type { Render } from "@/lib/types";
import { VIDEO_MODELS } from "@/lib/video-models";
import { useTheme } from "@/theme";

type Pic = { id: string; imageUrl: string; name: string };

export default function VideoStudio() {
  const t = useTheme();
  const api = useApi();
  const router = useRouter();
  const pick = usePickPicture();
  const { current } = useSession();
  const { items, reload } = useRenders({ projectId: current?.id, kind: "video", limit: 20, enabled: !!current });
  const [mid, setMid] = useState("kling_3_pro");
  const m = VIDEO_MODELS.find((x) => x.id === mid) ?? VIDEO_MODELS[0];
  const [ratio, setRatio] = useState("16:9");
  const [secs, setSecs] = useState(5);
  const [quality, setQuality] = useState<string>("");
  const [sound, setSound] = useState(true);
  const [prompt, setPrompt] = useState("");
  const [start, setStart] = useState<Pic | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState<"" | "model" | "ratio" | "secs" | "quality" | "pics">("");
  const [open, setOpen] = useState<Render | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [uploads, setUploads] = useState<Pic[]>([]);
  const [atlasOpen, setAtlasOpen] = useState(false);
  const [agentOn, setAgentOn] = useState(false);

  useEffect(() => {
    if (!m.ratios.includes(ratio)) setRatio(m.ratios[0]);
    if (secs < m.min || secs > m.max) setSecs(Math.min(m.max, Math.max(m.min, 5)));
    setQuality(m.qualities.length ? (m.qualities.includes(quality) ? quality : m.qualities[Math.min(1, m.qualities.length - 1)]) : "");
  }, [m]); // eslint-disable-line react-hooks/exhaustive-deps
  const durations = useMemo(() => Array.from({ length: m.max - m.min + 1 }, (_, i) => m.min + i), [m]);
  const shown = items.find((r) => r.id === selected) ?? null;

  // Pending videos are finished by asking their status route (the list does not finish videos).
  const pendingIds = items.filter((r) => r.status === "pending").map((r) => r.id).join(",");
  useEffect(() => {
    if (!pendingIds) return;
    const run = () => pendingIds.split(",").forEach((id) => api.get(`/api/generations/${id}/status`).then(() => reload()).catch(() => {}));
    run(); const iv = setInterval(run, 6000); return () => clearInterval(iv);
  }, [pendingIds, api, reload]);

  async function generate(confirm = false) {
    if (!prompt.trim() && !start) return;
    setBusy(true); setError("");
    try {
      const r = await api.post<{ id: string }>("/api/video", { prompt: prompt.trim(), model: m.id, duration: secs, resolution: quality || undefined, aspectRatio: ratio, audio: m.sound ? sound : undefined, start: start ? { type: "upload", id: start.id } : undefined, projectId: current?.id, confirm: confirm || undefined });
      setSelected(r.id); setPrompt(""); reload();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && e.data?.needsConfirm) {
        const cost = typeof e.data.cost === "number" ? ` ${Math.round((e.data.cost as number) / 10 * 10) / 10} credits` : "";
        Alert.alert("Confirm", `This video costs${cost || " more than usual"}. Go ahead?`, [{ text: "Cancel", style: "cancel" }, { text: "Confirm", onPress: () => generate(true) }]);
      } else setError(errText(e));
    } finally { setBusy(false); }
  }
  async function addStart() {
    try { const u = await pick(current?.id); if (u) { setStart({ id: u.id, imageUrl: u.imageUrl, name: u.name }); setSheet(""); } } catch (e) { setError(errText(e)); }
  }
  const loadUploads = () => api.get<{ items: Pic[] }>("/api/uploads").then((r) => setUploads(r.items ?? [])).catch(() => {});

  const genRef = useRef<() => void>(() => {});
  genRef.current = () => { void generate(); };
  useAtlasHost({
    page: "video",
    context: () => ({
      prompt, ratio, qty: 1, model: m.label, ingredients: start ? 1 : 0,
      settings: [`Length: ${secs} s`, m.qualities.length ? `Quality: ${quality}` : "Quality: fixed for this model", m.sound ? `Sound: ${sound ? "on" : "off"}` : "Sound: not available for this model", `Agent: Atlas (${agentOn ? "on" : "off"})`],
      screen: [busy ? "A video is being made." : shown?.status === "completed" ? "The preview shows a finished clip." : "The preview is empty.", start ? "A start frame is attached." : "No start frame is attached."],
      tools: toolLines([{ id: "clear_attachments", label: "Clear attachments", does: "Takes the start frame out of the prompt box.", ready: !!start, reason: "nothing is attached" }, { id: "show_clip", label: "Show a clip", params: "id: one of the recent clip ids", does: "Puts an earlier clip from the row under the preview into the preview.", ready: items.length > 0, reason: "there are no clips yet" }]),
      pictures: start ? [{ type: "upload" as const, id: start.id, role: "start frame", url: start.imageUrl }] : [],
    }),
    setPrompt,
    generate: async (o) => { if (o.prompt) setPrompt(o.prompt); await new Promise((r) => setTimeout(r, 200)); genRef.current(); return ""; },
    runTool: (id, p) => {
      if (id === "clear_attachments") { setStart(null); return ""; }
      if (id === "show_clip") { const hit = items.find((g) => g.id === (typeof p.id === "string" ? p.id : "")); if (!hit) return "I couldn't find that clip."; setSelected(hit.id); return ""; }
      return "That tool isn't on this screen.";
    },
    useFrame: async (f, as) => {
      if (as === "ingredient") return "Video Studio on the phone takes a frame as the start frame. Use that button.";
      if (!m.startFrame) return `${m.label} has no start frame.`;
      try { const r = await api.get<{ items: Pic[] }>("/api/uploads"); const u = (r.items ?? []).find((x) => x.id === f.id); if (!u) return "I couldn't find that frame in Assets."; setStart({ id: u.id, imageUrl: u.imageUrl, name: u.name }); return ""; } catch (e) { return errText(e); }
    },
    dom: () => [
      { name: "Aspect ratio", kind: "select", value: ratio, options: m.ratios, run: (v) => setRatio(v ?? ratio) },
      { name: "Length", kind: "select", value: `${secs} s`, options: durations.map((d) => `${d} s`), run: (v) => setSecs(parseInt(v ?? "5", 10) || 5) },
      ...(m.qualities.length ? [{ name: "Quality", kind: "select" as const, value: quality, options: m.qualities, run: (v?: string) => setQuality(v ?? quality) }] : []),
      { name: "Model", kind: "select", value: m.label, options: VIDEO_MODELS.map((x) => x.label), run: (v) => { const hit = VIDEO_MODELS.find((x) => x.label === v); if (hit) setMid(hit.id); } },
      ...(m.sound ? [{ name: "Sound", kind: "press" as const, state: sound, run: () => setSound((x) => !x) }] : []),
      ...(m.startFrame ? [{ name: "Start frame", kind: "press" as const, run: () => { loadUploads(); setSheet("pics"); } }] : []),
      { name: "Describe the clip you imagine", kind: "field", value: prompt, run: (v) => setPrompt(v ?? "") },
    ],
    controls: {
      options: () => [
        `Models (id = name): ${VIDEO_MODELS.map((x) => `${x.id} = ${x.label}`).join("; ")}`,
        `Aspect ratios for the chosen model: ${m.ratios.join(", ")}. Now: ${ratio}`,
        `Length: ${m.min} to ${m.max} seconds. Now: ${secs}`,
        `Quality: ${m.qualities.length ? m.qualities.join(", ") : "fixed for this model"}. Now: ${quality || "fixed"}`,
        `Sound: ${m.sound ? "can be on or off" : "not available"}. Now: ${sound ? "on" : "off"}`,
      ],
      apply: (p: ControlPatch) => {
        const set: string[] = [], refused: string[] = [];
        let mm = m;
        if (p.model) { const hit = VIDEO_MODELS.find((x) => x.id === p.model!.trim().toLowerCase() || x.label.toLowerCase() === p.model!.trim().toLowerCase()); if (hit) { setMid(hit.id); mm = hit; set.push(`Model ${hit.label}`); } else refused.push(`The model "${p.model}" isn't in the list.`); }
        if (p.ratio) { if (mm.ratios.includes(p.ratio)) { setRatio(p.ratio); set.push(`Aspect ratio ${p.ratio}`); } else refused.push(`${p.ratio} isn't an aspect ratio this model makes.`); }
        if (p.duration != null) { const n = Math.round(p.duration); if (n >= mm.min && n <= mm.max) { setSecs(n); set.push(`Length ${n} s`); } else refused.push(`This model makes ${mm.min} to ${mm.max} seconds.`); }
        if (p.quality) { if (mm.qualities.includes(p.quality)) { setQuality(p.quality); set.push(`Quality ${p.quality}`); } else refused.push(`${p.quality} quality isn't available for this model.`); }
        if (p.sound != null) { if (mm.sound) { setSound(!!p.sound); set.push(`Sound ${p.sound ? "on" : "off"}`); } else refused.push("This model has no sound option."); }
        if (p.prompt) { setPrompt(p.prompt); set.push("Prompt"); }
        return { set, refused };
      },
    },
  });

  const chip = (label: string, opts: { icon?: ReactNode; chevron?: boolean; faded?: boolean; grow?: boolean; prefix?: string; onPress?: () => void } = {}) => (
    <Pressable key={label} onPress={opts.onPress} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 3, height: 36, paddingHorizontal: 6, borderRadius: 18, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, opacity: opts.faded ? 0.55 : 1, ...(opts.grow ? { flexGrow: 1, flexShrink: 0 } : null) }}>
      {opts.icon ? <View style={{ flexShrink: 0 }}>{opts.icon}</View> : null}
      <Text numberOfLines={1} style={{ color: t.fg, fontSize: 14, fontWeight: "500", flexShrink: 1 }}>{opts.prefix ? <Text style={{ color: t.muted }}>{opts.prefix}</Text> : null}{label}</Text>
      {opts.chevron ? <ChevronDown size={12} color={t.fg} /> : null}
    </Pressable>
  );
  const sw = <View style={{ width: 34, height: 20, borderRadius: 10, backgroundColor: t.line2, padding: 2 }}><View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: "#fff" }} /></View>;

  // The web's stage: a dashed card the size of the clip's shape, with the history row under it once there are clips.
  const PW: [number, number][] = [[1, 215], [9 / 16, 134], [16 / 9, 304]];
  const wantR = shown ? ratioOf(shown) : (() => { const [a, b] = ratio.split(":").map(Number); return a && b ? a / b : 16 / 9; })();
  const stageW = PW.reduce((best, c) => (Math.abs(Math.log(c[0] / wantR)) < Math.abs(Math.log(best[0] / wantR)) ? c : best), PW[0])[1];
  const preview = (
    <View style={{ alignItems: "center", gap: 18, marginTop: -14 }}>
      <Text style={{ color: t.muted, fontSize: 15 }}>{shown ? "" : "Describe the clip you imagine."}</Text>
      <Pressable disabled={shown?.status !== "completed"} onPress={() => shown && setOpen(shown)} style={{ width: stageW, aspectRatio: shown ? ratioOf(shown) : 16 / 9, borderRadius: 20, overflow: "hidden", borderWidth: 1, borderStyle: shown ? "solid" : "dashed", borderColor: t.line2, backgroundColor: t.card, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOpacity: t.mode === "dark" ? 0.5 : 0.12, shadowRadius: 30, shadowOffset: { width: 0, height: 18 } }}>
        {shown?.status === "pending" ? <View style={{ alignItems: "center", gap: 10 }}><ActivityIndicator color={t.accent} /><Text style={{ color: t.muted, fontSize: 13 }}>Making your video...</Text></View> :
          shown?.status === "failed" ? <Text style={{ color: t.danger, padding: 16, textAlign: "center", fontSize: 13 }}>{shown.error ?? "This one did not finish."}</Text> :
          shown ? <View style={{ alignItems: "center", gap: 8 }}><Clapperboard size={30} color={t.fg} strokeWidth={1.4} /><Text style={{ color: t.fg, fontSize: 13 }}>Tap to watch</Text></View> :
          <View style={{ alignItems: "center", gap: 8, paddingHorizontal: 4 }}><Clapperboard size={30} color={t.muted} strokeWidth={1.4} /><Text style={{ color: t.muted, fontSize: 13, textAlign: "center" }}>Your video appears here</Text></View>}
      </Pressable>
      {items.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {items.slice(0, 10).map((r) => <Tile key={r.id} size={32} onPress={() => setSelected(r.id === selected ? null : r.id)}>{r.status === "pending" ? <ActivityIndicator color={t.accent} /> : <Clapperboard size={14} color={t.muted} />}</Tile>)}
          <Pressable onPress={() => router.navigate("/gallery")} style={{ width: 32, height: 32, borderRadius: 8, borderWidth: 1, borderStyle: "dashed", borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><ArrowRight size={16} color={t.fg} /></Pressable>
        </ScrollView>
      ) : null}
    </View>
  );

  const footer = (
    <View style={{ paddingHorizontal: 9, paddingTop: 8, paddingBottom: 21, backgroundColor: t.bg }}>
      {error ? <Text style={{ color: t.danger, fontSize: 14, marginBottom: 6 }}>{error}</Text> : null}
      <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 28, backgroundColor: t.input, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 10, gap: 10 }}>
        {start ? <View style={{ alignSelf: "flex-start" }}><Tile size={44} uri={start.imageUrl} /><Pressable onPress={() => setStart(null)} style={{ position: "absolute", top: -4, right: -4, backgroundColor: t.card, borderRadius: 10, borderWidth: 1, borderColor: t.line2, padding: 2 }}><X size={10} color={t.fg} /></Pressable></View> : null}
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 5 }}>
          <Pressable onPress={() => { loadUploads(); setSheet("pics"); }} style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, alignItems: "center", justifyContent: "center", marginTop: 2 }}><Plus size={16} color={t.fg} /></Pressable>
          <TextInput value={prompt} onChangeText={setPrompt} multiline placeholder="Describe the clip you imagine..." placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 16, lineHeight: 24, minHeight: 48, paddingTop: 4 }} />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {m.sound ? <Pressable onPress={() => setSound((x) => !x)} style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, alignItems: "center", justifyContent: "center" }}>{sound ? <Volume2 size={14} color={t.fg} /> : <VolumeX size={14} color={t.muted} />}</Pressable> : null}
          <MenuPick options={m.ratios.map((r) => ({ id: r, label: r }))} value={ratio} onChange={setRatio}>{chip(ratio, { chevron: true })}</MenuPick>
          <MenuPick options={durations.map((d) => ({ id: String(d), label: `${d} s` }))} value={String(secs)} onChange={(v) => setSecs(Number(v))}>{chip(`${secs} s`, { chevron: true })}</MenuPick>
          <MenuPick disabled={!m.qualities.length} options={m.qualities.map((q) => ({ id: q, label: q }))} value={quality} onChange={setQuality}>{chip(m.qualities.length ? quality : "Fixed", { chevron: true, faded: !m.qualities.length })}</MenuPick>
          <Pressable onPress={() => setSheet("model")} style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", height: 36, paddingHorizontal: 10, borderRadius: 18, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}>
            <Text numberOfLines={1} style={{ color: t.fg, fontSize: 14, fontWeight: "500", flexShrink: 1 }}><Text style={{ color: t.muted, fontWeight: "400" }}>Model: </Text>{m.label}</Text>
            <ChevronDown size={12} color={t.fg} />
          </Pressable>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          {chip("Start frame", { icon: <ImageIcon size={14} color={t.fg} />, grow: true, faded: !m.startFrame, onPress: m.startFrame ? () => { loadUploads(); setSheet("pics"); } : undefined })}
          {chip("End frame", { icon: <ImageIcon size={14} color={t.fg} />, grow: true, faded: true })}
          {chip("Ingredients", { icon: <Layers size={14} color={t.fg} />, grow: true, faded: true })}
          {chip("Motion", { icon: <Video size={14} color={t.fg} />, grow: true })}
          {chip("Atlas", { icon: <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.fg }} />, grow: true, onPress: () => { setAgentOn(true); setAtlasOpen(true); } })}
          <Pressable onPress={() => { const on = !agentOn; setAgentOn(on); if (on) setAtlasOpen(true); }} style={{ width: 34, height: 20, borderRadius: 10, backgroundColor: agentOn ? t.accent : t.line2, padding: 2, alignItems: agentOn ? "flex-end" : "flex-start" }}><View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: "#fff" }} /></Pressable>
        </View>
        <Pressable onPress={() => generate()} disabled={busy || (!prompt.trim() && !start)} style={{ height: 42, borderRadius: 21, backgroundColor: prompt.trim() || start ? t.accent : t.line2, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6 }}>
          {busy ? <ActivityIndicator color={t.onAccent} /> : <><Text style={{ color: prompt.trim() || start ? t.onAccent : t.muted, fontSize: 16, fontWeight: "600" }}>Generate</Text><ArrowUp size={16} color={prompt.trim() || start ? t.onAccent : t.muted} /></>}
        </Pressable>
      </View>
    </View>
  );

  return (
    <Page title="Video Studio" footer={footer}>
      <AtlasPanel open={atlasOpen} onClose={() => setAtlasOpen(false)} />
      {!current ? <Muted>Create a project on the Dashboard first.</Muted> : preview}
      <Sheet open={sheet === "ratio"} onClose={() => setSheet("")} title="Aspect ratio"><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{m.ratios.map((r) => <Chip key={r} label={r} active={r === ratio} onPress={() => { setRatio(r); setSheet(""); }} />)}</View></Sheet>
      <Sheet open={sheet === "secs"} onClose={() => setSheet("")} title="Length"><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{durations.map((d) => <Chip key={d} label={`${d} s`} active={d === secs} onPress={() => { setSecs(d); setSheet(""); }} />)}</View></Sheet>
      <Sheet open={sheet === "quality"} onClose={() => setSheet("")} title="Quality"><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{m.qualities.map((q) => <Chip key={q} label={q} active={q === quality} onPress={() => { setQuality(q); setSheet(""); }} />)}</View></Sheet>
      <Sheet open={sheet === "model"} onClose={() => setSheet("")} title="Model" tall>{VIDEO_MODELS.map((x) => <Row key={x.id} label={x.label} sub={x.blurb} selected={x.id === mid} onPress={() => { setMid(x.id); setSheet(""); }} />)}</Sheet>
      <Sheet open={sheet === "pics"} onClose={() => setSheet("")} title="Start frame" tall>
        <Row label="Upload from your phone" onPress={addStart} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{uploads.filter((u) => u.imageUrl).slice(0, 60).map((u) => <Tile key={u.id} size={92} uri={u.imageUrl} onPress={() => { setStart(u); setSheet(""); }} />)}</View>
      </Sheet>
      <RenderDetails item={open} onClose={() => setOpen(null)} onChanged={reload} />
    </Page>
  );
}
