import { CloseButton } from "@/components/CloseButton";
import { ReportLink } from "@/components/ReportLink";
import { Alert } from "@/components/AppAlert";
import { ArrowLeft, Download, MessageSquarePlus, Pause, Pencil, Play, Repeat, Send, Shuffle, Square, Star, Trash2, X } from "lucide-react-native";
import type { ToolDef } from "@/lib/atlas/tools";
import { makeAsset } from "@/lib/make-asset";
import type { ImageModel } from "@/lib/types";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { MotionPlayer, type PlayerApi, type PlayerSpec } from "@/components/MotionPlayer";
import { Sheet } from "@/components/kit";
import { Bar } from "@/components/tools/kit";
import { ApiError, errText, useApi } from "@/lib/api";
import { MOTION_ASPECTS, RUNNING, STEP_OF, type BrandKitItem, type MotionItem, type MotionSettings, type MotionStatus, type MotionVersionItem } from "@/lib/motion-spec";
import { setDock } from "@/lib/dock";
import { useTheme } from "@/theme";

// The motion editor, copied from the website's MotionEditor: the player, versions, progress and sound approval, an edit bar with suggestions, comments pinned to a moment, Remix and Download.
const DEFAULT_PALETTE = { bg: "#0b0b0d", fg: "#ffffff", accent: "#c00707", colors: ["#0b0b0d", "#ffffff", "#c00707"] };
const paletteOf = (kit: BrandKitItem | null) => { if (!kit || !kit.colors.length) return DEFAULT_PALETTE; const c = kit.colors; return { bg: c[0], fg: c[1] ?? "#ffffff", accent: c[2] ?? c[1] ?? "#c00707", colors: c }; };
const STEPS = ["Plan", "Write", "Review", "Finish"];
const STATUS_TEXT: Record<MotionStatus, string> = { planning: "Planning the motion", writing: "Writing the composition", reviewing: "Reviewing the motion", approval: "Waiting for your approval", finishing: "Adding the sound", ready: "Ready", failed: "Failed", stopped: "Stopped" };
const fmt = (x: number) => `${Math.floor(x / 60)}:${(x % 60).toFixed(1).padStart(4, "0")}`;

export function MotionEditor({ id, kits, onBack, onRecreate, projectId, uploadVideoFile, atlas, register }: { atlas?: React.ReactNode; register?: (h: { set: (t: string) => void; send: () => Promise<string>; tools: () => ToolDef[]; run: (id: string, p: Record<string, unknown>) => Promise<string> | string; make: (o: { kind: "image" | "video"; prompt: string; ratio?: string }) => Promise<string> } | null) => void; id: string; kits: BrandKitItem[]; onBack: () => void; onRecreate: (r: { prompt: string; settings: MotionSettings }) => void; projectId?: string | null; uploadVideoFile: (uri: string, title: string) => Promise<void> }) {
  const t = useTheme();
  const api = useApi();
  const player = useRef<PlayerApi>(null);
  const player2 = useRef<PlayerApi>(null);
  const [cmp, setCmp] = useState<string | null>(null); // a second version shown beside this one, on the same moment
  const [m, setM] = useState<MotionItem | null>(null);
  const [missing, setMissing] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(true);
  const [perr, setPerr] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"" | "remix" | "download" | "versions" | "pin" | "details">("");
  const [commenting, setCommenting] = useState(false);
  const [pin, setPin] = useState<{ t: number; x: number; y: number } | null>(null);
  const [pinText, setPinText] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [dl, setDl] = useState<{ short: 1080 | 2160; fps: 24 | 30 | 60; blur: boolean; keep: boolean }>({ short: 1080, fps: 30, blur: false, keep: true });
  const [prog, setProg] = useState<number | null>(null);
  const [dlErr, setDlErr] = useState(""); const [dlDone, setDlDone] = useState("");
  const [stageW, setStageW] = useState(0);

  const loaded = useRef(false);
  const load = useCallback(async () => { try { setM(await api.get<MotionItem>(`/api/design/motion/${id}`)); loaded.current = true; } catch (e) { if (e instanceof ApiError && e.status === 404) setMissing(true); else setError((c) => c || (loaded.current ? "" : errText(e))); } }, [api, id]);
  useEffect(() => { void load(); }, [load]);
  const running = (m?.versions ?? []).some((v) => RUNNING.has(v.status));
  useEffect(() => { if (!running) return; const x = setInterval(() => void load(), 3000); return () => clearInterval(x); }, [running, load]); // keeps looking when one look fails
  const vs = m?.versions ?? [];
  const v: MotionVersionItem | null = vs.find((x) => x.id === sel) ?? vs[vs.length - 1] ?? null;
  const kit = kits.find((k) => k.id === m?.settings.brandKitId) ?? null;
  const spec: PlayerSpec | null = useMemo(() => (v?.code ? { code: v.code, aspect: v.aspect, duration: v.duration, loop, palette: paletteOf(kit), images: (m?.settings.refs ?? []).map((r) => ({ type: r.type, id: r.id, label: r.label })), clips: (m?.settings.clips ?? []).map((c) => ({ id: c.id, label: c.label, duration: c.duration })) } : null), [v?.id, v?.code, v?.aspect, v?.duration, loop, kit, m?.settings.refs, m?.settings.clips]); // eslint-disable-line react-hooks/exhaustive-deps
  const other = cmp ? (m?.versions ?? []).find((x) => x.id === cmp && x.id !== v?.id && x.code) ?? null : null;
  const spec2: PlayerSpec | null = useMemo(() => (other?.code ? { code: other.code, aspect: other.aspect, duration: other.duration, loop, palette: paletteOf(kit), images: (m?.settings.refs ?? []).map((r) => ({ type: r.type, id: r.id, label: r.label })), clips: (m?.settings.clips ?? []).map((c) => ({ id: c.id, label: c.label, duration: c.duration })) } : null), [other?.id, other?.code, loop, kit, m?.settings.refs, m?.settings.clips]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { player.current?.setLoop(loop); player2.current?.setLoop(loop); }, [loop]);

  async function act(body: object, vid = v?.id) { if (!vid) return null; try { const r = await api.post(`/api/design/motion/${id}/versions/${vid}`, body); await load(); return r; } catch (e) { setError(errText(e)); await load(); return null; } }
  async function newVersion(body: object) {
    setBusy(true); setError("");
    try { const r = await api.post<{ versionId: string }>(`/api/design/motion/${id}/versions`, body); setText(""); setSel(r.versionId); await load(); }
    catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }
  async function addComment() {
    if (!pin || !pinText.trim()) return;
    const r = await act({ action: "comment", ...pin, text: pinText.trim() });
    if (r) { setPin(null); setPinText(""); setCommenting(false); setSheet(""); }
  }
  async function download() {
    if (!v) return;
    setDlErr(""); setDlDone(""); setProg(0);
    const name = `es_${(m?.title ?? "motion").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-").slice(0, 50) || "motion"}-v${v.n}.mp4`;
    player.current?.exportMp4({ short: dl.short, fps: dl.fps, blur: dl.blur, name, keep: dl.keep ? (uri) => uploadVideoFile(uri, `${m?.title ?? "Motion"} v${v.n}`) : undefined });
  }
  const sendRef = useRef<() => Promise<string>>(async () => "");
  const makeRef = useRef<(o: { kind: "image" | "video"; prompt: string; ratio?: string }) => Promise<string>>(async () => "The motion is still loading.");
  const hostRef = useRef<{ tools: () => ToolDef[]; run: (id: string, p: Record<string, unknown>) => Promise<string> | string }>({ tools: () => [], run: () => "Open the motion first." });
  const dockRef = useRef<React.ReactNode>(null);
  const nUnused = v?.comments.filter((c) => !c.used).length ?? 0;
  useEffect(() => { setDock(dockRef.current); }, [text, busy, v?.id, v?.code, nUnused, t.bg, t.accent]);  
  useEffect(() => () => setDock(null), []);
  useEffect(() => { register?.({ set: setText, send: () => sendRef.current(), tools: () => hostRef.current.tools(), run: (i, q) => hostRef.current.run(i, q), make: (o) => makeRef.current(o) }); return () => register?.(null); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (missing) return <View style={{ gap: 12 }}><Pressable onPress={onBack} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><ArrowLeft size={16} color={t.fg} /><Text style={{ color: t.fg, fontSize: 16 }}>Motion</Text></Pressable><Text style={{ color: t.muted, fontSize: 15 }}>This motion was deleted.</Text></View>;
  if ((!m || !v) && error) return <View style={{ gap: 12, marginTop: 24 }}><Text style={{ color: t.danger, fontSize: 15 }}>{error}</Text><Pressable onPress={() => { setError(""); void load(); }} style={{ height: 38, paddingHorizontal: 18, borderRadius: 999, borderWidth: 1, borderColor: t.line2, alignSelf: "flex-start", justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 14 }}>Try again</Text></Pressable></View>;
  if (!m || !v) return <ActivityIndicator color={t.accent} style={{ marginTop: 40 }} />;
  const [aw, ah] = v.aspect.split(":").map(Number);
  const unused = v.comments.filter((c) => !c.used);
  sendRef.current = async () => { if (!v.code) return "This version has no motion to change yet."; if (!text.trim() && !unused.length) return "Write what to change first."; await newVersion({ action: "edit", from: v.id, text }); return ""; };
  // What Atlas can do in the editor (the web's list): each runs exactly as if the person had pressed that button.
  const ready = !!v.code, loadingWhy = "the motion is still being made";
  hostRef.current = {
    tools: () => [
      { id: "play", label: "Play", does: "Plays the motion in the preview.", ready, reason: loadingWhy },
      { id: "pause", label: "Pause", does: "Pauses the preview.", ready, reason: loadingWhy },
      { id: "seek", label: "Go to a moment", params: `seconds: 0 to ${v.duration}`, does: "Moves the playhead to a moment so you can look at it.", ready, reason: loadingWhy },
      { id: "comment_at", label: "Comment at a moment", params: "seconds, x and y (0 to 1, the spot in the frame: 0.5, 0.5 is the centre), text (the change wanted there)", does: "Pins a comment to a moment and spot. Comments are included the next time an edit is sent.", ready, reason: loadingWhy },
      { id: "select_version", label: "Open a version", params: `version: a number (${vs.slice(-8).map((x) => x.n).join(", ")})`, does: "Shows that version in the preview and edits continue from it.", ready: vs.length > 1, reason: "there is only one version" },
      { id: "compare_version", label: "Compare versions", params: "version: the number to compare with the current one, or 0 to stop comparing", does: "Shows two versions side by side, synced to the same moment.", ready: vs.length > 1 && ready, reason: "there is only one version" },
      { id: "star", label: "Star or unstar", params: "starred: true or false", does: "Marks this version as a favourite (or removes the mark).", ready: true },
      { id: "rename", label: "Rename the motion", params: "title: the new name", does: "Renames the motion.", ready: true },
      { id: "adapt_format", label: "Adapt to another aspect ratio", params: `aspect: one of ${MOTION_ASPECTS.filter((a) => a !== v.aspect).join(", ")}`, does: "Remix: recomposes every shot for the new frame as a new version (uses credits for the writing).", ready, reason: loadingWhy },
      { id: "recreate", label: "Recreate", does: "Remix: loads this motion's prompt, files and settings into the composer to tweak and run again.", ready: true },
      { id: "brand_kit_from_motion", label: "Brand kit from this motion", does: "Remix: makes a new brand kit from this motion's colours, fonts and style.", ready, reason: loadingWhy },
      { id: "add_to_brand_kit", label: "Add to a brand kit", does: "Remix: opens the Remix window to add this motion as an example in a brand kit. The person picks the kit.", ready, reason: loadingWhy },
      { id: "download", label: "Download", does: "Opens the Download window (1080p or 4K, 24/30/60 fps, motion blur). The person chooses and presses Download.", ready, reason: loadingWhy },
      { id: "show_tab", label: "Side panel", params: "tab: versions or details", does: "Shows the Versions list or the Details (settings, plan, prompt, comments).", ready: true },
      { id: "retry_version", label: "Try again", does: "Starts the failed or stopped version again.", ready: v.status === "failed" || v.status === "stopped", reason: "this version did not fail" },
      { id: "stop_version", label: "Stop", does: "Stops the version that is being made.", ready: RUNNING.has(v.status), reason: "nothing is being made" },
      { id: "approve_sound", label: "Approve the sound", does: "Approves the quoted sound parts so they start (uses credits).", ready: v.status === "approval" && !!v.audio, reason: "no sound is waiting for approval" },
      { id: "decline_sound", label: "Decline the sound", does: "Declines the quoted sound parts; the motion stays silent.", ready: v.status === "approval" && !!v.audio, reason: "no sound is waiting for approval" },
    ],
    run: async (tool, q) => {
      const num = (k: string) => Number(q[k]);
      switch (tool) {
        case "play": player.current?.play(); return "";
        case "pause": player.current?.pause(); return "";
        case "seek": { const x = Math.min(v.duration, Math.max(0, num("seconds") || 0)); player.current?.seek(x); setTime(x); return ""; }
        case "comment_at": { const text = String(q.text ?? "").trim(); if (!text) return "Say what the comment should be."; const c01 = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0.5); await act({ action: "comment", t: Math.min(v.duration, Math.max(0, num("seconds") || 0)), x: c01(num("x")), y: c01(num("y")), text }); return ""; }
        case "select_version": { const hit = vs.find((x) => x.n === num("version")); if (!hit) return "I can't find that version."; setSel(hit.id); return ""; }
        case "compare_version": { const n = num("version"); if (n === 0) { setCmp(null); return ""; } const x = vs.find((q2) => q2.n === n); if (!x || x.id === v.id || !x.code) return "That version can't be compared."; setCmp(x.id); return ""; }
        case "star": await act({ action: q.starred === false || q.starred === "false" ? "unstar" : "star" }); return "";
        case "rename": { const n = String(q.title ?? "").trim().slice(0, 80); if (!n) return "Say the new name."; await api.patch(`/api/design/motion/${id}`, { title: n }).catch(() => {}); await load(); return ""; }
        case "adapt_format": { const a = String(q.aspect ?? ""); if (!(MOTION_ASPECTS as readonly string[]).includes(a) || a === v.aspect) return "Choose another aspect ratio from the list."; await newVersion({ action: "adapt", from: v.id, aspect: a }); return ""; }
        case "recreate": onRecreate({ prompt: m.prompt, settings: m.settings }); return "";
        case "brand_kit_from_motion": try { const r = await api.post<{ name: string }>("/api/design/brand-kits", { fromVersion: v.id }); setNote(`Brand kit "${r.name}" is ready. Choose it in Brand kit for your next motion.`); return ""; } catch (e) { return errText(e); }
        case "add_to_brand_kit": setSheet("remix"); return "";
        case "download": setSheet("download"); return "";
        case "show_tab": setSheet(String(q.tab) === "details" ? "details" : "versions"); return "";
        case "retry_version": await newVersion({ action: "retry", from: v.id }); return "";
        case "stop_version": await act({ action: "stop" }); return "";
        case "approve_sound": await act({ action: "approve" }); return "";
        case "decline_sound": await act({ action: "decline" }); return "";
      }
      return "That tool isn't on this screen.";
    },
  };
  makeRef.current = async (o) => {
    if (o.kind === "image" ? m.settings.refs.length >= 8 : m.settings.clips.length >= 4) return o.kind === "image" ? "This motion already has 8 pictures." : "This motion already has 4 clips.";
    const models = await api.get<{ models?: ImageModel[] }>("/api/models").then((r) => r.models ?? []).catch(() => [] as ImageModel[]);
    void makeAsset(api, { kind: o.kind, prompt: o.prompt, ratio: o.ratio ?? v.aspect ?? m.settings.aspect, defaults: m.settings.defaults, models, projectId: projectId ?? null }).then(async (r) => {
      if (!r.ok) { setError(r.error); return; }
      const cur = await api.get<MotionItem>(`/api/design/motion/${id}`).catch(() => null);
      const st = (cur?.settings ?? m.settings) as MotionSettings;
      const settings = r.asset.kind === "image" ? { refs: [...st.refs, { type: "render", id: r.asset.id, label: r.asset.label }] } : { clips: [...st.clips, { id: r.asset.id, label: r.asset.label }] };
      try { await api.patch(`/api/design/motion/${id}`, { settings }); await load(); setNote(r.asset.kind === "image" ? `Added picture @${st.refs.length + 1}. Ask for a change to use it.` : `Added clip V${st.clips.length + 1}. Ask for a change to use it.`); } catch (e) { setError(errText(e)); }
    });
    return "";
  };
  const step = STEP_OF[v.status];
  const chip = (label: string, onPress: () => void, o: { icon?: React.ReactNode; on?: boolean; off?: boolean } = {}) => <Pressable key={label} disabled={o.off} onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 4, height: 34, paddingHorizontal: 9, borderRadius: 999, borderWidth: 1, borderColor: o.on ? t.accent : t.line2, backgroundColor: t.card, opacity: o.off ? 0.5 : 1 }}>{o.icon}<Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>{label}</Text></Pressable>;

  const dockNode = (
    <View style={{ paddingHorizontal: 9, paddingTop: 8, paddingBottom: 21, backgroundColor: t.bg }}>
      <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 28, backgroundColor: t.box, paddingHorizontal: 14, paddingVertical: 8, gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <TextInput value={text} onChangeText={setText} multiline numberOfLines={1} placeholder="Ask for a change" placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 16, minHeight: 36, maxHeight: 120, paddingTop: 8, paddingBottom: 8, lineHeight: 20, height: text.includes("\n") || text.length > 34 ? undefined : 36, textAlignVertical: "center" }} />
        <Pressable accessibilityLabel="Send" disabled={busy || (!text.trim() && !unused.length) || !v.code} onPress={() => newVersion({ action: "edit", from: v.id, text })} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: text.trim() || unused.length ? t.accent : t.line2, alignItems: "center", justifyContent: "center" }}>{busy ? <ActivityIndicator color={t.onAccent} /> : <Send size={16} color={text.trim() || unused.length ? t.onAccent : t.muted} />}</Pressable>
      </View>
      </View>
    </View>
  );
  dockRef.current = dockNode;
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Pressable accessibilityLabel="Back to Motion" onPress={onBack} style={{ padding: 4 }}><ArrowLeft size={18} color={t.fg} /></Pressable>
        {renaming === null ? <Pressable onPress={() => setRenaming(m.title)} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 6 }}><Text numberOfLines={1} style={{ color: t.fg, fontSize: 17, fontWeight: "600", flexShrink: 1 }}>{m.title}</Text><Pencil size={13} color={t.muted} /></Pressable>
          : <TextInput value={renaming} autoFocus onChangeText={setRenaming} onSubmitEditing={async () => { const n = renaming.trim(); setRenaming(null); if (n && n !== m.title) { await api.patch(`/api/design/motion/${id}`, { title: n }).catch(() => {}); await load(); } }} style={{ flex: 1, color: t.fg, fontSize: 17, borderBottomWidth: 1, borderBottomColor: t.line2 }} />}
        <Pressable accessibilityLabel={v.starred ? "Unstar" : "Star"} onPress={() => act({ action: v.starred ? "unstar" : "star" })} style={{ padding: 6 }}><Star size={16} color={v.starred ? t.accent : t.fg} fill={v.starred ? t.accent : "transparent"} /></Pressable>
      </View>
      <View style={{ flexDirection: "row", gap: 4, alignItems: "center", flexWrap: "nowrap" }}>
        {chip("Remix", () => setSheet("remix"), { icon: <Shuffle size={14} color={t.fg} /> })}
        {chip("Versions", () => setSheet("versions"))}
        {chip("Details", () => setSheet("details"))}
        {chip("Download", () => { player.current?.pause(); setSheet("download"); }, { icon: <Download size={14} color={t.fg} />, off: !v.code })}
        {chip("Comment", () => { player.current?.pause(); setCommenting((c) => !c); }, { icon: <MessageSquarePlus size={14} color={t.fg} />, on: commenting, off: !v.code })}
        <ReportLink kind="motion" targetId={id} box={32} />
        {atlas ? <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>{atlas}</View> : null}
      </View>

      <View style={{ flexDirection: "row", gap: 8 }}>
      <View style={{ flex: 1 }}>
      {other ? <Text style={{ color: t.fg, fontSize: 13, fontWeight: "600", marginBottom: 4 }}>v{v.n}</Text> : null}
      <View onLayout={(e) => setStageW(e.nativeEvent.layout.width)} style={{ width: "100%", aspectRatio: aw / ah, borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}>
        <MotionPlayer ref={player} spec={spec} audio={v.audio} onTime={(x) => { setTime(x); if (other) player2.current?.seek(x); }} onPlaying={setPlaying} onError={setPerr} onProgress={setProg}
          onExportDone={(msg, err) => { setProg(null); if (err) setDlErr(err === "Cancelled." ? "" : err); else setDlDone(msg ?? ""); }} />
        {commenting ? <Pressable accessibilityLabel="Tap to pin a comment here" onPress={(e) => { setPin({ t: time, x: e.nativeEvent.locationX / (stageW || 1), y: e.nativeEvent.locationY / ((stageW || 1) * ah / aw) }); setSheet("pin"); }} style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }} /> : null}
        {unused.filter((c) => Math.abs(c.t - time) < 0.75).map((c) => <View key={c.id} style={{ position: "absolute", left: `${c.x * 100}%`, top: `${c.y * 100}%`, width: 22, height: 22, borderRadius: 11, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}><MessageSquarePlus size={12} color={t.onAccent} /></View>)}
        {perr ? <View style={{ position: "absolute", left: 8, right: 8, bottom: 8, padding: 8, borderRadius: 10, backgroundColor: "rgba(0,0,0,0.75)" }}><Text style={{ color: "#ff8a8a", fontSize: 12 }}>{perr}</Text></View> : null}
      </View>
      </View>
      {other ? (
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
            <Text style={{ color: t.fg, fontSize: 13, fontWeight: "600" }}>v{other.n}</Text>
            <CloseButton label="Stop comparing" onPress={() => setCmp(null)} style={{ width: 30, height: 30, borderRadius: 15 }} />
          </View>
          <View style={{ width: "100%", aspectRatio: other.aspect.split(":").map(Number)[0] / other.aspect.split(":").map(Number)[1], borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}>
            <MotionPlayer ref={player2} spec={spec2} audio={null} />
          </View>
        </View>
      ) : null}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Pressable disabled={!v.code} accessibilityLabel={playing ? "Pause" : "Play"} onPress={() => (playing ? player.current?.pause() : player.current?.play())} style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center", backgroundColor: t.card }}>{playing ? <Pause size={16} color={t.fg} /> : <Play size={16} color={t.fg} />}</Pressable>
        <Text style={{ color: t.muted, fontSize: 13, minWidth: 84 }}>{fmt(time)} / {fmt(v.duration)}</Text>
        <View style={{ flex: 1 }}><Bar label="" min={0} max={Math.max(0.1, v.duration)} value={Math.min(time, v.duration)} text="" onChange={(x) => { player.current?.seek(x); setTime(x); }} /></View>
        <Pressable accessibilityLabel="Loop" onPress={() => setLoop((l) => !l)} style={{ padding: 6 }}><Repeat size={15} color={loop ? t.accent : t.fg} /></Pressable>
      </View>

      {RUNNING.has(v.status) ? (
        <View style={{ gap: 8, borderWidth: 1, borderColor: t.line, borderRadius: 14, padding: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><ActivityIndicator color={t.accent} /><Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>{STATUS_TEXT[v.status]}</Text></View>
          <Text style={{ color: t.muted, fontSize: 13 }}>{v.status === "finishing" ? "Usually under a minute" : "Usually 1 to 4 min"}</Text>
          <View style={{ flexDirection: "row", gap: 6 }}>{STEPS.map((s, i) => <Text key={s} style={{ color: i < step ? t.fg : i === step ? t.accent : t.muted, fontSize: 13, fontWeight: i === step ? "700" : "500" }}>{i < step ? "✓ " : ""}{s}</Text>)}</View>
          {v.status !== "finishing" ? <Pressable onPress={() => act({ action: "stop" })} style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" }}><Square size={12} color={t.fg} /><Text style={{ color: t.fg, fontSize: 14 }}>Stop</Text></Pressable> : null}
        </View>
      ) : null}
      {v.status === "approval" && v.audio ? (
        <View style={{ gap: 8, borderWidth: 1, borderColor: t.accent, borderRadius: 14, padding: 12 }}>
          <Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>Approve the sound</Text>
          {(["voice", "music", "sfx"] as const).map((k) => v.audio?.[k] ? <Text key={k} style={{ color: t.muted, fontSize: 14 }}>{k === "voice" ? "Voiceover" : k === "music" ? "Music" : "Sound effects"}: {v.audio[k]!.prompt}{v.audio[k]!.credits != null ? ` · ${v.audio[k]!.credits} credits` : ""}</Text> : null)}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable onPress={() => act({ action: "approve" })} style={{ height: 38, paddingHorizontal: 18, borderRadius: 999, backgroundColor: t.accent, justifyContent: "center" }}><Text style={{ color: t.onAccent, fontSize: 14, fontWeight: "600" }}>Approve and generate</Text></Pressable>
            <Pressable onPress={() => act({ action: "decline" })} style={{ height: 38, paddingHorizontal: 18, borderRadius: 999, borderWidth: 1, borderColor: t.line2, justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 14 }}>Decline</Text></Pressable>
          </View>
        </View>
      ) : null}
      {v.status === "failed" || v.status === "stopped" ? (
        <View style={{ gap: 8 }}><Text style={{ color: t.danger, fontSize: 14 }}>{v.error ?? (v.status === "stopped" ? "Stopped." : "This version failed.")}</Text>
          <Pressable onPress={() => newVersion({ action: "retry", from: v.id })} style={{ height: 36, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: t.line2, alignSelf: "flex-start", justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 14 }}>Try again</Text></Pressable></View>
      ) : null}
      {note ? <Text style={{ color: t.muted, fontSize: 13 }}>{note}</Text> : null}
      {error ? <Text style={{ color: t.danger, fontSize: 14 }}>{error}</Text> : null}

      {unused.length ? <Text style={{ color: t.muted, fontSize: 13 }}>{unused.length} comment{unused.length === 1 ? "" : "s"} pinned. They go into your next edit.</Text> : null}
      <Sheet open={sheet === "remix"} onClose={() => setSheet("")} title="Remix">
        <Pressable onPress={() => { setSheet(""); onRecreate({ prompt: m.prompt, settings: m.settings }); }} style={{ paddingVertical: 8 }}><Text style={{ color: t.fg, fontSize: 16, fontWeight: "600" }}>Recreate</Text><Text style={{ color: t.muted, fontSize: 13 }}>Loads the prompt, files and settings into the composer to tweak and run again.</Text></Pressable>
        <Text style={{ color: t.muted2, fontSize: 12, fontWeight: "700", letterSpacing: 1.1 }}>ADAPT TO ANOTHER FORMAT</Text>
        <Text style={{ color: t.muted, fontSize: 13 }}>Every shot is recomposed for the new frame, as a new branch.</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{MOTION_ASPECTS.map((a) => <Pressable key={a} disabled={a === v.aspect || !v.code} onPress={() => { setSheet(""); void newVersion({ action: "adapt", from: v.id, aspect: a }); }} style={{ paddingHorizontal: 16, height: 36, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, justifyContent: "center", opacity: a === v.aspect || !v.code ? 0.4 : 1 }}><Text style={{ color: t.fg, fontSize: 14 }}>{a}</Text></Pressable>)}</View>
        <Pressable disabled={!v.code} onPress={async () => { setSheet(""); try { const r = await api.post<{ name: string }>("/api/design/brand-kits", { fromVersion: v.id }); setNote(`Brand kit "${r.name}" is ready. Choose it in Brand kit for your next motion.`); } catch (e) { setError(errText(e)); } }} style={{ paddingVertical: 8, opacity: v.code ? 1 : 0.4 }}><Text style={{ color: t.fg, fontSize: 16, fontWeight: "600" }}>Create brand kit from this motion</Text><Text style={{ color: t.muted, fontSize: 13 }}>Colours, fonts and motion style.</Text></Pressable>
        <Pressable onPress={() => { setSheet(""); Alert.alert("Delete this motion and every version?", undefined, [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: async () => { await api.del(`/api/design/motion/${id}`).catch(() => {}); onBack(); } }]); }} style={{ paddingVertical: 8 }}><Text style={{ color: t.danger, fontSize: 16, fontWeight: "600" }}>Delete motion</Text></Pressable>
      </Sheet>
      <Sheet open={sheet === "details"} onClose={() => setSheet("")} title={`Details · v${v.n}`}>
        <Text style={{ color: t.muted, fontSize: 13, fontWeight: "600" }}>PROMPT</Text>
        <Text selectable style={{ color: t.fg, fontSize: 15, lineHeight: 22 }}>{m.prompt}</Text>
        <Text style={{ color: t.muted, fontSize: 13, fontWeight: "600", marginTop: 6 }}>SETTINGS</Text>
        <Text style={{ color: t.fg, fontSize: 15, lineHeight: 22 }}>{`Aspect ratio ${v.aspect} · ${v.duration} s${m.settings.loop ? " · loops" : ""}\nSound: ${(["voice", "music", "sfx"] as const).filter((k) => m.settings.audio[k]).map((k) => (k === "voice" ? "voiceover" : k === "music" ? "music" : "sound effects")).join(", ") || "none"}\nBrand kit: ${kit?.name ?? "none"}\nApproval: ${m.settings.approval === "auto" ? "auto approve" : "ask first"}\nPictures: ${m.settings.refs.length} · Clips: ${m.settings.clips.length}`}</Text>
        {v.plan ? <><Text style={{ color: t.muted, fontSize: 13, fontWeight: "600", marginTop: 6 }}>PLAN</Text><Text selectable style={{ color: t.fg, fontSize: 15, lineHeight: 22 }}>{v.plan}</Text></> : null}
        <Text style={{ color: t.muted, fontSize: 13, fontWeight: "600", marginTop: 6 }}>COMMENTS</Text>
        {v.comments.length ? v.comments.map((c) => <Text key={c.id} style={{ color: t.fg, fontSize: 15, lineHeight: 22 }}>{fmt(c.t)} · {c.text}{c.used ? " (used)" : ""}</Text>) : <Text style={{ color: t.muted, fontSize: 15 }}>No comments on this version.</Text>}
      </Sheet>
      <Sheet open={sheet === "versions"} onClose={() => setSheet("")} title="Versions">
        {vs.slice().reverse().map((x) => (
          <Pressable key={x.id} onPress={() => { setSel(x.id); setSheet(""); }} style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 12, borderWidth: x.id === v.id ? 2 : 1, borderColor: x.id === v.id ? t.accent : t.line }}>
            <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>v{x.n} · {x.aspect}{x.starred ? " ★" : ""}</Text><Text numberOfLines={1} style={{ color: t.muted, fontSize: 13 }}>{x.label} · {STATUS_TEXT[x.status]}</Text></View>
            {x.id !== v.id && x.code ? <Pressable accessibilityLabel={cmp === x.id ? `Stop comparing with v${x.n}` : `Compare with v${x.n}`} onPress={() => { setCmp(cmp === x.id ? null : x.id); setSheet(""); }} hitSlop={8} style={{ minHeight: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: cmp === x.id ? t.accent : t.line2, justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 14 }}>{cmp === x.id ? "Comparing" : "Compare"}</Text></Pressable> : null}
          </Pressable>
        ))}
      </Sheet>
      <Sheet open={sheet === "pin"} onClose={() => { setSheet(""); setPin(null); }} title={`Comment at ${pin ? fmt(pin.t) : ""}`}>
        <TextInput value={pinText} onChangeText={setPinText} multiline autoFocus placeholder="What should change here?" placeholderTextColor={t.placeholder} style={{ color: t.fg, fontSize: 16, minHeight: 70, borderWidth: 1, borderColor: t.line, borderRadius: 12, padding: 12, textAlignVertical: "top" }} />
        <Pressable disabled={!pinText.trim()} onPress={addComment} style={{ height: 42, borderRadius: 999, backgroundColor: pinText.trim() ? t.accent : t.line2, alignItems: "center", justifyContent: "center" }}><Text style={{ color: pinText.trim() ? t.onAccent : t.muted, fontSize: 15, fontWeight: "600" }}>Add comment</Text></Pressable>
      </Sheet>
      <Sheet open={sheet === "download"} onClose={() => { player.current?.cancelExport(); setSheet(""); setProg(null); }} title={`Download v${v.n}`}>
        {[["Resolution", ([1080, 2160] as const).map((s) => ({ k: s, l: s === 1080 ? "1080p" : "4K", on: dl.short === s, set: () => setDl({ ...dl, short: s }) }))], ["Frame rate", ([24, 30, 60] as const).map((f) => ({ k: f, l: String(f), on: dl.fps === f, set: () => setDl({ ...dl, fps: f }) }))]].map(([h, list]) => (
          <View key={h as string} style={{ gap: 6 }}><Text style={{ color: t.muted, fontSize: 13, fontWeight: "600" }}>{h as string}</Text><View style={{ flexDirection: "row", gap: 6 }}>{(list as { k: number; l: string; on: boolean; set: () => void }[]).map((o) => <Pressable key={o.k} disabled={prog !== null} onPress={o.set} style={{ paddingHorizontal: 16, height: 36, borderRadius: 999, borderWidth: 1, borderColor: o.on ? t.accent : t.line2, backgroundColor: o.on ? t.active : t.card, justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>{o.l}</Text></Pressable>)}</View></View>
        ))}
        <Pressable disabled={prog !== null} onPress={() => setDl({ ...dl, blur: !dl.blur })} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><View style={{ width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: dl.blur ? t.accent : t.line2, backgroundColor: dl.blur ? t.accent : "transparent" }} /><Text style={{ color: t.fg, fontSize: 14 }}>Motion blur (smoother, takes longer)</Text></Pressable>
        <Pressable disabled={prog !== null} onPress={() => setDl({ ...dl, keep: !dl.keep })} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><View style={{ width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: dl.keep ? t.accent : t.line2, backgroundColor: dl.keep ? t.accent : "transparent" }} /><Text style={{ color: t.fg, fontSize: 14 }}>Also save it to your Library</Text></Pressable>
        <Text style={{ color: t.muted, fontSize: 13 }}>{`${Math.round(v.duration * dl.fps * (dl.blur ? 4 : 1)).toLocaleString()} frames drawn on this phone, no credits used.`}</Text>
        {prog !== null ? <View style={{ height: 8, borderRadius: 4, backgroundColor: t.line2, overflow: "hidden" }}><View style={{ width: `${Math.round(prog * 100)}%`, height: 8, backgroundColor: t.accent }} /></View> : null}
        {dlErr ? <Text style={{ color: t.danger, fontSize: 14 }}>{dlErr}</Text> : null}
        {dlDone ? <Text style={{ color: t.fg, fontSize: 14 }}>{dlDone}</Text> : null}
        <View style={{ flexDirection: "row", gap: 8 }}>
          {prog !== null ? <Pressable onPress={() => player.current?.cancelExport()} style={{ height: 42, paddingHorizontal: 18, borderRadius: 999, borderWidth: 1, borderColor: t.line2, justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 15 }}>Cancel</Text></Pressable> : <Pressable onPress={download} style={{ height: 42, paddingHorizontal: 22, borderRadius: 999, backgroundColor: t.accent, justifyContent: "center" }}><Text style={{ color: t.onAccent, fontSize: 15, fontWeight: "600" }}>Download</Text></Pressable>}
        </View>
      </Sheet>
      <X size={0} color="transparent" /><Trash2 size={0} color="transparent" />
    </View>
  );
}
void 0;
