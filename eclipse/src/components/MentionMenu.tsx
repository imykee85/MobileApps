import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Music, Play } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/AppText";
import { useApi, useAuthHeaders } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { activeMention, applyMention } from "@/lib/mentions";
import { useTheme } from "@/theme";

type Tag = { id: string; name: string; kind: "upload" | "render" | "audio"; targetId: string };

/** While an @ is being typed in a prompt box: the person's named pictures, videos and sounds. A tap writes the name in; Generate attaches what it stands for. */
export function MentionMenu({ text, caret, onText }: { text: string; caret: number; onText: (t: string) => void }) {
  const t = useTheme();
  const api = useApi();
  const headers = useAuthHeaders();
  const router = useRouter();
  const [tags, setTags] = useState<Tag[] | null>(null);
  const at = activeMention(text, Math.min(caret, text.length));
  const open = !!at;
  useEffect(() => {
    if (!open) return;
    let live = true;
    api.get<{ tags?: Tag[] }>("/api/tags").then((r) => { if (live) setTags(r.tags ?? []); }).catch(() => { if (live) setTags((c) => c ?? []); });
    return () => { live = false; };
  }, [open, api]);
  if (!at || !tags) return null;
  const list = tags.filter((x) => x.name.startsWith(at.query)).slice(0, 12);
  if (tags.length && !list.length) return null;
  return (
    <View accessibilityLabel="Your names" style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 14, backgroundColor: t.card, marginBottom: 8, overflow: "hidden" }}>
      {!tags.length ? (
        <Pressable onPress={() => router.navigate("/assets")} style={{ padding: 12 }}><Text style={{ color: t.muted, fontSize: 14 }}>Nothing is named yet. Tap + @name on a picture in Assets or Gallery.</Text></Pressable>
      ) : (
        <ScrollView keyboardShouldPersistTaps="always" style={{ maxHeight: 200 }}>
          {list.map((x) => (
            <Pressable key={x.id} accessibilityLabel={`Use @${x.name}`} onPress={() => onText(applyMention(text, Math.min(caret, text.length), x.name).text)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 10, paddingVertical: 7, backgroundColor: pressed ? t.active : "transparent" })}>
              <View style={{ width: 34, height: 34, borderRadius: 8, overflow: "hidden", borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}>
                {x.kind === "audio" ? <Music size={15} color={t.muted} /> : x.kind === "render" ? <Play size={13} color={t.muted} /> : null}
                {x.kind !== "audio" ? <Image source={{ uri: `${API_URL}/api/${x.kind === "upload" ? "uploads" : "generations"}/${x.targetId}/thumb`, headers }} style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }} contentFit="cover" cachePolicy="disk" /> : null}
              </View>
              <Text style={{ color: t.fg, fontSize: 15, fontWeight: "500" }}>@{x.name}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}
