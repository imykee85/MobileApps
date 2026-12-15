import { Alert } from "@/components/AppAlert";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Copy, ImageIcon, MoreHorizontal, Pencil, Plus, RotateCcw, Trash2, Workflow } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { CanvasEditorView } from "@/components/CanvasEditorView";
import { Page } from "@/components/Shell";
import { Row, Sheet } from "@/components/kit";
import { errText, useApi } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { useSession } from "@/lib/session";
import { useTheme } from "@/theme";

type Meta = { id: string; name: string; nodeCount: number; thumbId: string | null; updatedAt: string | number; deletedAt: string | number | null };

function ago(v: string | number): string {
  const tm = new Date(v).getTime();
  const s = Math.max(0, Math.round((Date.now() - tm) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`;
  return new Date(tm).toLocaleDateString();
}

// The canvases of the open project, copied from the web's CanvasLibrary: open one, start a new one, rename, duplicate, delete (to Recently deleted, where it can be restored).
export default function CanvasLibrary() {
  const t = useTheme();
  const api0 = useApi();
  const apiRef = useRef(api0);
  apiRef.current = api0;
  const api = api0;
  const router = useRouter();
  const { current } = useSession();
  const { c: openId } = useLocalSearchParams<{ c?: string }>();
  const [tab, setTab] = useState<"canvases" | "bin">("canvases");
  const [items, setItems] = useState<Meta[] | null>(null);
  const [binCount, setBinCount] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [menu, setMenu] = useState<Meta | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const projectId = current?.id;
  const [headers, setHeaders] = useState<Record<string, string> | undefined>();
  useEffect(() => { let live = true; api.getToken().then((tk) => { if (live && tk) setHeaders({ Authorization: `Bearer ${tk}` }); }).catch(() => {}); return () => { live = false; }; }, [api]);
  const load = useCallback(async () => {
    if (!projectId) return;
    const api = apiRef.current;
    try {
      const live = await api.get<{ items: Meta[] }>(`/api/canvases?projectId=${encodeURIComponent(projectId)}&bin=0`);
      const bin = await api.get<{ items: Meta[] }>(`/api/canvases?projectId=${encodeURIComponent(projectId)}&bin=1`);
      setItems(tab === "bin" ? bin.items ?? [] : live.items ?? []); setBinCount((bin.items ?? []).length); setError("");
    } catch { setItems([]); setError("Could not load your canvases."); }
  }, [projectId, tab]);
  useEffect(() => { setItems(null); void load(); }, [load]);
  async function run(id: string, f: () => Promise<unknown>) {
    setBusy(id); setError(""); setMenu(null);
    try { await f(); await load(); } catch (e) { setError(errText(e)); } finally { setBusy(null); }
  }
  async function startNew() {
    if (!projectId) return;
    setBusy("new"); setError("");
    try {
      const n = ((await api.get<{ items: Meta[] }>(`/api/canvases?projectId=${encodeURIComponent(projectId)}&bin=0`)).items ?? []).length;
      const r = await api.post<{ item: Meta }>("/api/canvases", { projectId, name: `Canvas ${n + 1}`, data: { nodes: [], edges: [], viewport: null }, thumbId: null });
      router.push({ pathname: "/canvas", params: { c: r.item.id } });
    } catch (e) { setError(errText(e)); } finally { setBusy(null); }
  }
  async function duplicate(m: Meta) {
    const r = await api.get<{ data: { nodes: { data: Record<string, unknown> }[] } & Record<string, unknown> }>(`/api/canvases/${m.id}`);
    const doc = r.data;
    const base = m.name.replace(/ copy( \d+)?$/, "");
    const nodes = doc.nodes.map((n) => ({ ...n, data: { ...n.data, pending: undefined, error: undefined } }));
    await api.post("/api/canvases", { projectId, name: `${base} copy`, data: { ...doc, nodes }, thumbId: m.thumbId });
  }
  const confirmForever = (m: Meta) => Alert.alert("Delete canvas for good?", `"${m.name}" will be removed and cannot be restored.`, [{ text: "Cancel", style: "cancel" }, { text: "Delete forever", style: "destructive", onPress: () => run(m.id, () => api.del(`/api/canvases/${m.id}`)) }]);
  const patch = (id: string, body: object) => api.patch(`/api/canvases/${id}`, body);
  const tabBtn = (id: "canvases" | "bin", label: string) => (
    <Pressable key={id} onPress={() => setTab(id)} style={{ paddingVertical: 8, paddingHorizontal: 14, borderWidth: 1, borderColor: tab === id ? t.line2 : t.line2, borderRadius: 999, backgroundColor: tab === id ? t.active : "transparent" }}>
      <Text style={{ color: tab === id ? t.fg : t.muted, fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
  if (openId) return <CanvasEditor id={String(openId)} onBack={() => router.replace("/canvas")} />;
  return (
    <Page title="Canvas">
      <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24, marginTop: -4 }}>{current ? <>Everything you built in <Text style={{ color: t.fg, fontWeight: "700" }}>{current.name}</Text>. Open one to carry on exactly where you left off.</> : "Open one to carry on exactly where you left off."}</Text>
      <Pressable onPress={startNew} disabled={busy === "new" || !projectId} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12, borderRadius: 12, backgroundColor: t.accent, opacity: busy === "new" ? 0.7 : 1 }}>
        {busy === "new" ? <ActivityIndicator color={t.onAccent} /> : <Plus size={16} color={t.onAccent} />}<Text style={{ color: t.onAccent, fontSize: 14, fontWeight: "500" }}>New canvas</Text>
      </Pressable>
      <View style={{ flexDirection: "row", gap: 6 }}>{tabBtn("canvases", "Canvases")}{tabBtn("bin", `Recently deleted${binCount > 0 ? ` (${binCount})` : ""}`)}</View>
      {error ? <Text style={{ color: t.danger, fontSize: 14 }}>{error}</Text> : null}
      {items === null ? <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><ActivityIndicator size="small" color={t.muted} /><Text style={{ color: t.muted, fontSize: 13 }}>Loading your canvases…</Text></View>
        : items.length === 0 ? (
          tab === "bin" ? <Text style={{ color: t.muted, fontSize: 13, lineHeight: 20 }}>Nothing here. A canvas you delete waits here until you delete it for good, and can be restored until then.</Text>
            : (
              <View style={{ alignItems: "center", gap: 10, paddingVertical: 48, paddingHorizontal: 20, borderWidth: 1, borderStyle: "dashed", borderColor: t.line2, borderRadius: 18 }}>
                <Workflow size={30} strokeWidth={1.4} color={t.muted} />
                <Text style={{ color: t.fg, fontSize: 16, fontWeight: "700" }}>No canvases yet</Text>
                <Text style={{ color: t.muted, fontSize: 14, lineHeight: 21, textAlign: "center", maxWidth: 460 }}>A canvas is a board of nodes: prompts, characters, products and styles wired into image generators. Start one and it is saved here for good.</Text>
                <Pressable accessibilityLabel="New canvas" onPress={startNew} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}><Plus size={22} color={t.onAccent} /></Pressable>
              </View>
            )
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {items.map((m) => (
              <View key={m.id} style={{ width: "48.5%", gap: 10, padding: 10, borderWidth: 1, borderColor: t.line2, borderRadius: 16, backgroundColor: t.card, opacity: busy === m.id ? 0.6 : 1 }}>
                <Pressable disabled={tab === "bin" || busy === m.id} onPress={() => router.push({ pathname: "/canvas", params: { c: m.id } })} style={{ aspectRatio: 4 / 3, borderRadius: 10, overflow: "hidden", backgroundColor: t.input, borderWidth: 1, borderStyle: "dashed", borderColor: t.line2, alignItems: "center", justifyContent: "center" }}>
                  {m.thumbId ? <Image source={{ uri: `${API_URL}/api/generations/${m.thumbId}/thumb`, headers }} style={{ width: "100%", height: "100%" }} /> : <Workflow size={28} strokeWidth={1.3} color={t.muted2} />}
                </Pressable>
                <View style={{ paddingHorizontal: 4, paddingRight: 30, gap: 2 }}>
                  {renaming?.id === m.id ? (
                    <TextInput autoFocus value={renaming.name} maxLength={60} onChangeText={(v) => setRenaming({ id: m.id, name: v })} onBlur={() => { const r = renaming; setRenaming(null); if (r && r.name.trim() && r.name.trim() !== m.name) void run(m.id, () => patch(m.id, { action: "rename", name: r.name.trim() })); }} onSubmitEditing={() => { const r = renaming; setRenaming(null); if (r && r.name.trim() && r.name.trim() !== m.name) void run(m.id, () => patch(m.id, { action: "rename", name: r.name.trim() })); }} style={{ color: t.fg, fontSize: 14, fontWeight: "600", padding: 0 }} />
                  ) : <Text numberOfLines={1} style={{ color: t.fg, fontSize: 14, fontWeight: "600" }}>{m.name}</Text>}
                  <Text style={{ color: t.muted, fontSize: 12 }}>{m.nodeCount} {m.nodeCount === 1 ? "node" : "nodes"} · {tab === "bin" && m.deletedAt ? `deleted ${ago(m.deletedAt)}` : `edited ${ago(m.updatedAt)}`}</Text>
                </View>
                {tab === "bin" ? (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 4, paddingBottom: 4 }}>
                    <Pressable onPress={() => run(m.id, () => patch(m.id, { action: "restore" }))} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 7, paddingHorizontal: 10, borderWidth: 1, borderColor: t.line2, borderRadius: 10 }}><RotateCcw size={14} color={t.fg2} /><Text style={{ color: t.fg2, fontSize: 12 }}>Restore</Text></Pressable>
                    <Pressable onPress={() => confirmForever(m)} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 7, paddingHorizontal: 10, borderWidth: 1, borderColor: t.line2, borderRadius: 10 }}><Trash2 size={14} color={t.danger} /><Text style={{ color: t.danger, fontSize: 12 }}>Delete forever</Text></Pressable>
                  </View>
                ) : (
                  <Pressable accessibilityLabel={`More for ${m.name}`} onPress={() => setMenu(m)} style={{ position: "absolute", right: 12, bottom: 12, width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center" }}><MoreHorizontal size={16} color={t.muted} /></Pressable>
                )}
              </View>
            ))}
          </View>
        )}
      {tab === "canvases" && items && items.length > 0 ? <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><ImageIcon size={13} color={t.muted} /><Text style={{ color: t.muted, fontSize: 13, flex: 1 }}>Pictures a canvas made stay in your Library even if you delete the canvas.</Text></View> : null}
      <Sheet open={!!menu} onClose={() => setMenu(null)} title={menu?.name}>
        <Row label="Rename" left={<Pencil size={16} color={t.fg} />} onPress={() => { if (menu) setRenaming({ id: menu.id, name: menu.name }); setMenu(null); }} />
        <Row label="Duplicate" left={<Copy size={16} color={t.fg} />} onPress={() => { const m = menu; if (m) void run(m.id, () => duplicate(m)); }} />
        <Row label="Delete" left={<Trash2 size={16} color={t.danger} />} onPress={() => { const m = menu; if (m) void run(m.id, () => patch(m.id, { action: "trash" })); }} />
      </Sheet>
    </Page>
  );
}

function CanvasEditor({ id, onBack }: { id: string; onBack: () => void }) {
  const { current } = useSession();
  return <Page title="Canvas" scroll={false} pad={false}>{current ? <CanvasEditorView projectId={current.id} canvasId={id} onClose={onBack} /> : <ActivityIndicator style={{ marginTop: 40 }} />}</Page>;
}
