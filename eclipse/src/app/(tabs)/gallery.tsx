import { AtSign, ImageIcon, Trash2, Play, X } from "lucide-react-native";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { Alert } from "@/components/AppAlert";
import { Text, TextInput } from "@/components/AppText";
import { RenderDetails } from "@/components/RenderDetails";
import { Page } from "@/components/Shell";
import { Chip, Sheet, Spinner, Tile } from "@/components/kit";
import { errText, useApi } from "@/lib/api";
import { useRenders } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import type { Render } from "@/lib/types";
import { useTheme } from "@/theme";

type Tag = { id: string; name: string; kind: string; targetId: string };
const fmtSize = (b?: number | null) => (!b ? null : b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const fmtSecs = (n?: number | null) => (n ? `${Math.round(n)}s` : null);
const TABS = ["All", "Pictures", "Videos"] as const;

// Laid out like the Assets screen: a row with the find box, the All / Pictures / Videos filters, then four to a line, each tile with its delete button, its name, its facts and its @names.
// This project's renders only, newest first (the Library shows renders from every project).
export default function Gallery() {
  const t = useTheme();
  const api = useApi();
  const router = useRouter();
  const { current } = useSession();
  // Thumbnails load as you scroll (twenty-four, then twenty-four more): a few hundred at once trips the server's request limit and tiles stay blank.
  const [limit, setLimit] = useState(24);
  const last = useRef(0);
  const { items, loading, error, reload } = useRenders({ projectId: current?.id, limit, enabled: !!current });
  const onWindow = useCallback((_top: number, bottom: number, contentH: number) => {
    if (contentH > 0 && bottom > contentH - 600 && Date.now() - last.current > 800) { last.current = Date.now(); setLimit((l) => (items.length >= l && l < 500 ? l + 24 : l)); }
  }, [items.length]);
  const [tab, setTab] = useState<(typeof TABS)[number]>("All");
  const [find, setFind] = useState("");
  const [open, setOpen] = useState<Render | null>(null);
  const [W, setW] = useState(0);
  const GAP = 6, cw = W ? Math.floor((W - GAP * 3) / 4) : 90;
  const [tags, setTags] = useState<Tag[]>([]);
  const [naming, setNaming] = useState<Render | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [nameErr, setNameErr] = useState("");
  const loadTags = useCallback(() => api.get<{ tags?: Tag[] }>("/api/tags").then((r) => setTags(r.tags ?? [])).catch(() => setTags([])), [api]);
  useEffect(() => { loadTags(); }, [loadTags]);
  const namesOf = (id: string) => tags.filter((x) => x.kind === "render" && x.targetId === id);
  async function addName() {
    if (!naming) return;
    setNameErr("");
    try { await api.post("/api/tags", { name: nameDraft.trim().replace(/^@/, "").toLowerCase(), kind: "render", targetId: naming.id }); setNameDraft(""); await loadTags(); } catch (e) { setNameErr(errText(e)); }
  }
  async function removeName(id: string) { try { await api.del(`/api/tags/${id}`); await loadTags(); } catch (e) { setNameErr(errText(e)); } }
  const toBin = (r: Render) => Alert.alert(`Move "${r.prompt || "this"}" to the Bin?`, undefined, [{ text: "Cancel", style: "cancel" }, { text: "Move to Bin", style: "destructive", onPress: async () => { try { await api.patch(`/api/generations/${r.id}`, { action: "trash" }); setNaming(null); reload(); } catch { /* stays */ } } }]);
  const q = find.trim().toLowerCase().replace(/^@/, "");
  const shown = items.filter((r) => (tab === "All" || (tab === "Videos" ? r.kind === "video" : r.kind !== "video")) && (!q || (r.prompt ?? "").toLowerCase().includes(q) || namesOf(r.id).some((x) => x.name.includes(q))));
  return (
    <Page title="Gallery" onScrollWindow={onWindow}>
      <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24, marginTop: -4 }}>Everything you have generated in this project, newest first.</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        {current ? (
          <Pressable onPress={() => router.navigate({ pathname: "/", params: { bin: "images", project: current.id } } as never)} style={{ height: 46, borderRadius: 999, borderWidth: 1, borderColor: t.line2, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Trash2 size={15} color={t.fg} /><Text style={{ color: t.fg, fontWeight: "500", fontSize: 16 }}>Bin</Text>
          </Pressable>
        ) : null}
        <TextInput value={find} onChangeText={setFind} placeholder="Find by name or @name" placeholderTextColor={t.placeholder} style={{ flex: 1, height: 46, paddingVertical: 0, paddingHorizontal: 18, borderRadius: 23, borderWidth: 1, borderColor: t.line2, backgroundColor: t.input, color: t.fg, fontSize: 16 }} />
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>{TABS.map((x) => <Chip key={x} label={x} active={tab === x} onPress={() => setTab(x)} style={{ flex: 1, minHeight: 44, justifyContent: "center" }} />)}</View>
      {loading ? <Spinner /> : error ? <Text style={{ color: t.muted, fontSize: 15 }}>{error}</Text> : !shown.length ? (
        <View style={{ alignItems: "center", gap: 10, marginTop: 24 }}>
          <ImageIcon size={46} strokeWidth={1.4} color={t.muted2} />
          <Text style={{ color: t.fg, fontSize: 22, fontWeight: "700", textAlign: "center" }}>Nothing here yet</Text>
          <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22, textAlign: "center", marginBottom: 8 }}>Images and videos you generate in this project appear here. Renders from all projects are in the Library.</Text>
        </View>
      ) : (
        <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: "row", flexWrap: "wrap", columnGap: GAP, rowGap: 14 }}>
          {shown.map((r) => (
            <View key={r.id} style={{ width: cw }}>
              <View>
                <Tile size={cw} thumb={r.kind === "image" ? { type: "render", id: r.id } : undefined} uri={r.kind === "image" && r.status === "completed" ? r.imageUrl : null} onPress={() => setOpen(r)}>
                  {r.kind === "video" ? <Play size={20} color={t.muted} /> : null}
                </Tile>
                <Pressable accessibilityLabel={`Move ${r.prompt || "this"} to the Bin`} onPress={() => toBin(r)} hitSlop={8} style={{ position: "absolute", top: 4, right: 4, width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: t.line2, backgroundColor: t.bg, alignItems: "center", justifyContent: "center" }}><Trash2 size={13} color={t.fg} /></Pressable>
              </View>
              <Text numberOfLines={1} style={{ color: t.fg, fontSize: 13, fontWeight: "600", marginTop: 6 }}>{r.prompt || (r.kind === "video" ? "Video" : "Picture")}</Text>
              <Text numberOfLines={1} style={{ color: t.muted, fontSize: 12, marginTop: 2 }}>{[r.kind === "video" ? "Video" : "Picture", r.kind === "video" ? fmtSecs(r.durationSec) : r.width && r.height ? `${r.width}×${r.height}` : null, fmtSize(r.sizeBytes)].filter(Boolean).join(" · ")}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 6 }}>
                {namesOf(r.id).map((x) => <Text key={x.id} style={{ color: t.fg, fontSize: 12, borderWidth: 1, borderColor: t.line2, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>@{x.name}</Text>)}
                <Pressable hitSlop={8} onPress={() => { setNameErr(""); setNameDraft(""); setNaming(r); }} style={{ borderWidth: 1, borderStyle: "dashed", borderColor: t.line2, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}><Text style={{ color: t.muted, fontSize: 12 }}>+ @name</Text></Pressable>
              </View>
            </View>
          ))}
        </View>
      )}
      <RenderDetails item={open} onClose={() => setOpen(null)} onChanged={reload} />
      <Sheet open={!!naming} onClose={() => setNaming(null)} title={naming?.prompt || "Name this item"}>
        <Text style={{ color: t.muted, fontSize: 13, lineHeight: 19 }}>Type @name in a prompt box to use it. Letters, numbers, _ and -, up to 32 characters.</Text>
        {naming ? namesOf(naming.id).map((x) => <View key={x.id} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: t.line2, borderRadius: 12 }}><Text style={{ color: t.fg, fontSize: 15 }}>@{x.name}</Text><Pressable accessibilityLabel={`Remove @${x.name}`} onPress={() => removeName(x.id)} hitSlop={8}><X size={16} color={t.muted} /></Pressable></View>) : null}
        <TextInput value={nameDraft} onChangeText={setNameDraft} maxLength={40} autoCapitalize="none" placeholder="sophie" placeholderTextColor={t.placeholder} style={{ height: 46, paddingHorizontal: 16, borderWidth: 1, borderColor: t.line2, borderRadius: 14, backgroundColor: t.input, color: t.fg, fontSize: 16 }} />
        {nameErr ? <Text style={{ color: t.danger, fontSize: 14 }}>{nameErr}</Text> : null}
        <Pressable onPress={addName} disabled={!nameDraft.trim()} style={{ minHeight: 46, borderRadius: 999, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", opacity: nameDraft.trim() ? 1 : 0.45 }}><Text style={{ color: t.onAccent, fontSize: 16, fontWeight: "600" }}>Save name</Text></Pressable>
      </Sheet>
    </Page>
  );
}
