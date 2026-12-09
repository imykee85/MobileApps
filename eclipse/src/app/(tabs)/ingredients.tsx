import { ArrowRight, Box, Clapperboard, Plus, User } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { useRouter } from "expo-router";
import { Page } from "@/components/Shell";
import { Row, Sheet, Spinner, Tile } from "@/components/kit";
import { errText, useApi } from "@/lib/api";
import { usePickPicture } from "@/lib/pick-upload";
import { useSession } from "@/lib/session";
import { useTheme } from "@/theme";

type Up = { id: string; name: string; imageUrl: string; kind: string };
type Kind = "character" | "product" | "scene";
const KINDS = [
  { id: "character", title: "Character", line: "A person or spokesperson to anchor your content.", icon: User },
  { id: "product", title: "Product", line: "Your product, locked in so it looks the same in every shot.", icon: Box },
  { id: "scene", title: "Scene", line: "The setting or environment your content takes place in.", icon: Clapperboard },
] as const;

// Copied from the web's IngredientsView: three cards that open the add picker, a Continue to Create button, Add ingredient and the list.
export default function Ingredients() {
  const t = useTheme();
  const api = useApi();
  const pick = usePickPicture();
  const router = useRouter();
  const { current } = useSession();
  const [items, setItems] = useState<Up[] | null>(null);
  const [msg, setMsg] = useState("");
  const [choose, setChoose] = useState(false);
  const load = useCallback(() => api.get<{ items: Up[] }>("/api/uploads?kind=ingredients").then((r) => setItems(r.items ?? [])).catch(() => setItems([])), [api]);
  useEffect(() => { load(); }, [load]);
  async function add(kind: Kind) {
    setMsg(""); setChoose(false);
    try { await pick(current?.id, kind); load(); } catch (e) { setMsg(errText(e)); }
  }
  return (
    <Page title="Ingredients">
      <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24, marginTop: -4 }}>The building blocks of your project. Set them once and reuse them in every generation so your content stays consistent.</Text>
      <Pressable onPress={() => router.navigate("/image")} style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 12, paddingHorizontal: 22, borderWidth: 1, borderColor: t.line2, borderRadius: 999 }}>
        <Text style={{ color: t.fg, fontSize: 15, fontWeight: "500" }}>Continue to Create</Text><ArrowRight size={15} color={t.fg} />
      </Pressable>
      <View style={{ gap: 18, marginTop: 12 }}>
        {KINDS.map((k) => {
          const I = k.icon;
          return (
            <Pressable key={k.id} onPress={() => add(k.id)} style={{ alignItems: "center", gap: 8, minHeight: 250, paddingTop: 28, paddingHorizontal: 20, paddingBottom: 24, borderWidth: 1, borderColor: t.line2, borderRadius: 28, backgroundColor: t.card }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, borderWidth: 1, borderColor: t.line2, backgroundColor: t.input, alignItems: "center", justifyContent: "center", marginBottom: 8 }}><I size={20} color={t.fg} /></View>
              <Text style={{ color: t.fg, fontSize: 22, fontWeight: "700", letterSpacing: -0.4 }}>{k.title}</Text>
              <Text style={{ color: t.muted, fontSize: 14, lineHeight: 21, textAlign: "center", maxWidth: 220 }}>{k.line}</Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable onPress={() => setChoose(true)} style={{ alignSelf: "flex-start", height: 46, borderRadius: 23, backgroundColor: t.accent, paddingHorizontal: 24, flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Plus size={16} color={t.onAccent} /><Text style={{ color: t.onAccent, fontSize: 15, fontWeight: "500" }}>Add ingredient</Text>
      </Pressable>
      {msg ? <Text style={{ color: t.danger }}>{msg}</Text> : null}
      {items === null ? <Spinner /> : items.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{items.map((m) => <Tile key={m.id} size={96} uri={m.imageUrl} />)}</View>
      ) : (
        <View style={{ alignItems: "center", gap: 10, marginTop: 24 }}>
          <Text style={{ color: t.fg, fontSize: 22, fontWeight: "700", textAlign: "center" }}>No ingredients yet</Text>
          <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22, textAlign: "center" }}>Add a character, product or scene picture above and it will show up here.</Text>
        </View>
      )}
      <Sheet open={choose} onClose={() => setChoose(false)} title="Add ingredient">
        {KINDS.map((k) => <Row key={k.id} label={k.title} sub={k.line} onPress={() => add(k.id)} />)}
      </Sheet>
    </Page>
  );
}
