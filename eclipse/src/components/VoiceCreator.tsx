import CoinIcon from "@/components/CoinIcon";
import { pickDeviceDocs } from "@/lib/device-pick";
import { useAudioPlayer } from "expo-audio";
import { Check, ChevronDown, Pause, Play, Plus, X } from "lucide-react-native";
import { MenuPick } from "@/components/MenuPick";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { Sheet } from "@/components/kit";
import { VoiceOrb } from "@/components/VoiceSheet";
import { errText, useApi } from "@/lib/api";
import { useTheme } from "@/theme";
import { PlusMenu } from "@/components/PlusMenu";
import type { Source } from "@/lib/device-pick";

// The New voice window, copied from the website (VoiceCreator.tsx): CLONE a voice from a short recording you own, or DESIGN one from a description and keep the preview you like.
export type CreatorModel = { id: string; label: string; provider: string; providerLabel: string; ready: boolean; canClone: boolean; canDesign: boolean };
type Preview = { token: string; sig: string; url: string };
const MAX_BYTES = 4_000_000;
const sizeOf = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1000))} KB`);

export function VoiceCreator({ open, onClose, models, provider, cloneCost, designCost, consentText, onCreated, initial }: {
  initial?: "clone" | "design";
  open: boolean; onClose: () => void; models: CreatorModel[]; provider: string | null; cloneCost: number | null; designCost: number | null; consentText: string; onCreated: (v: unknown, provider: string) => void;
}) {
  const t = useTheme();
  const api = useApi();
  const [mode, setMode] = useState<"clone" | "design">(initial ?? "clone");
  useEffect(() => { if (open && initial) setMode(initial); }, [open, initial]);
  const [prov, setProv] = useState(provider ?? "");
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [file, setFile] = useState<{ uri: string; name: string; size: number; type: string } | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [previews, setPreviews] = useState<Preview[] | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const player = useAudioPlayer(null);

  const options = useMemo(() => {
    const seen = new Map<string, { id: string; label: string; ready: boolean }>();
    for (const m of models) if ((mode === "clone" ? m.canClone : m.canDesign) && !seen.has(m.provider)) seen.set(m.provider, { id: m.provider, label: m.providerLabel, ready: models.some((x) => x.provider === m.provider && x.ready) });
    return Array.from(seen.values());
  }, [models, mode]);
  useEffect(() => { if (options.length && !options.some((o) => o.id === prov)) setProv(options[0].id); }, [options, prov]);
  useEffect(() => { if (!open) { player.pause(); setPlaying(null); } }, [open, player]);
  const current = options.find((o) => o.id === prov);
  const cost = mode === "clone" ? cloneCost : designCost;
  const notReady = current && !current.ready ? `${current.label} voices are not available yet.` : "";

  function switchMode(m: "clone" | "design") { player.pause(); setPlaying(null); setMode(m); setError(""); setPreviews(null); }
  async function choose(src?: Source) {
    setError("");
    const r = await pickDeviceDocs({ type: ["audio/*"], copyToCacheDirectory: true }, src);
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    if ((a.size ?? 0) > MAX_BYTES) { setFile(null); setError("That recording is too large. Use a clip under 4 MB (about a minute of MP3)."); return; }
    setFile({ uri: a.uri, name: a.name, size: a.size ?? 0, type: a.mimeType ?? "audio/mpeg" });
  }
  function play(p: Preview) {
    if (playing === p.token) { player.pause(); setPlaying(null); return; }
    player.replace({ uri: p.url }); player.play(); setPlaying(p.token);
  }
  async function createClone() {
    if (notReady) { setError(notReady); return; }
    if (name.trim().length < 2) { setError("Give the voice a name (at least 2 characters)."); return; }
    if (!file) { setError("Add a recording of the voice first."); return; }
    if (!consent) { setError("Confirm that you own this voice or have written permission to clone it."); return; }
    setBusy(true); setError("");
    try {
      const fd = new FormData();
      fd.append("provider", prov); fd.append("name", name.trim()); fd.append("consent", "1");
      fd.append("file", { uri: file.uri, name: file.name, type: file.type } as unknown as Blob);
      const r = await api.upload<{ voice: unknown }>("/api/audio/voices/clone", fd);
      done(r.voice);
    } catch (e) { setError(errText(e, "The voice could not be created. Please try again.")); } finally { setBusy(false); }
  }
  async function makeDesign() {
    if (notReady) { setError(notReady); return; }
    if (desc.trim().length < 20) { setError("Describe the voice in at least 20 characters: age, tone, accent, pace."); return; }
    setBusy(true); setError(""); setPreviews(null);
    try { const r = await api.post<{ previews: Preview[] }>("/api/audio/voices/design", { provider: prov, description: desc.trim() }); setPreviews(r.previews); }
    catch (e) { setError(errText(e, "The voice could not be designed. Please try again.")); } finally { setBusy(false); }
  }
  async function keep(p: Preview) {
    if (name.trim().length < 2) { setError("Name your voice first (at least 2 characters)."); return; }
    setBusy(true); setError("");
    try { const r = await api.post<{ voice: unknown }>("/api/audio/voices/design/save", { provider: prov, token: p.token, sig: p.sig, name: name.trim(), description: desc.trim() }); done(r.voice); }
    catch (e) { setError(errText(e, "The voice could not be saved. Please try again.")); } finally { setBusy(false); }
  }
  function done(v: unknown) { player.pause(); setPlaying(null); setName(""); setDesc(""); setFile(null); setConsent(false); setPreviews(null); onCreated(v, prov); onClose(); }

  const field = { borderWidth: 1, borderColor: t.line, borderRadius: 14, backgroundColor: t.input, color: t.fg, fontSize: 16, paddingHorizontal: 14, paddingVertical: 12 } as const;
  const label = { color: t.muted, fontSize: 12, fontWeight: "600" as const, letterSpacing: 1, textTransform: "uppercase" as const };
  return (
    <Sheet open={open} onClose={onClose} tall>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ color: t.fg, fontSize: 18, fontWeight: "700" }}>New voice</Text>
      </View>
      <View style={{ flexDirection: "row", padding: 3, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}>
        {(["clone", "design"] as const).map((m) => (
          <Pressable key={m} onPress={() => switchMode(m)} style={{ flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: "center", backgroundColor: mode === m ? t.fg : "transparent" }}>
            <Text style={{ color: mode === m ? t.bg : t.muted, fontSize: 14, fontWeight: "600" }}>{m === "clone" ? "Clone a voice" : "Design a voice"}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={label}>Provider</Text>
      <MenuPick options={options.map((o) => ({ id: o.id, label: o.label }))} value={prov} onChange={(v) => { setProv(v); setPreviews(null); setError(""); }}>
        <View style={{ ...field, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Text style={{ color: t.fg, fontSize: 16 }}>{current?.label ?? ""}</Text><ChevronDown size={14} color={t.fg} /></View>
      </MenuPick>
      <Text style={label}>Name</Text>
      <TextInput value={name} maxLength={60} onChangeText={(v) => { setName(v); if (error) setError(""); }} placeholder={mode === "clone" ? "For example: My voice" : "For example: Warm narrator"} placeholderTextColor={t.placeholder} style={field} />
      {mode === "clone" ? (
        <>
          <Text style={label}>Recording</Text>
          <PlusMenu onSelect={(src) => void choose(src)}><Pressable style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 46, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderStyle: "dashed", borderColor: t.line2 }}>
            <Plus size={16} color={t.fg} /><Text style={{ color: t.fg, fontSize: 15, flex: 1 }} numberOfLines={1}>{file ? `${file.name} · ${sizeOf(file.size)}` : "Choose a recording"}</Text>
          </Pressable></PlusMenu>
          <Text style={{ color: t.muted, fontSize: 13 }}>One person, clean and clear, 10 to 30 seconds. MP3, WAV or M4A, under 4 MB. The recording is not kept.</Text>
          <Pressable onPress={() => { setConsent((c) => !c); if (error) setError(""); }} style={{ ...field, flexDirection: "row", gap: 10, alignItems: "center" }}>
            <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: consent ? t.accent : t.line2, backgroundColor: consent ? t.accent : "transparent", alignItems: "center", justifyContent: "center", marginTop: 1 }}>{consent ? <Check size={14} color={t.onAccent} /> : null}</View>
            <Text style={{ color: t.fg, fontSize: 14, flex: 1 }}>{consentText}</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={label}>Description</Text>
          <TextInput value={desc} multiline maxLength={1000} onChangeText={(v) => { setDesc(v); if (error) setError(""); }} placeholder="A warm, calm woman in her 40s with a soft British accent" placeholderTextColor={t.placeholder} style={{ ...field, minHeight: 84, textAlignVertical: "top" }} />
          <Text style={{ color: t.muted, fontSize: 13 }}>{desc.trim().length < 20 ? `${20 - desc.trim().length} more characters` : "Age, tone, accent and pace work best."}</Text>
          {previews?.map((p, i) => (
            <View key={p.token} style={{ flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: t.line, borderRadius: 16, padding: 10 }}>
              <VoiceOrb id={p.token} size={36} />
              <Pressable accessibilityLabel={playing === p.token ? `Stop preview ${i + 1}` : `Play preview ${i + 1}`} onPress={() => play(p)} style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}>
                {playing === p.token ? <Pause size={14} color={t.fg} /> : <Play size={14} color={t.fg} />}
              </Pressable>
              <Text style={{ color: t.fg, fontSize: 15, fontWeight: "600", flex: 1 }}>Preview {i + 1}</Text>
              <Pressable disabled={busy} onPress={() => void keep(p)} style={{ paddingHorizontal: 14, height: 34, borderRadius: 999, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 14, fontWeight: "600" }}>Save voice</Text></Pressable>
            </View>
          ))}
        </>
      )}
      {error || notReady ? <Text style={{ color: t.danger, fontSize: 14 }}>{error || notReady}</Text> : null}
      <Pressable disabled={busy} onPress={() => void (mode === "clone" ? createClone() : makeDesign())} style={{ height: 46, borderRadius: 23, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 }}>
        {busy ? <ActivityIndicator color={t.onAccent} /> : <Text style={{ color: t.onAccent, fontSize: 16, fontWeight: "600" }}>{mode === "clone" ? "Create voice" : previews ? "Design again" : "Design voice"}</Text>}
        {!busy && cost != null ? <View style={{ flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 8, height: 22, borderRadius: 11, backgroundColor: "rgba(0,0,0,0.28)" }}><CoinIcon size={11} color={t.onAccent} /><Text style={{ color: t.onAccent, fontSize: 12, fontWeight: "600" }}>{Math.round(cost) / 10}</Text></View> : null}
      </Pressable>
    </Sheet>
  );
}
