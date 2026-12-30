import { Plus, Trash2 } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { Alert } from "@/components/AppAlert";
import { IngredientDialog } from "@/components/IngredientDialog";
import { Spinner, Tile } from "@/components/kit";
import { errText, useApi } from "@/lib/api";
import { vw } from "@/lib/scale";
import { useTheme } from "@/theme";

type Up = { id: string; name: string; imageUrl: string; kind: string; width?: number | null; height?: number | null; sizeBytes?: number | null };
export type IngKind = "character" | "product" | "scene";
const LABEL: Record<IngKind, string> = { character: "Character", product: "Product", scene: "Scene" };
const size = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const PAD = 16, GAP = 12;

// The web's UploadPanel for ingredients (used by Ingredients and the Library's Ingredients tab): the Add ingredient button and dialog, the grid of pictures with their name,
// details and delete button, or the empty message.
// `replaceAdd` puts something else where the Add ingredient button sits (the Ingredients page has that button at the top instead).
export function IngredientsPanel({ round = 0, role = "all", empty, openWith, onOpened, sidePadding = 0, replaceAdd }: { /** Goes up when the screen is pulled down. */ round?: number; role?: IngKind | "all"; empty: { title: string; copy: string }; openWith?: IngKind | null; onOpened?: () => void; sidePadding?: number; replaceAdd?: React.ReactNode }) {
  const t = useTheme();
  const api = useApi();
  const [items, setItems] = useState<Up[] | null>(null);
  const [msg, setMsg] = useState("");
  const [dialog, setDialog] = useState<IngKind | null>(null);
  const load = useCallback(() => api.get<{ items: Up[] }>("/api/uploads?kind=ingredients").then((r) => setItems(r.items ?? [])).catch(() => setItems([])), [api]);
  useEffect(() => { load(); }, [load, round]);
  useEffect(() => { if (openWith) { setDialog(openWith); onOpened?.(); } }, [openWith, onOpened]);
  const cw = (vw() - sidePadding * 2 - (sidePadding ? 0 : PAD * 2) - GAP) / 2;
  const rows = (items ?? []).filter((u) => role === "all" || u.kind === role);

  function remove(u: Up) {
    Alert.alert(`Delete “${u.name}” for good?`, "This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: async () => {
        try { await api.del(`/api/uploads/${u.id}`); load(); } catch (e) { setMsg(errText(e)); }
      } },
    ]);
  }

  return (
    <View style={{ gap: 16 }}>
      {replaceAdd !== undefined ? replaceAdd : (
        <Pressable onPress={() => setDialog("character")} style={{ alignSelf: "flex-start", minHeight: 46, borderRadius: 999, backgroundColor: t.accent, paddingHorizontal: 24, flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Plus size={17} color={t.onAccent} /><Text style={{ color: t.onAccent, fontSize: 14, fontWeight: "500" }}>Add ingredient</Text>
        </Pressable>
      )}
      {msg ? <Text style={{ color: t.danger, fontSize: 15 }}>{msg}</Text> : null}
      {items === null ? <Spinner /> : rows.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16, columnGap: GAP }}>
          {rows.map((u) => (
            <View key={u.id} style={{ width: cw, gap: 6 }}>
              <Tile size={cw} uri={u.imageUrl} thumb={{ type: "upload", id: u.id }} />
              <Pressable accessibilityLabel={`Delete ${u.name}`} onPress={() => remove(u)} style={{ position: "absolute", top: 6, right: 6, width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(0,0,0,.62)", alignItems: "center", justifyContent: "center" }}>
                <Trash2 size={18} color="#fff" />
              </Pressable>
              <Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }} numberOfLines={1}>{u.name}</Text>
              <Text style={{ color: t.muted, fontSize: 13, lineHeight: 18 }} numberOfLines={2}>{[LABEL[u.kind as IngKind] ?? "Ingredient", u.width && u.height ? `${u.width}×${u.height}` : null, u.sizeBytes ? size(u.sizeBytes) : null].filter(Boolean).join(" · ")}</Text>
            </View>
          ))}
        </View>
      ) : (
        <View style={{ alignItems: "center", gap: 10, marginTop: 8 }}>
          <Text style={{ color: t.fg, fontSize: 18, fontWeight: "600", textAlign: "center" }}>{empty.title}</Text>
          <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22, textAlign: "center" }}>{empty.copy}</Text>
        </View>
      )}
      <IngredientDialog open={!!dialog} initial={dialog ?? "character"} onClose={() => setDialog(null)} onDone={() => load()} />
    </View>
  );
}
