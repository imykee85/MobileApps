// A finished picture or video: the media, then the web's actions (Copy prompt, Download, Share, Stop sharing, Generate in 1080p/4K for a draft, Tools, Certificate, Delete), its facts and the prompt. Used by the studios, Gallery and Library.
import { save } from "@/lib/save";
import * as Clipboard from "expo-clipboard";
import { useEvent } from "expo";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import { Award, Check, Clapperboard, Copy, Download, FileCode2, Film, Flag, Grid3x3, Info, Layers, Link2Off, Pencil, RotateCcw, Scissors, Share2, Shuffle, Trash2, Volume2, Wrench } from "lucide-react-native";
import { useEffect, useState, type ReactNode } from "react";
import { Linking, Pressable, Share, View } from "react-native";
import { Text } from "@/components/AppText";
import { Alert } from "@/components/AppAlert";
import { Chip, Muted, Sheet } from "@/components/kit";
import { AddSoundSheet, EditVideoSheet } from "@/components/VideoToolSheets";
import { errText, useApi } from "@/lib/api";
import { REPORT_REASONS, REPORT_THANKS } from "@/lib/report";
import { creditsText, fmtCredits } from "@/lib/credit-units";
import type { Render } from "@/lib/types";
import { useTheme } from "@/theme";
import { handOver } from "@/lib/handoff";
import { API_URL } from "@/lib/config";

function Video({ uri, ratio }: { uri: string; ratio: number }) {
  const player = useVideoPlayer(uri, (p) => { p.loop = true; p.play(); });
  useEvent(player, "playingChange", { isPlaying: player.playing });
  return <VideoView player={player} style={{ width: "100%", aspectRatio: ratio, borderRadius: 14, backgroundColor: "#000" }} nativeControls contentFit="contain" />;
}

export const ratioOf = (r: Pick<Render, "width" | "height" | "aspectRatio">) => {
  if (r.width && r.height) return r.width / r.height;
  const m = r.aspectRatio?.match(/^(\d+):(\d+)$/);
  return m ? Number(m[1]) / Number(m[2]) : 1;
};

function bytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}
const FORMATS: Record<string, string> = { "image/png": "PNG", "image/jpeg": "JPEG", "image/webp": "WebP", "video/mp4": "MP4", "video/quicktime": "MOV", "video/webm": "WebM" };

// `collapsible` (Image Studio and Video Studio, like the web) keeps the facts hidden until the "i" button is pressed, and drops the Tools button.
export function RenderDetails({ item, onClose, onChanged, collapsible = false }: { item: Render | null; onClose: () => void; onChanged?: () => void; collapsible?: boolean }) {
  const t = useTheme();
  const api = useApi();
  const router = useRouter();
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState(false);
  const [linked, setLinked] = useState(false);
  const [cert, setCert] = useState<{ busy: boolean; code: string | null }>({ busy: false, code: null });
  const [finalBusy, setFinalBusy] = useState(false);
  const [savingLayers, setSavingLayers] = useState(false);
  const [info, setInfo] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [sound, setSound] = useState(false);
  const [seedCopied, setSeedCopied] = useState(false);
  async function copySeed() { if (item?.seed == null) return; await Clipboard.setStringAsync(String(item.seed)); setSeedCopied(true); setTimeout(() => setSeedCopied(false), 1800); }
  useEffect(() => { setReporting(false); setInfo(false); setNote(""); setLinked(false); setCert({ busy: false, code: null }); }, [item?.id]);

  async function copyPrompt() {
    if (!item) return;
    await Clipboard.setStringAsync(item.prompt); setCopied(true); setTimeout(() => setCopied(false), 1800);
  }
  async function share() {
    if (!item) return;
    setNote("");
    try { const r = await api.post<{ url: string; days?: number }>(`/api/generations/${item.id}/share`); setLinked(true); await Share.share({ message: r.url, url: r.url }); if (r.days) setNote(`Anyone with the link can view this ${item.kind === "video" ? "video" : "image"} for ${r.days} days.`); } catch (e) { setNote(errText(e)); }
  }
  async function stopSharing() {
    if (!item) return;
    setNote("");
    try { await api.del(`/api/generations/${item.id}/share`); setLinked(false); setNote("Sharing stopped. Links you made before no longer open."); } catch { setNote("Could not stop sharing. Please try again."); }
  }
  async function report(reason: string) {
    if (!item) return;
    setReporting(false);
    try { await api.post("/api/public/report", { kind: "render", targetId: item.id, reason }); setNote(REPORT_THANKS); Alert.alert("Report sent", REPORT_THANKS); } catch (e) { setNote(errText(e, "Could not send the report.")); }
  }
  async function certify() {
    if (!item) return;
    if (cert.code) { Linking.openURL(`${API_URL}/c/${cert.code}`); return; }
    setNote(""); setCert({ busy: true, code: null });
    try { const r = await api.post<{ certificate?: { code?: string } }>("/api/certificates", { source: "render", id: item.id }); const code = r.certificate?.code ?? null; setCert({ busy: false, code }); setNote("Certificate issued. Find it under Certificates in your avatar menu."); }
    catch (e) { setCert({ busy: false, code: null }); setNote(errText(e, "Could not issue the certificate.")); }
  }
  const [confirmFinal, setConfirmFinal] = useState<"" | "1080p" | "4k">("");
  async function makeFinal(resolution: "1080p" | "4k") {
    if (!item) return;
    const label = resolution === "4k" ? "4K" : "1080p";
    setNote(""); setFinalBusy(true);
    try {
      await api.post("/api/video/draft", { draftId: item.id, confirm: confirmFinal === resolution ? true : undefined, resolution });
      setConfirmFinal(""); setNote(`Started. The ${label} video appears in your Gallery and Library when it is ready.`); onChanged?.();
    } catch (e) {
      const d = e as { status?: number; data?: { needsConfirm?: boolean; cost?: number } };
      if (d.status === 409 && d.data?.needsConfirm && confirmFinal !== resolution) { setConfirmFinal(resolution); setNote(`The final ${label} video costs ${creditsText(d.data.cost ?? 0)}. Press the button again to start it.`); }
      else setNote(errText(e, "The final video could not be started. Please try again."));
    } finally { setFinalBusy(false); }
  }
  async function again(sameSeed: boolean) {
    if (!item) return;
    setNote("");
    try {
      const video = item.kind === "video";
      const body = video
        ? { prompt: item.prompt, model: item.model, duration: item.durationSec ?? undefined, aspectRatio: item.aspectRatio ?? undefined, resolution: item.resolution ?? undefined, audio: item.hasAudio ?? undefined, projectId: item.projectId ?? undefined, start: item.references?.[0], end: item.references?.[1], ...(sameSeed ? { seed: item.seed, lockSeed: true } : {}) }
        : { againOf: item.id, model: item.model, aspectRatio: item.aspectRatio ?? undefined, resolution: item.resolution ?? undefined, projectId: item.projectId ?? undefined, references: item.references ?? [], ...(sameSeed ? { seed: item.seed, lockSeed: true } : {}) };
      try { await api.post(video ? "/api/video" : "/api/generate", body); }
      catch (e) {
        const d = e as { status?: number; data?: { needsConfirm?: boolean; cost?: number } };
        if (!(video && d.status === 409 && d.data?.needsConfirm)) throw e;
        const ok = await new Promise<boolean>((res) => Alert.alert(`This video costs ${fmtCredits(d.data?.cost ?? 0)} credits. Continue?`, undefined, [{ text: "Cancel", style: "cancel", onPress: () => res(false) }, { text: "Continue", onPress: () => res(true) }]));
        if (!ok) return;
        await api.post("/api/video", { ...body, confirm: true });
      }
      setNote(sameSeed ? `Started with the same seed. It will appear in your Gallery${video ? " in a few minutes" : ""}.` : `Started a new variation. It will appear in your Gallery${video ? " in a few minutes" : ""}.`);
      onChanged?.();
    } catch (e) { setNote(errText(e, "Could not start this render.")); }
  }
  async function del() {
    if (!item) return;
    try { await api.patch(`/api/generations/${item.id}`, { action: "trash" }); onClose(); onChanged?.(); } catch (e) { setNote(errText(e)); }
  }
  const facts: [string, string | null][] = item ? [
    ["File name", item.fileName],
    ["Size", item.sizeBytes != null ? bytes(item.sizeBytes) : null],
    ["Dimensions", item.width && item.height ? `${item.width} × ${item.height} px` : null],
    ["Length", item.kind === "video" && item.durationSec ? `${Math.round(item.durationSec)} s` : null],
    ["Sound", item.kind === "video" && item.hasAudio != null ? (item.hasAudio ? "On" : "Off") : null],
    ["Format", item.contentType ? (FORMATS[item.contentType] ?? item.contentType) : null],
    ["Aspect ratio", item.aspectRatio],
    ["Resolution", item.resolution],
    ["Model", item.modelLabel],
    ["Created", new Date(item.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "medium" })],
  ] : [];
  async function saveLayers(ids: string[]) {
    setSavingLayers(true);
    let done = 0;
    for (const [i, id] of ids.entries()) if (await save(api, { url: `/api/generations/${id}/file?download=1`, name: `layer-${i}${i === 0 ? "-background" : ""}.png` }, true)) done++; else break; // save() says itself why one could not be saved
    setSavingLayers(false);
    if (done === ids.length) Alert.alert("Saved to Photos");
  }
  const chips: ReactNode[] = [];
  if (item) {
    const flex = { flex: 1, justifyContent: "center" as const, paddingHorizontal: 8 };
    const add = (key: string, label: string, icon: ReactNode, onPress: () => void, disabled?: boolean) => chips.push(<Chip key={key} label={label} icon={icon} onPress={onPress} disabled={disabled} style={flex} />);
    if (collapsible) add("info", "Details", <Info size={15} color={t.fg} />, () => setInfo((v) => !v));
    add("copy", copied ? "Copied" : "Copy prompt", copied ? <Check size={15} color={t.fg} /> : <Copy size={15} color={t.fg} />, copyPrompt);
    if (item.imageUrl) add("dl", "Download", <Download size={15} color={t.fg} />, () => void save(api, { url: item.imageUrl!, name: item.fileName || `eclipse-${item.id}.${item.kind === "video" ? "mp4" : "png"}` }));
    if (item.svg) add("svg", "Save SVG", <FileCode2 size={15} color={t.fg} />, () => void save(api, { url: `/api/generations/${item.id}/svg`, name: (item.fileName || "layers.png").replace(/\.\w+$/, ".svg") }));
    if (item.layers?.length) add("layers", savingLayers ? "Saving…" : `Save ${item.layers.length} layers`, <Layers size={15} color={t.fg} />, () => void saveLayers(item.layers!), savingLayers);
    add("share", "Share", <Share2 size={15} color={t.fg} />, share);
    if (linked) add("stop", "Stop sharing", <Link2Off size={15} color={t.fg} />, stopSharing);
    if (!collapsible && item.status === "completed") add("tools", "Tools", <Wrench size={15} color={t.fg} />, () => { onClose(); router.push({ pathname: item.kind === "video" ? "/video" : "/image", params: { tool: item.id } }); });
    if (item.kind !== "video" && item.status === "completed") add("mkv", "Make a video", <Clapperboard size={15} color={t.fg} />, () => { handOver("video", { start: { type: "render", id: item.id, label: item.fileName || "Picture", url: item.imageUrl ?? undefined } }); onClose(); router.push("/video"); });
    if (item.kind === "video" && item.status === "completed") add("sound", "Add sound", <Volume2 size={15} color={t.fg} />, () => setSound(true));
    if (item.kind === "video" && item.status === "completed") add("editv", "Edit video", <Scissors size={15} color={t.fg} />, () => setEditing(true));
    if (item.kind !== "video" && !collapsible && item.status === "completed") add("editi", "Edit image", <Pencil size={15} color={t.fg} />, () => { onClose(); router.push({ pathname: "/image", params: { tool: item.id, panel: "edit" } }); });
    if (item.kind !== "video" && !collapsible && item.status === "completed") add("vars", "Variations", <Grid3x3 size={15} color={t.fg} />, () => { onClose(); router.push({ pathname: "/image", params: { tool: item.id, panel: "var" } }); });
    add("cert", cert.busy ? "Issuing…" : cert.code ? "Certificate ✓" : "Certificate", <Award size={15} color={t.fg} />, certify, cert.busy);
    if (item.kind === "video" && item.draft && !item.draftOver && !item.finalMade) add("f1080", finalBusy ? "Starting…" : `1080p${item.finalCredits != null ? ` · ${fmtCredits(item.finalCredits)}` : ""}`, <Film size={15} color={t.fg} />, () => void makeFinal("1080p"), finalBusy);
    if (item.kind === "video" && item.draft && !item.draftOver && !item.finalMade && item.final4k) add("f4k", finalBusy ? "Starting…" : `4K${item.final4kCredits != null ? ` · ${fmtCredits(item.final4kCredits)}` : ""}`, <Film size={15} color={t.fg} />, () => void makeFinal("4k"), finalBusy);
    add("report", "Report", <Flag size={15} color={t.fg} />, () => { setNote(""); setReporting((v) => !v); });
    add("del", "Delete", <Trash2 size={15} color={t.danger} />, del);
  }
  // equal rows: as few rows as fit four to a line, the chips shared out evenly and stretched to the full width
  const perRow = chips.length ? Math.ceil(chips.length / Math.ceil(chips.length / 4)) : 1;
  const rows: ReactNode[][] = [];
  for (let i = 0; i < chips.length; i += perRow) rows.push(chips.slice(i, i + perRow));
  return (
    <>
    <Sheet open={!!item && !editing && !sound} onClose={onClose} tall>
      {item ? (
        <View style={{ gap: 14 }}>
          <View style={{ gap: 8 }}>{rows.map((r, i) => <View key={i} style={{ flexDirection: "row", gap: 8 }}>{r}</View>)}</View>
          {reporting ? <View style={{ gap: 8 }}><Text style={{ color: t.muted }}>What is wrong?</Text>{REPORT_REASONS.map((x) => <Chip key={x} label={x} onPress={() => void report(x)} />)}</View> : null}
          {item.status === "failed" ? <Muted>{item.error ?? "This one did not finish."}</Muted> :
            item.imageUrl ? (item.kind === "video" ? <Video uri={item.imageUrl} ratio={ratioOf(item)} /> : <Image source={{ uri: item.imageUrl }} style={{ width: "100%", aspectRatio: ratioOf(item), borderRadius: 14 }} contentFit="contain" />) : <Muted>Still being made...</Muted>}
          {note ? <Text style={{ color: t.muted }}>{note}</Text> : null}
          {!collapsible || info ? <View style={{ gap: 8 }}>
            {facts.filter((r): r is [string, string] => !!r[1]).map(([k, v]) => <View key={k} style={{ flexDirection: "row", justifyContent: "space-between", gap: 16 }}><Text style={{ color: t.muted }}>{k}</Text><Text style={{ color: t.fg, flexShrink: 1, textAlign: "right" }}>{v}</Text></View>)}
          </View> : null}
          {item.seed != null && (!collapsible || info) ? (
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ color: t.muted }}>Seed</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Text style={{ color: t.fg }} selectable>{item.seed}</Text><Pressable accessibilityLabel="Copy seed" onPress={copySeed} hitSlop={10} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>{seedCopied ? <Check size={16} color={t.fg} /> : <Copy size={16} color={t.fg} />}</Pressable></View>
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Chip label="Re-run with this seed" icon={<RotateCcw size={14} color={t.fg} />} onPress={() => void again(true)} style={{ flex: 1, justifyContent: "center", paddingHorizontal: 8 }} />
                <Chip label="New variation" icon={<Shuffle size={14} color={t.fg} />} onPress={() => void again(false)} style={{ flex: 1, justifyContent: "center", paddingHorizontal: 8 }} />
              </View>
              <Text style={{ color: t.muted2, fontSize: 13 }}>Similar results with the same seed, not identical.</Text>
            </View>
          ) : null}
          <Text style={{ color: t.muted2, fontSize: 12, fontWeight: "700", letterSpacing: 1.1 }}>PROMPT</Text>
          <Text style={{ color: t.fg2, fontSize: 15, lineHeight: 22 }} selectable>{item.prompt}</Text>
        </View>
      ) : null}
    </Sheet>
    <AddSoundSheet video={sound ? item : null} onClose={() => setSound(false)} />
    <EditVideoSheet video={editing ? item : null} onClose={() => setEditing(false)} onStarted={onChanged} />
    </>
  );
}
