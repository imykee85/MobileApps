import { CloseButton } from "@/components/CloseButton";

import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Image } from "expo-image";
import { Text, TextInput } from "@/components/AppText";
import { MenuPick } from "@/components/MenuPick";
import { Sheet } from "@/components/kit";
import { errText, useApi, useAuthHeaders } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { fmtCredits } from "@/lib/credit-units";
import { FEATURE_NAME, PRESETS, findPreset } from "@/lib/video-edit/presets";
import { useTheme } from "@/theme";

// Eclone, copied from the website's EditVideoPanel: change what is in the chosen video (swap, recast, new place, restyle) and keep its performance. A run on /api/eclone is followed:
// preparing, draft, check, then you keep the draft (the final is made) or drop it.
type Run = { id: string; step: string; label: string; error: string | null; draftId: string | null; outputId: string | null; sheetUrl: string | null; cropsUrl: string | null; confirmCost: number | null; verdict: { verdict: string; issues: string[]; changedArea: number | null } | null };
const WORKING = ["prep", "draft", "check", "final", "finish"];

export function EcloneSheet({ open, onClose, sourceId, sourceLabel, pictureIds, pictureSkipped, onStarted }: { open: boolean; onClose: () => void; sourceId: string; sourceLabel: string; pictureIds: string[]; /** the chosen picture was made in Eclipse, and an edit can only use one that was uploaded */ pictureSkipped?: boolean; onStarted: (id: string) => void }) {
  const t = useTheme();
  const api = useApi();
  const groups = useMemo(() => { const map = new Map<string, typeof PRESETS>(); for (const p of PRESETS) map.set(p.group, [...(map.get(p.group) ?? []), p]); return [...map.entries()]; }, []);
  const [preset, setPreset] = useState(PRESETS[0].name);
  const [who, setWho] = useState(""); const [values, setValues] = useState<Record<string, string>>({}); const [extra, setExtra] = useState("");
  const [from, setFrom] = useState(""); const [to, setTo] = useState(""); const [sound, setSound] = useState(false);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [run, setRun] = useState<Run | null>(null);
  const current = findPreset(preset); const slots = Object.keys(current?.fill ?? {});
  const told = useRef("");
  const headers = useAuthHeaders();
  // An edit carries on without this sheet: opening it again goes back to the one that is under way or waiting for a decision.
  useEffect(() => {
    if (!open || run) return;
    let live = true;
    void api.get<{ runs?: Run[] }>("/api/eclone").then((r) => { const hit = (r.runs ?? []).find((x) => x.step === "review" || WORKING.includes(x.step)); if (live && hit) setRun((c) => c ?? hit); }).catch(() => {});
    return () => { live = false; };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!run || !WORKING.includes(run.step)) return;
    let stop = false;
    const id = setInterval(async () => { const r = await api.get<Run>(`/api/eclone/${run.id}`).catch(() => null); if (!stop && r) setRun(r); }, 4000);
    return () => { stop = true; clearInterval(id); };
  }, [api, run]);
  useEffect(() => { if (run?.step === "done" && run.outputId && told.current !== run.outputId) { told.current = run.outputId; onStarted(run.outputId); } }, [run, onStarted]);

  async function start() {
    setError(""); setBusy(true);
    try { setRun(await api.post<Run>("/api/eclone", { preset, who, values, extra, sourceVideoId: sourceId, imageIds: pictureIds.slice(0, 1), newAudio: sound, ...(from.trim() ? { start: Number(from) } : {}), ...(to.trim() ? { end: Number(to) } : {}) })); }
    catch (e) { setError(errText(e, "Could not start the edit. Please try again.")); } finally { setBusy(false); }
  }
  async function call(action: "keep" | "drop", confirm = false) {
    if (!run) return; setError(""); setBusy(true);
    try { setRun(await api.post<Run>(`/api/eclone/${run.id}`, { action, confirm })); }
    catch (e) { const d = (e as { data?: { needsConfirm?: boolean; cost?: number } }).data; if (d?.needsConfirm) setRun({ ...run, confirmCost: d.cost ?? null }); else setError(errText(e, "That did not work. Please try again.")); } finally { setBusy(false); }
  }
  const field = { color: t.fg, fontSize: 16, borderWidth: 1, borderColor: t.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: t.input } as const;
  const lab = (s: string) => <Text style={{ color: t.muted, fontSize: 13, fontWeight: "600" }}>{s}</Text>;
  const btn = (label: string, onPress: () => void, o: { off?: boolean; main?: boolean } = {}) => <Pressable disabled={o.off || busy} onPress={onPress} style={{ height: 42, paddingHorizontal: 18, borderRadius: 999, backgroundColor: o.main ? (o.off ? t.line2 : t.accent) : t.card, borderWidth: o.main ? 0 : 1, borderColor: t.line2, alignItems: "center", justifyContent: "center", opacity: busy ? 0.7 : 1 }}><Text style={{ color: o.main ? (o.off ? t.muted : t.onAccent) : t.fg, fontSize: 15, fontWeight: "600" }}>{label}</Text></Pressable>;
  const head = (sub: string) => (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontSize: 18, fontWeight: "700" }}>{FEATURE_NAME}</Text><Text numberOfLines={1} style={{ color: t.muted, fontSize: 13 }}>{sub}</Text></View>
      <CloseButton onPress={onClose} />
    </View>
  );
  if (run) {
    const working = WORKING.includes(run.step);
    return (
      <Sheet tool open={open} onClose={onClose} tall>
        {head(run.label)}
        {working ? <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><ActivityIndicator color={t.accent} /><Text style={{ color: t.muted, fontSize: 15 }}>{run.label}…</Text></View> : null}
        {run.step === "review" ? (
          <>
            {run.verdict ? <Text style={{ color: t.fg, fontSize: 15 }}><Text style={{ fontWeight: "700" }}>{run.verdict.verdict === "PASS" ? "The check passed." : "Look closely at this one."}</Text>{run.verdict.issues.length ? ` ${run.verdict.issues.join(" ")}` : ""}</Text> : null}
            {run.sheetUrl && headers ? <Image source={{ uri: `${API_URL}${run.sheetUrl}`, headers }} style={{ width: "100%", aspectRatio: 1.6, borderRadius: 12 }} contentFit="contain" /> : null}
            {run.cropsUrl && headers ? <Image source={{ uri: `${API_URL}${run.cropsUrl}`, headers }} style={{ width: "100%", aspectRatio: 1.6, borderRadius: 12 }} contentFit="contain" /> : null}
            {run.confirmCost != null ? <Text style={{ color: t.muted, fontSize: 14 }}>The final costs {fmtCredits(run.confirmCost)} credits. Press Make the final again to confirm.</Text> : null}
            <View style={{ flexDirection: "row", gap: 8 }}>{btn("Make the final", () => void call("keep", run.confirmCost != null), { main: true })}{btn("Drop it", () => void call("drop"))}</View>
          </>
        ) : null}
        {run.step === "done" ? <Text style={{ color: t.fg, fontSize: 15 }}>Your edit is ready. It is in the preview and your Library.</Text> : null}
        {run.step === "failed" || run.step === "canceled" ? <Text style={{ color: t.danger, fontSize: 15 }}>{run.error ?? "This edit was dropped."}</Text> : null}
        {error ? <Text style={{ color: t.danger, fontSize: 14 }}>{error}</Text> : null}
        {!working && run.step !== "review" ? btn("Start another", () => setRun(null), { main: true }) : null}
      </Sheet>
    );
  }
  return (
    <Sheet tool open={open} onClose={onClose} tall>
      {head(sourceLabel)}
      {lab("Edit")}
      <MenuPick options={groups.flatMap(([g, list]) => list.map((p) => ({ id: p.name, label: `${g}: ${p.name}` })))} value={preset} onChange={(v) => { setPreset(v); setValues({}); }}>
        <View style={{ ...field, flexDirection: "row", justifyContent: "space-between" }}><Text style={{ color: t.fg, fontSize: 16 }}>{current ? `${current.group}: ${current.name}` : ""}</Text></View>
      </MenuPick>
      {lab("Who or what is in the video")}
      <TextInput value={who} maxLength={300} onChangeText={setWho} placeholder="e.g. the man with dark curly hair" placeholderTextColor={t.placeholder} style={field} />
      {slots.map((k) => (<View key={k} style={{ gap: 6 }}>{lab(k)}<TextInput value={values[k] ?? ""} maxLength={600} onChangeText={(v) => setValues({ ...values, [k]: v })} placeholder={current?.fill?.[k]} placeholderTextColor={t.placeholder} style={field} /></View>))}
      {lab("One more sentence (optional)")}
      <TextInput value={extra} maxLength={600} onChangeText={setExtra} style={field} placeholderTextColor={t.placeholder} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1, gap: 6 }}>{lab("Part from (seconds)")}<TextInput value={from} keyboardType="decimal-pad" onChangeText={(v) => setFrom(v.replace(/[^\d.]/g, ""))} placeholder="0" placeholderTextColor={t.placeholder} style={field} /></View>
        <View style={{ flex: 1, gap: 6 }}>{lab("to (seconds)")}<TextInput value={to} keyboardType="decimal-pad" onChangeText={(v) => setTo(v.replace(/[^\d.]/g, ""))} placeholder="up to 30 s" placeholderTextColor={t.placeholder} style={field} /></View>
      </View>
      <View style={{ flexDirection: "row" }}>{btn(`New sound ${sound ? "on" : "off"}`, () => setSound((v) => !v))}</View>
      {pictureSkipped ? <Text style={{ color: t.muted, fontSize: 14 }}>Your picture is not used: an edit takes a picture you uploaded, not one made in Eclipse.</Text> : null}
      {error ? <Text style={{ color: t.danger, fontSize: 14 }}>{error}</Text> : null}
      {btn(busy ? "Starting…" : "Start edit", () => void start(), { main: true, off: !who.trim() })}
    </Sheet>
  );
}
