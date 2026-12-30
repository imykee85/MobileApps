import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { ReportLink } from "@/components/ReportLink";
import { Pause, Play } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { useEffect } from "react";
import type { AudioItem } from "@/lib/types";
import { useTheme } from "@/theme";

// One voice, sound or music take with a play button.
export function AudioRow({ item, onPlay, playReq, title }: { /** Shown instead of the script (the Library shows the file name). */ title?: string; item: AudioItem; onPlay?: (s: { id: string; playing: boolean; progress: number }) => void; playReq?: { id: string; n: number } | null }) {
  const t = useTheme();
  const player = useAudioPlayer(item.status === "completed" && item.url ? { uri: item.url } : null);
  const status = useAudioPlayerStatus(player);
  useEffect(() => { onPlay?.({ id: item.id, playing: status.playing, progress: status.duration ? status.currentTime / status.duration : 0 }); }, [status.playing, status.currentTime, status.duration]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (playReq && playReq.id === item.id) { try { if (status.currentTime >= status.duration && status.duration > 0) player.seekTo(0); player.play(); } catch { /* released */ } } }, [playReq?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  const secs = item.durationMs ? Math.round(item.durationMs / 1000) : null;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: t.line }}>
      <Pressable disabled={item.status !== "completed" || !item.url} onPress={() => (status.playing ? player.pause() : (status.currentTime >= status.duration && status.duration > 0 ? player.seekTo(0) : null, player.play()))} style={{ width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center", opacity: item.status === "completed" && item.url ? 1 : 0.4 }}>
        {status.playing ? <Pause size={18} color={t.fg} /> : <Play size={18} color={t.fg} />}
      </Pressable>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: t.fg, fontSize: 16 }} numberOfLines={1}>{title || item.text || item.modelLabel}</Text>
        <Text style={{ color: item.status === "failed" ? t.danger : t.muted, fontSize: 13 }} numberOfLines={1}>{item.status === "pending" ? "Making it..." : item.status === "failed" ? item.error ?? "Did not finish" : [item.voiceName, item.modelLabel].filter(Boolean).join(" · ")}</Text>
      </View>
      {item.status === "completed" ? <ReportLink kind="audio" targetId={item.id} note={item.text ?? undefined} box={36} /> : null}
      {secs != null ? <Text style={{ color: t.muted }}>0:{String(secs).padStart(2, "0")}</Text> : null}
    </View>
  );
}
