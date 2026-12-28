import { ArrowRight, Box, Clapperboard, Plus, User } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { IngredientsPanel } from "@/components/IngredientsPanel";
import { useRouter } from "expo-router";
import { Page } from "@/components/Shell";
import { useTheme } from "@/theme";

type Kind = "character" | "product" | "scene";
const KINDS = [
  { id: "character", title: "Character", line: "A person or spokesperson to anchor your content.", icon: User },
  { id: "product", title: "Product", line: "Your product, locked in so it looks the same in every shot.", icon: Box },
  { id: "scene", title: "Scene", line: "The setting or environment your content takes place in.", icon: Clapperboard },
] as const;

// Copied from the web's IngredientsView: three cards that open the add dialog, a Continue to Create button, Add ingredient and the list
// (each picture with its name, its details and a delete button).
export default function Ingredients() {
  const t = useTheme();
    const router = useRouter();
  const [dialog, setDialog] = useState<Kind | null>(null);
  const opened = useCallback(() => setDialog(null), []);

  const [round, setRound] = useState(0); // goes up when the screen is pulled down, so the lists inside are read again
  return (
    <Page onRefresh={() => setRound((n) => n + 1)} title="Ingredients">
      <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22, marginTop: -4 }}>The building blocks of your project. Set them once and reuse them in every generation so your content stays consistent.</Text>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <Pressable onPress={() => setDialog("character")} style={{ minHeight: 46, borderRadius: 999, backgroundColor: t.accent, paddingHorizontal: 24, flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Plus size={17} color={t.onAccent} /><Text style={{ color: t.onAccent, fontSize: 14, fontWeight: "500" }}>Add ingredient</Text>
        </Pressable>
        <Pressable onPress={() => router.navigate("/image")} style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 10, paddingHorizontal: 22, borderWidth: 1, borderColor: t.line2, borderRadius: 999 }}>
        <Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>Continue to Create</Text><ArrowRight size={17} color={t.fg} />
      </Pressable>
      </View>
      <View style={{ gap: 18, marginTop: 12 }}>
        {KINDS.map((k) => {
          const I = k.icon;
          return (
            <Pressable key={k.id} onPress={() => setDialog(k.id)} style={{ alignItems: "center", gap: 8, minHeight: 250, paddingTop: 28, paddingHorizontal: 20, paddingBottom: 24, borderWidth: 1, borderColor: t.line2, borderRadius: 28, backgroundColor: t.card }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, borderWidth: 1, borderColor: t.line2, backgroundColor: t.input, alignItems: "center", justifyContent: "center", marginBottom: 8 }}><I size={20} color={t.fg} /></View>
              <Text style={{ color: t.fg, fontSize: 18, fontWeight: "600" }}>{k.title}</Text>
              <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22, textAlign: "center", maxWidth: 240 }}>{k.line}</Text>
            </Pressable>
          );
        })}
      </View>
      <IngredientsPanel round={round} openWith={dialog} onOpened={opened} replaceAdd={null} empty={{ title: "No ingredients yet", copy: "Add a character, product or scene picture above and it will show up here." }} />
    </Page>
  );
}
