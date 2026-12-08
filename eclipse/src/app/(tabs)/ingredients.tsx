import { Box, Building2, User } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { useRouter } from "expo-router";
import { Page } from "@/components/Shell";
import { Card, Muted, Spinner, Tile } from "@/components/kit";
import { errText, useApi } from "@/lib/api";
import { usePickPicture } from "@/lib/pick-upload";
import { useSession } from "@/lib/session";
import { useTheme } from "@/theme";

type Up = { id: string; name: string; imageUrl: string; kind: string };
const KINDS = [
  { id: "character", title: "Character", line: "A person or spokesperson to anchor your content.", icon: User },
  { id: "product", title: "Product", line: "Your product, locked in so it looks the same in every shot.", icon: Box },
  { id: "scene", title: "Scene", line: "The setting or environment your content takes place in.", icon: Building2 },
] as const;

// The building blocks of a project: set once, reused in every generation.
export default function Ingredients() {
  const t = useTheme();
  const api = useApi();
  const pick = usePickPicture();
  const router = useRouter();
  const { current } = useSession();
  const [items, setItems] = useState<Up[] | null>(null);
  const [msg, setMsg] = useState("");
  const load = useCallback(() => api.get<{ items: Up[] }>("/api/uploads?kind=ingredients").then((r) => setItems(r.items ?? [])).catch(() => setItems([])), [api]);
  useEffect(() => { load(); }, [load]);
  async function add(kind: "character" | "product" | "scene") {
    setMsg("");
    try { await pick(current?.id, kind); load(); } catch (e) { setMsg(errText(e)); }
  }
  return (
    <Page title="Ingredients">
      <Muted>The building blocks of your project. Set them once and reuse them in every generation so your content stays consistent.</Muted>
      {items === null ? <Spinner /> : KINDS.map((k) => {
        const mine = items.filter((i) => i.kind === k.id);
        const I = k.icon;
        return (
          <Card key={k.id} style={{ gap: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: t.hover, alignItems: "center", justifyContent: "center" }}><I size={22} color={t.fg} /></View>
              <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontSize: 18, fontWeight: "700" }}>{k.title}</Text><Muted>{k.line}</Muted></View>
            </View>
            {mine.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{mine.map((m) => <Tile key={m.id} size={72} uri={m.imageUrl} />)}</View> : null}
            <Pressable onPress={() => add(k.id)} style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 22, minHeight: 42, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.fg, fontWeight: "600" }}>Add {k.title.toLowerCase()}</Text></Pressable>
          </Card>
        );
      })}
      {msg ? <Text style={{ color: t.danger }}>{msg}</Text> : null}
      <Pressable onPress={() => router.navigate("/image")} style={{ borderRadius: 22, backgroundColor: t.accent, minHeight: 48, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.onAccent, fontWeight: "600", fontSize: 16 }}>Continue to Create</Text></Pressable>
    </Page>
  );
}
