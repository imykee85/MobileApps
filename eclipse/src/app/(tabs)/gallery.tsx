import { ImageIcon, Trash2 } from "lucide-react-native";
import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { Page } from "@/components/Shell";
import { RenderGrid } from "@/components/Grid";
import { Spinner } from "@/components/kit";
import { useRenders } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { useTheme } from "@/theme";

// Copied from the web's GalleryView: this project's renders, newest first, with a "Recently deleted" link and a card-less empty state.
export default function Gallery() {
  const t = useTheme();
  const router = useRouter();
  const { current } = useSession();
  const { items, loading, error, reload } = useRenders({ projectId: current?.id, limit: 100, enabled: !!current });
  return (
    <Page title="Gallery">
      <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24, marginTop: -4 }}>Everything you have generated in this project, newest first.</Text>
      {current ? (
        <Pressable onPress={() => router.navigate({ pathname: "/", params: { bin: "images", project: current.id } } as never)} style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", marginTop: -2 }}>
          <Trash2 size={14} color={t.muted} /><Text style={{ color: t.muted, fontSize: 14 }}>Recently deleted</Text>
        </Pressable>
      ) : null}
      {loading ? <Spinner /> : error ? <Text style={{ color: t.muted, fontSize: 15 }}>{error}</Text> : !items.length ? (
        <View style={{ alignItems: "center", gap: 10, marginTop: 6, paddingVertical: 56, paddingHorizontal: 20, borderWidth: 1, borderColor: t.line2, borderRadius: 28, backgroundColor: t.card }}>
          <ImageIcon size={46} strokeWidth={1.4} color={t.muted2} />
          <Text style={{ color: t.fg, fontSize: 20, fontWeight: "600", marginTop: 10, textAlign: "center" }}>Nothing here yet</Text>
          <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22, textAlign: "center", marginBottom: 6 }}>Images and videos you generate in this project appear here. Renders from all projects are in the Library.</Text>
        </View>
      ) : <RenderGrid items={items} onChanged={reload} />}
    </Page>
  );
}
