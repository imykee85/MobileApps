import { ImageIcon, Trash2 } from "lucide-react-native";
import { useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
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
  // Like the web (thumbnails load as you scroll), twenty-four pictures at first and the next twenty-four when you near the end: opening with a hundred tiles at once sent a hundred
  // picture requests in one second and the server's request limit answered 429.
  const [limit, setLimit] = useState(24);
  const last = useRef(0);
  const { items, loading, error, reload } = useRenders({ projectId: current?.id, limit, enabled: !!current });
  const onWindow = useCallback((_top: number, bottom: number, contentH: number) => {
    if (contentH > 0 && bottom > contentH - 600 && Date.now() - last.current > 800) { last.current = Date.now(); setLimit((l) => (items.length >= l && l < 500 ? l + 24 : l)); }
  }, [items.length]);
  return (
    <Page title="Gallery" onScrollWindow={onWindow}>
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
