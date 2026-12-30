// Soul ID, as on the website (SoulIdDialog.tsx): pick a character you trained for this Soul model (or None), set how closely to follow it (10 to 100%,
// in 5% steps), or train a new one from 5 to 30 of your pictures. Training and removing use the same /api/soul-ids routes as the website.
import { Check, Plus, Trash2 } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { Sheet, Spinner, Tile } from "@/components/kit";
import { Alert } from "@/components/AppAlert";
import { errText, useApi } from "@/lib/api";
import { useTheme } from "@/theme";

export type SoulVersion = "v1" | "v2" | "cinema";
export type SoulItem = { id: string; name: string; modelVersion: string; status: string; error: string | null; imageCount: number; thumb: { type: "upload" | "render"; id: string } | null };
export const SOUL_LABEL: Record<SoulVersion, string> = { v1: "Soul", v2: "Soul 2", cinema: "Soul Cinema" };
type Pic = { type: "upload" | "render"; id: string; url: string; label: string };

export function SoulIdSheet({ open, version, selected, strength, onPick, onStrength, onClose }: {
  open: boolean; version: SoulVersion; selected: string | null; strength: number;
  onPick: (id: string | null, name?: string) => void; onStrength: (v: number) => void; onClose: () => void;
}) {
  const t = useTheme();
  const api = useApi();
  const [items, setItems] = useState<SoulItem[] | null>(null);
  const [error, setError] = useState("");
  const [training, setTraining] = useState(false);
  const [name, setName] = useState("");
  const [pics, setPics] = useState<Pic[]>([]);
  const [pool, setPool] = useState<Pic[]>([]);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api.get<{ items: SoulItem[] }>("/api/soul-ids").then((r) => setItems(r.items ?? [])).catch((e) => { setError(errText(e)); setItems([]); }), [api]);
  useEffect(() => { if (open) { setError(""); setTraining(false); void load(); } }, [open, load]);
  // Pictures to choose from when training: your uploads and finished images.
  useEffect(() => {
    if (!open || !training) return;
    api.get<{ items: { id: string; imageUrl: string; name: string }[] }>("/api/uploads").then((r) => setPool((r.items ?? []).filter((u) => u.imageUrl).map((u) => ({ type: "upload" as const, id: u.id, url: u.imageUrl, label: u.name })))).catch(() => {});
  }, [open, training, api]);
  useEffect(() => { if (!items?.some((i) => i.status === "pending") || !open) return; const k = setTimeout(load, 15000); return () => clearTimeout(k); }, [items, load, open]);

  const mine = (items ?? []).filter((i) => i.modelVersion === version);
  const togglePic = (p: Pic) => setPics((l) => (l.some((x) => x.id === p.id) ? l.filter((x) => x.id !== p.id) : l.length >= 30 ? l : [...l, p]));
  async function train() {
    if (busy || !name.trim() || pics.length < 5) return;
    setBusy(true); setError("");
    try {
      await api.post("/api/soul-ids", { name: name.trim(), version, pictures: pics.map((p) => ({ type: p.type, id: p.id })) });
      setTraining(false); setName(""); setPics([]); await load();
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }
  function remove(i: SoulItem) {
    Alert.alert(`Remove “${i.name}”?`, "Its training is deleted. This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: async () => {
        try { await api.del(`/api/soul-ids/${i.id}`); if (selected === i.id) onPick(null); await load(); } catch (e) { setError(errText(e)); }
      } },
    ]);
  }
  const pct = Math.round(strength * 100);
  return (
    <Sheet open={open} onClose={onClose} title="Soul ID" tall>
      <Text style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>{`A character trained from your own pictures, kept the same in every ${SOUL_LABEL[version]} image.`}</Text>
      {error ? <Text style={{ color: t.danger, fontSize: 15 }}>{error}</Text> : null}
      {!training ? (
        <>
          {items === null ? <Spinner /> : null}
          {items !== null ? (
            <View style={{ gap: 8 }}>
              <Pressable accessibilityRole="menuitem" onPress={() => { onPick(null); onClose(); }} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}>
                <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.input, borderWidth: t.edge, borderColor: t.line }} />
                <Text style={{ flex: 1, color: t.fg, fontSize: 17, fontWeight: "600" }}>None</Text>
                {!selected ? <Check size={18} color={t.fg} /> : null}
              </Pressable>
              {mine.map((i) => {
                const done = i.status === "completed";
                return (
                  <View key={i.id} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Pressable accessibilityRole="menuitem" disabled={!done} onPress={() => { onPick(i.id, i.name); onClose(); }} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: selected === i.id ? t.accent : t.line2, backgroundColor: t.card, opacity: done ? 1 : 0.6 }}>
                      {i.thumb ? <Tile size={40} thumb={i.thumb} uri={null} /> : <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.input, borderWidth: t.edge, borderColor: t.line }} />}
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: t.fg, fontSize: 17, fontWeight: "600" }} numberOfLines={1}>{i.name}</Text>
                        <Text style={{ color: t.muted, fontSize: 13 }}>{done ? `${i.imageCount} pictures` : i.status === "pending" ? "Training…" : i.error ?? "Training failed"}</Text>
                      </View>
                      {selected === i.id ? <Check size={18} color={t.fg} /> : null}
                    </Pressable>
                    <Pressable accessibilityLabel={`Remove ${i.name}`} onPress={() => remove(i)} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Trash2 size={18} color={t.danger} /></Pressable>
                  </View>
                );
              })}
            </View>
          ) : null}
          {selected ? (
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <Text style={{ color: t.fg, fontSize: 17 }}>{`How closely to follow it ${pct}%`}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Pressable accessibilityLabel="Less" onPress={() => onStrength(Math.max(0.1, Math.round((strength - 0.05) * 100) / 100))} style={{ width: 44, height: 44, borderRadius: 999, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 20 }}>−</Text></Pressable>
                <Pressable accessibilityLabel="More" onPress={() => onStrength(Math.min(1, Math.round((strength + 0.05) * 100) / 100))} style={{ width: 44, height: 44, borderRadius: 999, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 20 }}>+</Text></Pressable>
              </View>
            </View>
          ) : null}
          <Pressable accessibilityRole="button" onPress={() => { setName(""); setPics([]); setTraining(true); }} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 46, borderRadius: 999, borderWidth: 1, borderColor: t.line2 }}>
            <Plus size={16} color={t.fg} /><Text style={{ color: t.fg, fontSize: 17, fontWeight: "500" }}>Train a new Soul ID</Text>
          </Pressable>
        </>
      ) : (
        <>
          <View style={{ gap: 6 }}>
            <Text style={{ color: t.muted, fontSize: 15 }}>Name</Text>
            <TextInput value={name} onChangeText={setName} maxLength={100} placeholder="For example Maya" placeholderTextColor={t.placeholder} style={{ height: 46, paddingHorizontal: 16, borderWidth: 1, borderColor: t.line2, borderRadius: 14, backgroundColor: t.input, color: t.fg, fontSize: 17 }} />
          </View>
          <Text style={{ color: t.muted, fontSize: 15 }}>{`${pics.length} of 5 to 30 chosen. Clear pictures of the same person: different angles and light, face visible, nobody else in them.`}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {pool.slice(0, 60).map((p) => {
              const on = pics.some((x) => x.id === p.id);
              return (
                <Pressable key={p.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => togglePic(p)}>
                  <Tile size={92} uri={p.url} badge={on ? <View style={{ position: "absolute", right: 4, top: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}><Check size={13} color={t.onAccent} /></View> : undefined} />
                </Pressable>
              );
            })}
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable onPress={() => setTraining(false)} style={{ flex: 1, minHeight: 46, borderRadius: 999, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 17 }}>Back</Text></Pressable>
            <Pressable onPress={train} disabled={busy || !name.trim() || pics.length < 5} style={{ flex: 1, minHeight: 46, borderRadius: 999, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", opacity: busy || !name.trim() || pics.length < 5 ? 0.45 : 1 }}>
              <Text style={{ color: t.onAccent, fontSize: 17, fontWeight: "600" }}>{busy ? "Training…" : `Train for ${SOUL_LABEL[version]}`}</Text>
            </Pressable>
          </View>
        </>
      )}
    </Sheet>
  );
}
