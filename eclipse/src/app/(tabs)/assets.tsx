import { Plus } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { AudioRow } from "@/components/AudioRow";
import { RenderGrid, gridSize } from "@/components/Grid";
import { Page } from "@/components/Shell";
import { Chip, Empty, Muted, Spinner, Tile } from "@/components/kit";
import { errText, useApi } from "@/lib/api";
import { useRenders } from "@/lib/hooks";
import { usePickPicture } from "@/lib/pick-upload";
import { useSession } from "@/lib/session";
import type { AudioItem } from "@/lib/types";
import { useTheme } from "@/theme";

type Up = { id: string; name: string; imageUrl: string };
const TABS = ["All", "Pictures", "Videos", "Audio"] as const;

export default function Assets() {
  const t = useTheme();
  const api = useApi();
  const pick = usePickPicture();
  const { current } = useSession();
  const [tab, setTab] = useState<(typeof TABS)[number]>("All");
  const [pics, setPics] = useState<Up[] | null>(null);
  const [audio, setAudio] = useState<AudioItem[] | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const videos = useRenders({ projectId: undefined, uploaded: true, limit: 60 });
  const load = useCallback(() => {
    api.get<{ items: Up[] }>("/api/uploads").then((r) => setPics(r.items ?? [])).catch(() => setPics([]));
    api.get<{ items: AudioItem[] }>("/api/audio?kind=upload").then((r) => setAudio(r.items ?? [])).catch(() => setAudio([]));
  }, [api]);
  useEffect(() => { load(); }, [load]);
  async function upload() {
    setBusy(true); setMsg("");
    try { await pick(current?.id); load(); } catch (e) { setMsg(errText(e)); } finally { setBusy(false); }
  }
  const size = gridSize();
  const showPics = tab === "All" || tab === "Pictures", showVids = tab === "All" || tab === "Videos", showAud = tab === "All" || tab === "Audio";
  const empty = (pics?.length ?? 0) + videos.items.length + (audio?.length ?? 0) === 0;
  return (
    <Page title="Assets">
      <Muted>Pictures, videos and sounds for your projects. Upload them once and reuse them in every studio.</Muted>
      <Pressable onPress={upload} disabled={busy} style={{ alignSelf: "flex-start", minHeight: 42, borderRadius: 21, backgroundColor: t.accent, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", gap: 6, opacity: busy ? 0.6 : 1 }}>
        <Plus size={18} color={t.onAccent} /><Text style={{ color: t.onAccent, fontWeight: "600", fontSize: 16 }}>{busy ? "Uploading..." : "Upload a picture"}</Text>
      </Pressable>
      {msg ? <Text style={{ color: t.danger }}>{msg}</Text> : null}
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>{TABS.map((x) => <Chip key={x} label={x} active={tab === x} onPress={() => setTab(x)} />)}</View>
      {pics === null ? <Spinner /> : empty ? <Empty title="No assets yet" body="Pictures, videos and sounds you upload appear here, ready to use in every studio." /> : (
        <View style={{ gap: 16 }}>
          {showPics && pics.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{pics.map((u) => <Tile key={u.id} size={size} uri={u.imageUrl} />)}</View> : null}
          {showVids && videos.items.length ? <RenderGrid items={videos.items} onChanged={videos.reload} /> : null}
          {showAud && audio?.length ? <View>{audio.map((a) => <AudioRow key={a.id} item={a} />)}</View> : null}
        </View>
      )}
      <Muted>Add videos and sounds from the website for now.</Muted>
    </Page>
  );
}
