import { Play } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { vw } from "@/lib/scale";
import { RenderDetails } from "@/components/RenderDetails";
import { Tile } from "@/components/kit";
import type { Render } from "@/lib/types";
import { useTheme } from "@/theme";

const COLS = 4, GAP = 6, PAD = 16;
export const gridSize = () => (vw() - PAD * 2 - GAP * (COLS - 1)) / COLS;

// Four to a line, like the web app's Library and Gallery on phones. Tapping a tile opens its details.
export function RenderGrid({ items, onChanged }: { items: Render[]; onChanged?: () => void }) {
  const t = useTheme();
  const [open, setOpen] = useState<Render | null>(null);
  const size = gridSize();
  return (
    <>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
        {items.map((r) => (
          <Tile key={r.id} size={size} thumb={r.kind === "image" ? { type: "render", id: r.id } : undefined} uri={r.kind === "image" && r.status === "completed" ? r.imageUrl : null} onPress={() => setOpen(r)}
            badge={r.kind === "video" && r.status === "completed" ? <View style={{ position: "absolute", right: 5, bottom: 5, backgroundColor: "rgba(0,0,0,.6)", borderRadius: 10, padding: 4 }}><Play size={12} color="#fff" /></View> : undefined}>
            {r.status === "pending" ? <ActivityIndicator color={t.accent} /> : r.kind === "video" ? <Play size={20} color={t.muted} /> : null}
          </Tile>
        ))}
      </View>
      <RenderDetails item={open} onClose={() => setOpen(null)} onChanged={onChanged} />
    </>
  );
}
