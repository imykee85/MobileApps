import { Play } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Text } from "@/components/AppText";
import { vw } from "@/lib/scale";
import { RenderDetails } from "@/components/RenderDetails";
import { Tile } from "@/components/kit";
import type { Render } from "@/lib/types";
import { useTheme } from "@/theme";

const COLS = 4, GAP = 6, PAD = 16;
export const gridSize = () => (vw() - PAD * 2 - GAP * (COLS - 1)) / COLS;

const fmtSize = (n?: number | null) => (!n ? null : n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const fmtSecs = (s?: number | null) => (s == null ? null : s >= 60 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : `${Math.round(s)} s`);

// Laid out like the Assets screen: four to a line, each tile with its name (the prompt) and a line of facts under it ("Picture · 1024×1024 · 2.1 MB"). Tapping a tile opens its details.
export function RenderGrid({ items, onChanged }: { items: Render[]; onChanged?: () => void }) {
  const t = useTheme();
  const [open, setOpen] = useState<Render | null>(null);
  const [W, setW] = useState(0);
  const size = W ? Math.floor((W - GAP * (COLS - 1)) / COLS) : gridSize();
  return (
    <>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: "row", flexWrap: "wrap", columnGap: GAP, rowGap: 14 }}>
        {items.map((r) => (
          <View key={r.id} style={{ width: size }}>
            <Tile size={size} thumb={r.kind === "image" ? { type: "render", id: r.id } : undefined} uri={r.kind === "image" && r.status === "completed" ? r.imageUrl : null} onPress={() => setOpen(r)}
              badge={r.kind === "video" && r.status === "completed" ? <View style={{ position: "absolute", right: 5, bottom: 5, backgroundColor: "rgba(0,0,0,.6)", borderRadius: 10, padding: 4 }}><Play size={12} color="#fff" /></View> : undefined}>
              {r.status === "pending" ? <ActivityIndicator color={t.accent} /> : r.kind === "video" ? <Play size={20} color={t.muted} /> : null}
            </Tile>
            <Text numberOfLines={1} style={{ color: t.fg, fontSize: 13, fontWeight: "600", marginTop: 6 }}>{r.prompt || (r.kind === "video" ? "Video" : "Picture")}</Text>
            <Text numberOfLines={1} style={{ color: t.muted, fontSize: 12, marginTop: 2 }}>{[r.kind === "video" ? "Video" : "Picture", r.kind === "video" ? fmtSecs(r.durationSec) : r.width && r.height ? `${r.width}×${r.height}` : null, fmtSize(r.sizeBytes)].filter(Boolean).join(" · ")}</Text>
          </View>
        ))}
      </View>
      <RenderDetails item={open} onClose={() => setOpen(null)} onChanged={onChanged} />
    </>
  );
}
