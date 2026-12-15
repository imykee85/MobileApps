import { ArrowRight, Box, Clapperboard, Plus, Trash2, User } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { Alert } from "@/components/AppAlert";
import { IngredientDialog } from "@/components/IngredientDialog";
import { useRouter } from "expo-router";
import { Page } from "@/components/Shell";
import { Spinner, Tile } from "@/components/kit";
import { errText, useApi } from "@/lib/api";
import { vw } from "@/lib/scale";
import { useTheme } from "@/theme";

type Up = { id: string; name: string; imageUrl: string; kind: string; width?: number | null; height?: number | null; sizeBytes?: number | null };
type Kind = "character" | "product" | "scene";
const LABEL: Record<Kind, string> = { character: "Character", product: "Product", scene: "Scene" };
const KINDS = [
  { id: "character", title: "Character", line: "A person or spokesperson to anchor your content.", icon: User },
  { id: "product", title: "Product", line: "Your product, locked in so it looks the same in every shot.", icon: Box },
  { id: "scene", title: "Scene", line: "The setting or environment your content takes place in.", icon: Clapperboard },
] as const;
const size = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const PAD = 16, GAP = 12;
const cardWidth = () => (vw() - PAD * 2 - GAP) / 2;

// Copied from the web's IngredientsView: three cards that open the add dialog, a Continue to Create button, Add ingredient and the list
// (each picture with its name, its details and a delete button).
export default function Ingredients() {
  const t = useTheme();
  const api = useApi();
  const router = useRouter();
  const [items, setItems] = useState<Up[] | null>(null);
  const [msg, setMsg] = useState("");
  const [dialog, setDialog] = useState<Kind | null>(null);
  const load = useCallback(() => api.get<{ items: Up[] }>("/api/uploads?kind=ingredients").then((r) => setItems(r.items ?? [])).catch(() => setItems([])), [api]);
  useEffect(() => { load(); }, [load]);
  const cw = cardWidth();

  function remove(u: Up) {
    Alert.alert(`Delete “${u.name}” for good?`, "This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: async () => {
        try { await api.del(`/api/uploads/${u.id}`); load(); } catch (e) { setMsg(errText(e)); }
      } },
    ]);
  }

  return (
    <Page title="Ingredients">
      <Text style={{ color: t.muted, fontSize: 17, lineHeight: 24, marginTop: -4 }}>The building blocks of your project. Set them once and reuse them in every generation so your content stays consistent.</Text>
      <Pressable onPress={() => router.navigate("/image")} style={{ alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 10, paddingHorizontal: 22, borderWidth: 1, borderColor: t.line2, borderRadius: 999 }}>
        <Text style={{ color: t.fg, fontSize: 17, fontWeight: "500" }}>Continue to Create</Text><ArrowRight size={17} color={t.fg} />
      </Pressable>
      <View style={{ gap: 18, marginTop: 12 }}>
        {KINDS.map((k) => {
          const I = k.icon;
          return (
            <Pressable key={k.id} onPress={() => setDialog(k.id)} style={{ alignItems: "center", gap: 8, minHeight: 250, paddingTop: 28, paddingHorizontal: 20, paddingBottom: 24, borderWidth: 1, borderColor: t.line2, borderRadius: 28, backgroundColor: t.card }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, borderWidth: 1, borderColor: t.line2, backgroundColor: t.input, alignItems: "center", justifyContent: "center", marginBottom: 8 }}><I size={20} color={t.fg} /></View>
              <Text style={{ color: t.fg, fontSize: 22, fontWeight: "700", letterSpacing: -0.4 }}>{k.title}</Text>
              <Text style={{ color: t.muted, fontSize: 17, lineHeight: 24, textAlign: "center", maxWidth: 240 }}>{k.line}</Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable onPress={() => setDialog("character")} style={{ alignSelf: "flex-start", minHeight: 46, borderRadius: 999, backgroundColor: t.accent, paddingHorizontal: 24, flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Plus size={17} color={t.onAccent} /><Text style={{ color: t.onAccent, fontSize: 17, fontWeight: "500" }}>Add ingredient</Text>
      </Pressable>
      {msg ? <Text style={{ color: t.danger, fontSize: 15 }}>{msg}</Text> : null}
      {items === null ? <Spinner /> : items.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16, columnGap: GAP }}>
          {items.map((u) => (
            <View key={u.id} style={{ width: cw, gap: 6 }}>
              <Tile size={cw} uri={u.imageUrl} thumb={{ type: "upload", id: u.id }} />
              <Pressable accessibilityLabel={`Delete ${u.name}`} onPress={() => remove(u)} style={{ position: "absolute", top: 6, right: 6, width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(0,0,0,.62)", alignItems: "center", justifyContent: "center" }}>
                <Trash2 size={18} color="#fff" />
              </Pressable>
              <Text style={{ color: t.fg, fontSize: 17, fontWeight: "600" }} numberOfLines={1}>{u.name}</Text>
              <Text style={{ color: t.muted, fontSize: 13, lineHeight: 18 }} numberOfLines={2}>{[LABEL[u.kind as Kind] ?? "Ingredient", u.width && u.height ? `${u.width}×${u.height}` : null, u.sizeBytes ? size(u.sizeBytes) : null].filter(Boolean).join(" · ")}</Text>
            </View>
          ))}
        </View>
      ) : (
        <View style={{ alignItems: "center", gap: 10, marginTop: 24 }}>
          <Text style={{ color: t.fg, fontSize: 22, fontWeight: "700", textAlign: "center" }}>No ingredients yet</Text>
          <Text style={{ color: t.muted, fontSize: 17, lineHeight: 24, textAlign: "center" }}>Add a character, product or scene picture above and it will show up here.</Text>
        </View>
      )}
      <IngredientDialog open={!!dialog} initial={dialog ?? "character"} onClose={() => setDialog(null)} onDone={() => load()} />
    </Page>
  );
}
