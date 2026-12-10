import { useRouter } from "expo-router";
import { Box, Clapperboard, Download, FolderOpen, Search } from "lucide-react-native";
import { Image } from "expo-image";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { AudioRow } from "@/components/AudioRow";
import { LoopClip } from "@/components/LoopClip";
import { Page } from "@/components/Shell";
import { Empty, Spinner } from "@/components/kit";
import { RenderDetails } from "@/components/RenderDetails";
import { useApi, useAuthHeaders } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { useRenders } from "@/lib/hooks";
import { sidePad, vw } from "@/lib/scale";
import type { AudioItem, Render } from "@/lib/types";
import { useTheme } from "@/theme";

// The web Library (src/components/library/library.css): six pill tabs, a pill search box, and on phones tiles four to a line (small, 6 px apart) with the prompt and the model and time under each.
const TABS = ["All", "Ingredients", "Images", "Videos", "Audio", "Design"] as const;
type Tab = (typeof TABS)[number];
const GAP = 6;
const PAGE = 30; // the first screenful opens fast; more load as you scroll
const ROLES = [["all", "All ingredients"], ["character", "Characters"], ["product", "Products"], ["scene", "Scenes"]] as const;
const DESIGN = [["all", "All"], ["3d", "3D models"], ["motion", "Motions"]] as const;

function stamp(iso: string) {
  return new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

type Up = { id: string; name: string; imageUrl: string; kind: string };
type Design3D = { id: string; name: string; modelLabel: string; status: string; fileUrl?: string | null; createdAt: string; prompt?: string };
type MotionRow = { id: string; title: string; aspect: string; versions: number; updatedAt: string; prompt?: string };

function Pills({ items, value, onChange }: { items: readonly (readonly [string, string])[]; value: string; onChange: (v: string) => void }) {
  const t = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {items.map(([id, label]) => (
        <Pressable key={id} onPress={() => onChange(id)} style={{ paddingVertical: 9, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: value === id ? t.accent : t.line2, backgroundColor: value === id ? "rgba(192,7,7,0.14)" : "transparent" }}>
          <Text style={{ color: value === id ? t.fg : t.muted, fontSize: 14, fontWeight: "500" }}>{label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

export default function Library() {
  const t = useTheme();
  const api = useApi();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("All");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const search = q.trim().toLowerCase();
  const { items, loading, error, reload } = useRenders({ limit: search ? 500 : limit });
  const [audio, setAudio] = useState<AudioItem[] | null>(null);
  const [ing, setIng] = useState<Up[] | null>(null);
  const [role, setRole] = useState<string>("all");
  const [design, setDesign] = useState<string>("all");
  const [rows3d, setRows3d] = useState<Design3D[] | null>(null);
  const [motions, setMotions] = useState<MotionRow[] | null>(null);
  const [open, setOpen] = useState<Render | null>(null);
  const [win, setWin] = useState({ top: 0, bottom: 900 });
  const [gridY, setGridY] = useState(0);
  const headers = useAuthHeaders();
  const last = useRef(0);

  useEffect(() => { if (tab === "Audio" && !audio) api.get<{ items: AudioItem[] }>("/api/audio?scope=studio").then((r) => setAudio(r.items ?? [])).catch(() => setAudio([])); }, [tab, audio, api]);
  useEffect(() => { if (tab === "Ingredients" && !ing) api.get<{ items: Up[] }>("/api/uploads?kind=ingredients").then((r) => setIng(r.items ?? [])).catch(() => setIng([])); }, [tab, ing, api]);
  useEffect(() => {
    if (tab !== "Design" || rows3d) return;
    api.get<{ items?: Design3D[] }>("/api/design/3d").then((r) => setRows3d((r.items ?? []).filter((x) => x.status === "completed"))).catch(() => setRows3d([]));
    api.get<{ items?: MotionRow[] }>("/api/design/motion").then((r) => setMotions(r.items ?? [])).catch(() => setMotions([]));
  }, [tab, rows3d, api]);

  const shown = useMemo(() => items.filter((r) =>
    (tab === "Images" ? r.kind !== "video" : tab === "Videos" ? r.kind === "video" : true) &&
    (!search || r.prompt.toLowerCase().includes(search))), [items, tab, search]);

  const onWindow = useCallback((top: number, bottom: number, contentH: number) => {
    setWin((w) => (Math.abs(w.top - top) > 80 || w.bottom !== bottom ? { top, bottom } : w));
    // near the end of what is loaded: ask for the next thirty
    if (contentH > 0 && bottom > contentH - 600 && Date.now() - last.current > 600) { last.current = Date.now(); setLimit((l) => (items.length >= l && l < 500 ? l + PAGE : l)); }
  }, [items.length]);

  const W = vw() - sidePad() * 2;
  const cell = Math.floor((W - GAP * 3) / 4);
  const rowH = cell + 4 + 15 + 4 + 13 + GAP;

  const roleList = (ing ?? []).filter((u) => (role === "all" || u.kind === role) && (!search || u.name.toLowerCase().includes(search)));
  const dRows = [
    ...(design === "motion" ? [] : (rows3d ?? []).map((i) => ({ kind: "3d" as const, at: i.createdAt, i }))),
    ...(design === "3d" ? [] : (motions ?? []).map((i) => ({ kind: "motion" as const, at: i.updatedAt, i }))),
  ].filter((r) => !search || (r.kind === "3d" ? `${r.i.name} ${r.i.prompt ?? ""}` : `${r.i.title} ${r.i.prompt ?? ""}`).toLowerCase().includes(search)).sort((a, b) => b.at.localeCompare(a.at));

  return (
    <Page title="Library" pad={false} onScrollWindow={onWindow}>
      <View style={{ paddingHorizontal: sidePad(), gap: 14 }}>
        <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24 }}>Everything you save from your projects lives here, ready to reuse in the next one.</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, gap: 4, padding: 4, borderWidth: 1, borderColor: t.line2, borderRadius: 999, backgroundColor: t.input }}>
          {TABS.map((x) => (
            <Pressable key={x} onPress={() => setTab(x)} style={{ flexGrow: 1, alignItems: "center", paddingVertical: 10, paddingHorizontal: 8, borderRadius: 999, backgroundColor: tab === x ? t.active : "transparent" }}>
              <Text style={{ color: tab === x ? t.fg : t.muted, fontSize: 14, fontWeight: "500" }}>{x}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {tab === "Ingredients" ? <Pills items={ROLES} value={role} onChange={setRole} /> : null}
        {tab === "Design" ? <Pills items={DESIGN} value={design} onChange={setDesign} /> : null}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, height: 48, paddingHorizontal: 18, borderWidth: 1, borderColor: t.line2, borderRadius: 999, backgroundColor: t.input }}>
          <Search size={16} color={t.muted} />
          <TextInput value={q} onChangeText={setQ} placeholder="Search your library..." placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 15 }} />
        </View>
      </View>

      {tab === "Audio" ? (
        <View style={{ paddingHorizontal: sidePad(), gap: 10 }}>
          {audio === null ? <Spinner /> : !audio.length ? <Empty title="No audio yet" body="Voices, sound effects and music from Audio Studio appear here." /> : audio.map((a) => <AudioRow key={a.id} item={a} />)}
        </View>
      ) : tab === "Ingredients" ? (
        <View style={{ paddingHorizontal: sidePad() }}>
          {ing === null ? <Spinner /> : !roleList.length ? (
            <Pressable onPress={() => router.push("/ingredients")} style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 28, padding: 28, backgroundColor: t.card, alignItems: "center", gap: 10 }}>
              <FolderOpen size={46} strokeWidth={1.4} color={t.muted} />
              <Text style={{ color: t.fg, fontSize: 20, fontWeight: "600" }}>No ingredients yet</Text>
              <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22, textAlign: "center" }}>Characters, products and scenes you add appear here, ready to reuse in any project.</Text>
            </Pressable>
          ) : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
              {roleList.map((u) => (
                <Pressable key={u.id} onPress={() => router.push("/ingredients")} style={{ width: cell, gap: 4 }}>
                  <Image source={{ uri: `${API_URL}/api/uploads/${u.id}/thumb`, headers }} recyclingKey={u.id} cachePolicy="disk" transition={0} style={{ width: cell, height: cell, borderRadius: 10, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }} contentFit="cover" />
                  <Text numberOfLines={1} style={{ color: t.muted, fontSize: 11 }}>{u.name}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      ) : tab === "Design" ? (
        <View style={{ paddingHorizontal: sidePad(), gap: 10 }}>
          {rows3d === null || motions === null ? <Spinner /> : !dRows.length ? <Empty title="No designs yet" body="3D models and motions you make in Design Studio appear here." icon={<Box size={46} strokeWidth={1.4} color={t.muted} />} /> : dRows.map((r) => (
            <View key={`${r.kind}-${r.i.id}`} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderWidth: 1, borderColor: t.line2, borderRadius: 18, backgroundColor: t.card }}>
              <View style={{ flex: 1, gap: 3 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>{r.kind === "3d" ? <Box size={14} color={t.fg} /> : <Clapperboard size={14} color={t.fg} />}<Text numberOfLines={1} style={{ color: t.fg, fontSize: 15, fontWeight: "600", flexShrink: 1 }}>{r.kind === "3d" ? r.i.name : r.i.title || "Motion"}</Text></View>
                <Text style={{ color: t.muted, fontSize: 12 }}>{r.kind === "3d" ? `${r.i.modelLabel} · 3D model` : `Motion · ${r.i.aspect} · ${r.i.versions} version${r.i.versions === 1 ? "" : "s"}`}</Text>
              </View>
              <Pressable onPress={() => router.push("/design")} hitSlop={6}><Text style={{ color: t.fg, fontSize: 13, fontWeight: "600", textDecorationLine: "underline" }}>Open</Text></Pressable>
              {r.kind === "3d" && r.i.fileUrl ? <Pressable onPress={() => Linking.openURL(`${r.i.fileUrl}${r.i.fileUrl!.includes("?") ? "&" : "?"}download=1`)} hitSlop={8}><Download size={18} color={t.fg} /></Pressable> : null}
            </View>
          ))}
        </View>
      ) : loading ? <Spinner /> : error ? <Text style={{ color: t.muted, padding: sidePad() }}>{error}</Text> : !shown.length ? (
        <View style={{ paddingHorizontal: sidePad() }}>
          <View style={{ alignItems: "center", gap: 10, paddingVertical: 56, paddingHorizontal: 20, borderWidth: 1, borderColor: t.line2, borderRadius: 28, backgroundColor: t.card }}>
            <FolderOpen size={46} strokeWidth={1.4} color={t.muted} />
            <Text style={{ color: t.fg, fontSize: 20, fontWeight: "600", marginTop: 6 }}>{tab === "Videos" ? "No videos yet" : "Nothing saved yet"}</Text>
            <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22, textAlign: "center" }}>{tab === "Videos" ? "Videos you make in Video Studio appear here, ready to open in any project." : "Items you save inside a project appear here, so you can reuse them across all your projects."}</Text>
          </View>
        </View>
      ) : (
        <View onLayout={(e) => setGridY(e.nativeEvent.layout.y)} style={{ paddingHorizontal: sidePad(), flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
          {shown.map((g, i) => {
            const top = gridY + Math.floor(i / 4) * rowH;
            const near = top + rowH > win.top - 500 && top < win.bottom + 500;
            return <Tile key={g.id} g={g} cell={cell} near={near} headers={headers} onOpen={setOpen} />;
          })}
        </View>
      )}
      <RenderDetails item={open} onClose={() => setOpen(null)} onChanged={reload} />
    </Page>
  );
}

// One tile: a small square picture (the cached thumbnail, like the web) or, for a video, a muted looping clip that plays only while it is near the screen, with the prompt and the model and time under it.
const Tile = memo(function Tile({ g, cell, near, headers, onOpen }: { g: Render; cell: number; near: boolean; headers?: Record<string, string>; onOpen: (g: Render) => void }) {
  const t = useTheme();
  const done = g.status === "completed" && !!g.imageUrl;
  const [full, setFull] = useState(false);
  return (
    <Pressable onPress={() => onOpen(g)} style={{ width: cell, gap: 4 }}>
      <View style={{ width: cell, height: cell, borderRadius: 10, overflow: "hidden", borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}>
        {done && g.kind === "video" ? (near ? <LoopClip src={g.imageUrl!} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} /> : null)
          : done ? <Image source={full ? { uri: g.imageUrl! } : { uri: `${API_URL}/api/generations/${g.id}/thumb`, headers }} onError={() => setFull(true)} recyclingKey={g.id} cachePolicy="disk" transition={0} style={{ width: "100%", height: "100%" }} contentFit="cover" />
          : <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 6 }}><Text style={{ color: t.muted, fontSize: 10, textAlign: "center" }} numberOfLines={4}>{g.status === "failed" ? (g.error ?? "This could not be made.") : "Making…"}</Text></View>}
        {done && g.kind === "video" && g.durationSec ? <View style={{ position: "absolute", right: 5, bottom: 5, paddingVertical: 1, paddingHorizontal: 5, borderRadius: 999, backgroundColor: "rgba(0,0,0,.55)" }}><Text style={{ color: "#fff", fontSize: 10 }}>{Math.round(g.durationSec)} s</Text></View> : null}
      </View>
      <Text numberOfLines={1} style={{ color: t.muted, fontSize: 11 }}>{g.prompt}</Text>
      <Text numberOfLines={1} style={{ color: t.muted2, fontSize: 10 }}>{[g.modelLabel, stamp(g.createdAt)].filter(Boolean).join(" · ")}</Text>
    </Pressable>
  );
});
