import * as Clipboard from "expo-clipboard";
import * as Linking from "expo-linking";
import { Award, Check, Copy, ExternalLink, Film, Mic, Trash2 } from "lucide-react-native";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Image, Pressable, Switch, View } from "react-native";
import { Text } from "@/components/AppText";
import { Page } from "@/components/Shell";
import { errText, useApi } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { useTheme } from "@/theme";

type Item = { id: string; code: string; kind: "image" | "video" | "audio"; title: string; creator: string; sourceType: "render" | "audio"; sourceId: string; showPrompt: boolean; showMedia: boolean; issuedAt: string; facts: { model?: string | null } };

// Copied from the web's CertificatesView: your certificates with Open, Copy link, the two "show publicly" switches and Withdraw (two taps).
export default function Certificates() {
  const t = useTheme();
  const api = useApi();
  const router = useRouter();
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const [confirm, setConfirm] = useState("");
  const load = useCallback(async () => {
    try { const r = await api.get<{ certificates: Item[] }>("/api/certificates"); setItems(r.certificates ?? []); setError(""); } catch (e) { setError(errText(e)); setItems((v) => v ?? []); }
  }, [api]);
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function patch(c: Item, change: { showPrompt?: boolean; showMedia?: boolean }) {
    setItems((l) => l && l.map((x) => (x.id === c.id ? { ...x, ...change } : x)));
    try { await api.patch(`/api/certificates/${c.id}`, change); } catch { setError("Could not save that change."); void load(); }
  }
  async function remove(c: Item) {
    if (confirm !== c.id) { setConfirm(c.id); return; }
    setConfirm("");
    try { await api.del(`/api/certificates/${c.id}`); setItems((l) => l && l.filter((x) => x.id !== c.id)); } catch { setError("Could not withdraw the certificate."); }
  }
  const copy = async (c: Item) => { await Clipboard.setStringAsync(`${API_URL}/c/${c.code}`); setCopied(c.id); setTimeout(() => setCopied(""), 1800); };
  const btn = { flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "center" as const, gap: 6, borderWidth: 1, borderColor: t.line2, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14 };
  return (
    <Page onRefresh={load} title="Certificates" account>
      <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24, marginTop: -4 }}>Timestamped records that tie each creation to you, a supporting proof of origin for your work.</Text>
      {error ? <Text style={{ color: t.danger, fontSize: 14 }}>{error}</Text> : null}
      {items === null ? <Text style={{ color: t.muted }}>Loading…</Text> : items.length === 0 ? (
        <View style={{ alignItems: "center", gap: 10, paddingVertical: 56, paddingHorizontal: 20, borderWidth: 1, borderColor: t.line2, borderRadius: 28, backgroundColor: t.card }}>
          <Award size={42} strokeWidth={1.4} color={t.muted2} />
          <Text style={{ color: t.fg, fontSize: 20, fontWeight: "600", marginTop: 10 }}>No certificates yet</Text>
          <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22, textAlign: "center" }}>Open a finished image or video in your <Text onPress={() => router.push("/library")} style={{ color: t.fg, textDecorationLine: "underline" }}>Library</Text>, or a take in Audio Studio, and choose Certificate.</Text>
        </View>
      ) : items.map((c) => (
        <View key={c.id} style={{ gap: 14, padding: 14, borderWidth: 1, borderColor: t.line, borderRadius: 14, backgroundColor: t.card }}>
          <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
            <View style={{ width: 56, height: 56, borderRadius: 10, overflow: "hidden", backgroundColor: t.input, borderWidth: t.edge, borderColor: t.line, alignItems: "center", justifyContent: "center" }}>
              {c.kind === "image" ? <Image source={{ uri: `${API_URL}/api/generations/${c.sourceId}/thumb` }} style={{ width: "100%", height: "100%" }} /> : c.kind === "video" ? <Film size={26} color={t.muted} /> : <Mic size={26} color={t.muted} />}
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text numberOfLines={1} style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>{c.title}</Text>
              <Text style={{ color: t.muted, fontSize: 13 }}>{c.code} · {c.facts.model ?? c.kind} · {new Date(c.issuedAt).toLocaleDateString(undefined, { dateStyle: "medium" })}</Text>
            </View>
          </View>
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Text style={{ color: t.fg2, fontSize: 13, flex: 1 }}>Show the {c.kind === "audio" ? "script" : "prompt"} publicly</Text><Switch value={c.showPrompt} onValueChange={(v) => patch(c, { showPrompt: v })} trackColor={{ true: t.accent }} /></View>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Text style={{ color: t.fg2, fontSize: 13, flex: 1 }}>Show the {c.kind === "image" ? "picture" : c.kind === "video" ? "video" : "sound"} publicly</Text><Switch value={c.showMedia} onValueChange={(v) => patch(c, { showMedia: v })} trackColor={{ true: t.accent }} /></View>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Pressable onPress={() => Linking.openURL(`${API_URL}/c/${c.code}`)} style={btn}><ExternalLink size={15} color={t.fg} /><Text style={{ color: t.fg, fontSize: 13, fontWeight: "500" }}>Open</Text></Pressable>
            <Pressable onPress={() => copy(c)} style={btn}>{copied === c.id ? <Check size={15} color={t.fg} /> : <Copy size={15} color={t.fg} />}<Text style={{ color: t.fg, fontSize: 13, fontWeight: "500" }}>{copied === c.id ? "Copied" : "Copy link"}</Text></Pressable>
            <Pressable onPress={() => remove(c)} style={[btn, confirm === c.id && { borderColor: t.danger }]}><Trash2 size={15} color={confirm === c.id ? t.danger : t.fg} /><Text style={{ color: confirm === c.id ? t.danger : t.fg, fontSize: 13, fontWeight: "500" }}>{confirm === c.id ? "Tap again to withdraw" : "Withdraw"}</Text></Pressable>
          </View>
        </View>
      ))}
    </Page>
  );
}
