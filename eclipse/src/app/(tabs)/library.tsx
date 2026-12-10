import { useRouter } from "expo-router";
import { FolderOpen, Search } from "lucide-react-native";
import { Image } from "expo-image";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { AudioRow } from "@/components/AudioRow";
import { LoopClip } from "@/components/LoopClip";
import { Page } from "@/components/Shell";
import { Empty, Spinner } from "@/components/kit";
import { RenderDetails } from "@/components/RenderDetails";
import { useApi } from "@/lib/api";
import { useRenders } from "@/lib/hooks";
import { sidePad } from "@/lib/scale";
import type { AudioItem, Render } from "@/lib/types";
import { useTheme } from "@/theme";

// The web Library (src/components/library/library.css): six pill tabs, a pill search box, and tiles two to a line with the picture and a caption under it.
const TABS = ["All", "Ingredients", "Images", "Videos", "Audio", "Design"] as const;
type Tab = (typeof TABS)[number];
const GAP = 10;

function stamp(iso: string) {
  return new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export default function Library() {
  const t = useTheme();
  const api = useApi();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("All");
  const [q, setQ] = useState("");
  const { items, loading, error, reload } = useRenders({ limit: 100 });
  const [audio, setAudio] = useState<AudioItem[] | null>(null);
  const [open, setOpen] = useState<Render | null>(null);
  useEffect(() => {
    if (tab === "Audio" && !audio) api.get<{ items: AudioItem[] }>("/api/audio?scope=studio").then((r) => setAudio(r.items ?? [])).catch(() => setAudio([]));
  }, [tab, audio, api]);
  const shown = useMemo(() => items.filter((r) =>
    (tab === "Images" ? r.kind !== "video" : tab === "Videos" ? r.kind === "video" : true) &&
    r.prompt.toLowerCase().includes(q.trim().toLowerCase())), [items, tab, q]);

  return (
    <Page title="Library" pad={false}>
      <View style={{ paddingHorizontal: sidePad(), gap: 14 }}>
        <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24 }}>Everything you save from your projects lives here, ready to reuse in the next one.</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, gap: 4, padding: 4, borderWidth: 1, borderColor: t.line2, borderRadius: 999, backgroundColor: t.input }}>
          {TABS.map((x) => (
            <Pressable key={x} onPress={() => setTab(x)} style={{ flexGrow: 1, alignItems: "center", paddingVertical: 10, paddingHorizontal: 8, borderRadius: 999, backgroundColor: tab === x ? t.active : "transparent" }}>
              <Text style={{ color: tab === x ? t.fg : t.muted, fontSize: 14, fontWeight: "500" }}>{x}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, height: 48, paddingHorizontal: 18, borderWidth: 1, borderColor: t.line2, borderRadius: 999, backgroundColor: t.input }}>
          <Search size={16} color={t.muted} />
          <TextInput value={q} onChangeText={setQ} placeholder="Search your library..." placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 15 }} />
        </View>
      </View>

      {tab === "Audio" ? (
        <View style={{ paddingHorizontal: sidePad(), paddingTop: 16, gap: 10 }}>
          {audio === null ? <Spinner /> : !audio.length ? <Empty title="No audio yet" body="Voices, sound effects and music from Audio Studio appear here." /> : audio.map((a) => <AudioRow key={a.id} item={a} />)}
        </View>
      ) : tab === "Ingredients" || tab === "Design" ? (
        <View style={{ paddingHorizontal: sidePad(), paddingTop: 16 }}>
          <Pressable onPress={() => router.push(tab === "Design" ? "/design" : "/ingredients")} style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 24, padding: 22, backgroundColor: t.card, alignItems: "center", gap: 10 }}>
            <FolderOpen size={36} color={t.muted} strokeWidth={1.4} />
            <Text style={{ color: t.fg, fontSize: 20, fontWeight: "600" }}>{tab === "Design" ? "Design" : "Ingredients"}</Text>
            <Text style={{ color: t.muted, fontSize: 15, textAlign: "center" }}>Open {tab === "Design" ? "Design Studio" : "Ingredients"}</Text>
          </Pressable>
        </View>
      ) : loading ? <Spinner /> : error ? <Text style={{ color: t.muted, padding: sidePad() }}>{error}</Text> : !shown.length ? (
        <View style={{ paddingHorizontal: sidePad(), paddingTop: 22 }}>
          <View style={{ alignItems: "center", gap: 10, paddingVertical: 56, paddingHorizontal: 20, borderWidth: 1, borderColor: t.line2, borderRadius: 28, backgroundColor: t.card }}>
            <FolderOpen size={46} strokeWidth={1.4} color={t.muted} />
            <Text style={{ color: t.fg, fontSize: 20, fontWeight: "600", marginTop: 6 }}>{tab === "Videos" ? "No videos yet" : "Nothing saved yet"}</Text>
            <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22, textAlign: "center" }}>{tab === "Videos" ? "Videos you make in Video Studio appear here, ready to open in any project." : "Items you save inside a project appear here, so you can reuse them across all your projects."}</Text>
          </View>
        </View>
      ) : (
        <View style={{ paddingHorizontal: sidePad(), paddingTop: 22, flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
          {shown.map((g) => <Tile key={g.id} g={g} onOpen={() => setOpen(g)} />)}
        </View>
      )}
      <RenderDetails item={open} onClose={() => setOpen(null)} onChanged={reload} />
    </Page>
  );
}

// One tile: a square picture (or a muted looping clip for a video) with the prompt and the model and time under it, as on the web.
function Tile({ g, onOpen }: { g: Render; onOpen: () => void }) {
  const t = useTheme();
  const done = g.status === "completed" && !!g.imageUrl;
  return (
    <Pressable onPress={onOpen} style={{ width: "48%", gap: 8 }}>
      <View style={{ width: "100%", aspectRatio: 1, borderRadius: 20, overflow: "hidden", borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}>
        {done && g.kind === "video" ? <LoopClip src={g.imageUrl!} style={{ position: "absolute", inset: 0 }} />
          : done ? <Image source={{ uri: g.imageUrl! }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
          : <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 12 }}><Text style={{ color: t.muted, fontSize: 12, textAlign: "center" }}>{g.status === "failed" ? (g.error ?? "This could not be made.") : "Making…"}</Text></View>}
        {done && g.kind === "video" && g.durationSec ? <View style={{ position: "absolute", right: 10, bottom: 10, paddingVertical: 2, paddingHorizontal: 8, borderRadius: 999, backgroundColor: "rgba(0,0,0,.55)" }}><Text style={{ color: "#fff", fontSize: 11 }}>{Math.round(g.durationSec)} s</Text></View> : null}
      </View>
      <Text numberOfLines={1} style={{ color: t.muted, fontSize: 12 }}>{g.prompt}</Text>
      <Text numberOfLines={1} style={{ color: t.muted2, fontSize: 12 }}>{[g.modelLabel, stamp(g.createdAt)].filter(Boolean).join(" · ")}</Text>
    </Pressable>
  );
}
