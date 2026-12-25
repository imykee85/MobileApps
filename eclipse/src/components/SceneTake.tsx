// What a finished take of the Scenes tab has besides one sound: a dubbed video with its subtitles, or a track for each part of a recording.
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { AttachmentViewer, type Viewed } from "@/components/AttachmentViewer";
import { AudioRow } from "@/components/AudioRow";
import { useApi } from "@/lib/api";
import { save } from "@/lib/save";
import type { AudioItem } from "@/lib/types";
import { useTheme } from "@/theme";

const utf8 = (s: string) => btoa(encodeURIComponent(s).replace(/%([0-9A-F]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16))));
export const hasSceneTake = (a: AudioItem) => a.status === "completed" && (!!a.dub || (a.kind === "split" && (a.variants?.length ?? 0) > 0));

export function SceneTake({ item }: { item: AudioItem }) {
  const t = useTheme();
  const api = useApi();
  const [viewing, setViewing] = useState<Viewed | null>(null);
  const [busy, setBusy] = useState(false);
  if (item.kind === "split") return <View>{(item.variants ?? []).filter((v) => v.url).map((v, i) => <AudioRow key={v.fileName || i} title={`Track ${i + 1}`} item={{ ...item, id: `${item.id}~${i + 1}`, url: v.url, durationMs: v.durationMs, voiceName: null }} />)}</View>;
  if (!item.dub) return null;
  const { videoId, srt } = item.dub;
  const file = `/api/generations/${videoId}/file`;
  const pill = (label: string, fn: () => Promise<unknown>) => <Pressable key={label} disabled={busy} onPress={() => { setBusy(true); void fn().finally(() => setBusy(false)); }} style={{ height: 36, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, justifyContent: "center", opacity: busy ? 0.55 : 1 }}><Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>{label}</Text></Pressable>;
  return (
    <View style={{ flexDirection: "row", gap: 8, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: t.line }}>
      {pill("Watch", async () => { const s = await api.authSource(file); setViewing({ kind: "video", uri: s.uri, headers: s.headers as Record<string, string>, name: "Dubbed video" }); })}
      {pill("Save video", () => save(api, { url: file, name: "dubbed-video.mp4" }))}
      {srt ? pill("Subtitles", () => save(api, { data: utf8(srt), name: "subtitles.srt" })) : null}
      <AttachmentViewer item={viewing} onClose={() => setViewing(null)} />
    </View>
  );
}
