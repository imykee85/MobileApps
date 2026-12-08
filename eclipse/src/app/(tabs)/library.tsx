import { FolderOpen, Search } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { TextInput, View } from "react-native";
import { AudioRow } from "@/components/AudioRow";
import { RenderGrid } from "@/components/Grid";
import { Page } from "@/components/Shell";
import { Chip, Empty, Muted, Spinner } from "@/components/kit";
import { useApi } from "@/lib/api";
import { useRenders } from "@/lib/hooks";
import type { AudioItem } from "@/lib/types";
import { useTheme } from "@/theme";

const TABS = ["All", "Images", "Videos", "Audio"] as const;

export default function Library() {
  const t = useTheme();
  const api = useApi();
  const [tab, setTab] = useState<(typeof TABS)[number]>("All");
  const [q, setQ] = useState("");
  const { items, loading, error, reload } = useRenders({ limit: 100 });
  const [audio, setAudio] = useState<AudioItem[] | null>(null);
  useEffect(() => { if (tab === "Audio" && !audio) api.get<{ items: AudioItem[] }>("/api/audio?scope=studio").then((r) => setAudio(r.items ?? [])).catch(() => setAudio([])); }, [tab, audio, api]);
  const shown = useMemo(() => items.filter((r) => (tab === "Images" ? r.kind === "image" : tab === "Videos" ? r.kind === "video" : true) && r.prompt.toLowerCase().includes(q.trim().toLowerCase())), [items, tab, q]);
  return (
    <Page title="Library">
      <Muted>Everything you save from your projects lives here, ready to reuse in the next one.</Muted>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>{TABS.map((x) => <Chip key={x} label={x} active={tab === x} onPress={() => setTab(x)} />)}</View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: t.line2, borderRadius: 24, paddingHorizontal: 14, minHeight: 44, backgroundColor: t.input }}>
        <Search size={18} color={t.muted} /><TextInput value={q} onChangeText={setQ} placeholder="Search your library..." placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 16 }} />
      </View>
      {tab === "Audio" ? (audio === null ? <Spinner /> : !audio.length ? <Empty title="No audio yet" body="Voices, sound effects and music from Audio Studio appear here." /> : <View>{audio.map((a) => <AudioRow key={a.id} item={a} />)}</View>)
        : loading ? <Spinner /> : error ? <Muted>{error}</Muted> : !shown.length ? <Empty title="Nothing saved yet" body="Items you save inside a project appear here." icon={<FolderOpen size={30} color={t.muted} />} /> : <RenderGrid items={shown} onChanged={reload} />}
    </Page>
  );
}
