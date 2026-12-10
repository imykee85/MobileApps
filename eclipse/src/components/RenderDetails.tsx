// A finished picture or video: the media, its facts, and Copy prompt / Share / Delete. Used by the studios, Gallery and Library.
import * as Clipboard from "expo-clipboard";
import { useEvent } from "expo";
import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { Copy, Share2, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { Share, View } from "react-native";
import { Text } from "@/components/AppText";
import { Chip, Muted, Sheet } from "@/components/kit";
import { errText, useApi } from "@/lib/api";
import type { Render } from "@/lib/types";
import { useTheme } from "@/theme";

function Video({ uri, ratio }: { uri: string; ratio: number }) {
  const player = useVideoPlayer(uri, (p) => { p.loop = true; });
  useEvent(player, "playingChange", { isPlaying: player.playing });
  return <VideoView player={player} style={{ width: "100%", aspectRatio: ratio, borderRadius: 14, backgroundColor: "#000" }} nativeControls contentFit="contain" />;
}

export const ratioOf = (r: Pick<Render, "width" | "height" | "aspectRatio">) => {
  if (r.width && r.height) return r.width / r.height;
  const m = r.aspectRatio?.match(/^(\d+):(\d+)$/);
  return m ? Number(m[1]) / Number(m[2]) : 1;
};

export function RenderDetails({ item, onClose, onChanged }: { item: Render | null; onClose: () => void; onChanged?: () => void }) {
  const t = useTheme();
  const api = useApi();
  const [note, setNote] = useState("");
  async function share() {
    if (!item) return;
    try { const r = await api.post<{ url: string }>(`/api/generations/${item.id}/share`); await Share.share({ message: r.url, url: r.url }); } catch (e) { setNote(errText(e)); }
  }
  async function del() {
    if (!item) return;
    try { await api.patch(`/api/generations/${item.id}`, { action: "trash" }); onClose(); onChanged?.(); } catch (e) { setNote(errText(e)); }
  }
  const facts = item ? [
    item.modelLabel && ["Model", item.modelLabel], item.aspectRatio && ["Aspect ratio", item.aspectRatio], item.resolution && ["Resolution", item.resolution],
    item.durationSec && ["Length", `${item.durationSec} s`], item.width && item.height && ["Size", `${item.width} x ${item.height}`], ["Created", new Date(item.createdAt).toLocaleString()],
  ].filter(Boolean) as string[][] : [];
  return (
    <Sheet open={!!item} onClose={onClose} tall>
      {item ? (
        <View style={{ gap: 14 }}>
          {item.status === "failed" ? <Muted>{item.error ?? "This one did not finish."}</Muted> :
            item.imageUrl ? (item.kind === "video" ? <Video uri={item.imageUrl} ratio={ratioOf(item)} /> : <Image source={{ uri: item.imageUrl }} style={{ width: "100%", aspectRatio: ratioOf(item), borderRadius: 14 }} contentFit="contain" />) : <Muted>Still being made...</Muted>}
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            <Chip label="Copy prompt" icon={<Copy size={15} color={t.fg} />} onPress={() => { Clipboard.setStringAsync(item.prompt); setNote("Prompt copied."); }} />
            <Chip label="Share" icon={<Share2 size={15} color={t.fg} />} onPress={share} />
            <Chip label="Delete" icon={<Trash2 size={15} color={t.danger} />} onPress={del} />
          </View>
          {note ? <Text style={{ color: t.muted }}>{note}</Text> : null}
          <View style={{ gap: 6 }}>
            {facts.map(([k, v]) => <View key={k} style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={{ color: t.muted }}>{k}</Text><Text style={{ color: t.fg }}>{v}</Text></View>)}
          </View>
          <Text style={{ color: t.muted2, fontSize: 12, fontWeight: "700", letterSpacing: 1.1 }}>PROMPT</Text>
          <Text style={{ color: t.fg2, fontSize: 15, lineHeight: 22 }} selectable>{item.prompt}</Text>
        </View>
      ) : null}
    </Sheet>
  );
}
