import { Alert } from "@/components/AppAlert";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Copy, ImageIcon, MoreHorizontal, Pencil, Plus, RotateCcw, Trash2, Workflow } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, Modal, Pressable, Text as RNText, View } from "react-native";
import { ScaleView } from "@/components/ScaleView";
import { SCALE } from "@/lib/scale";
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
  // The three-dot popup under its card (Rename, Duplicate, Delete), like the dashboard's project menu.
  const [menu, setMenu] = useState<{ m: Meta; x: number; y: number; w: number } | null>(null);
  const dotRefs = useRef<Record<string, { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void } | null>>({});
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
    <Pressable key={id} onPress={() => setTab(id)} style={{ minHeight: 44 / SCALE, justifyContent: "center", paddingHorizontal: 16, borderWidth: 1, borderColor: t.line2, borderRadius: 999, backgroundColor: tab === id ? t.active : "transparent" }}>
      <Text style={{ color: tab === id ? t.fg : t.muted, fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
  if (openId) return <CanvasEditor id={String(openId)} onBack={() => router.replace("/canvas")} />;
  return (
    <Page title="Canvas">
      <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22, marginTop: -4 }}>{current ? <>Everything you built in <Text style={{ color: t.fg, fontWeight: "700" }}>{current.name}</Text>. Open one to carry on exactly where you left off.</> : "Open one to carry on exactly where you left off."}</Text>
        </View>
          <Pressable onPress={startNew} disabled={busy === "new" || !projectId} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 44 / SCALE, paddingVertical: 12, paddingHorizontal: 18, borderRadius: 999, backgroundColor: t.accent, opacity: busy === "new" ? 0.7 : 1 }}>
          {busy === "new" ? <ActivityIndicator color={t.onAccent} /> : <Plus size={16} color={t.onAccent} />}<Text style={{ color: t.onAccent, fontSize: 15, fontWeight: "500" }}>New canvas</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", gap: 6 }}>{tabBtn("canvases", "Canvases")}{tabBtn("bin", `Recently deleted${binCount > 0 ? ` (${binCount})` : ""}`)}</View>
      {error ? <Text style={{ color: t.danger, fontSize: 15 }}>{error}</Text> : null}
      {items === null ? <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><ActivityIndicator size="small" color={t.muted} /><Text style={{ color: t.muted, fontSize: 15 }}>Loading your canvases…</Text></View>
        : items.length === 0 ? (
          tab === "bin" ? <Text style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>Nothing here. A canvas you delete waits here until you delete it for good, and can be restored until then.</Text>
            : (
              <View style={{ alignItems: "center", gap: 10, paddingVertical: 48, paddingHorizontal: 20, borderWidth: 1, borderStyle: "dashed", borderColor: t.line2, borderRadius: 18 }}>
                <Workflow size={30} strokeWidth={1.4} color={t.muted} />
                <Text style={{ color: t.fg, fontSize: 17, fontWeight: "600" }}>No canvases yet</Text>
                <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22, textAlign: "center", maxWidth: 460 }}>A canvas is a board of nodes: prompts, characters, products and styles wired into image generators. Start one and it is saved here for good.</Text>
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
                    <TextInput autoFocus value={renaming.name} maxLength={60} onChangeText={(v) => setRenaming({ id: m.id, name: v })} onBlur={() => { const r = renaming; setRenaming(null); if (r && r.name.trim() && r.name.trim() !== m.name) void run(m.id, () => patch(m.id, { action: "rename", name: r.name.trim() })); }} onSubmitEditing={() => { const r = renaming; setRenaming(null); if (r && r.name.trim() && r.name.trim() !== m.name) void run(m.id, () => patch(m.id, { action: "rename", name: r.name.trim() })); }} style={{ color: t.fg, fontSize: 17, fontWeight: "600", padding: 0 }} />
                  ) : <Text numberOfLines={1} style={{ color: t.fg, fontSize: 17, fontWeight: "600" }}>{m.name}</Text>}
                  <Text style={{ color: t.muted, fontSize: 12 }}>{m.nodeCount} {m.nodeCount === 1 ? "node" : "nodes"} · {tab === "bin" && m.deletedAt ? `deleted ${ago(m.deletedAt)}` : `edited ${ago(m.updatedAt)}`}</Text>
                </View>
                {tab === "bin" ? (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 4, paddingBottom: 4 }}>
                    <Pressable onPress={() => run(m.id, () => patch(m.id, { action: "restore" }))} style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 / SCALE, paddingHorizontal: 12, borderWidth: 1, borderColor: t.line2, borderRadius: 999 }}><RotateCcw size={14} color={t.fg2} /><Text style={{ color: t.fg2, fontSize: 13 }}>Restore</Text></Pressable>
                    <Pressable onPress={() => confirmForever(m)} style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 / SCALE, paddingHorizontal: 12, borderWidth: 1, borderColor: t.line2, borderRadius: 999 }}><Trash2 size={14} color={t.danger} /><Text style={{ color: t.danger, fontSize: 13 }}>Delete forever</Text></Pressable>
                  </View>
                ) : (
                  <View ref={(r) => { dotRefs.current[m.id] = r as unknown as { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void } | null; }} style={{ position: "absolute", right: 12, bottom: 12 }}><Pressable accessibilityLabel={`More for ${m.name}`} onPress={() => dotRefs.current[m.id]?.measureInWindow((x, y, w, h) => setMenu({ m, x, y: y + h, w }))} style={{ width: 30, height: 30, borderRadius: 999, alignItems: "center", justifyContent: "center" }}><MoreHorizontal size={16} color={t.muted} /></Pressable></View>
                )}
              </View>
            ))}
          </View>
        )}
      {tab === "canvases" && items && items.length > 0 ? <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><ImageIcon size={13} color={t.muted} /><Text style={{ color: t.muted, fontSize: 13, flex: 1 }}>Pictures a canvas made stay in your Library even if you delete the canvas.</Text></View> : null}
      <Modal visible={!!menu} transparent animationType="fade" onRequestClose={() => setMenu(null)}>
        <ScaleView>
          <Pressable accessibilityLabel="Close" style={{ flex: 1 }} onPress={() => setMenu(null)}>
            {menu ? (
              <View style={{ position: "absolute", left: Math.max(12, (menu.x + menu.w) / SCALE - 320), top: menu.y / SCALE + 6, width: 320, padding: 6, borderRadius: 18, backgroundColor: t.card, borderWidth: 1, borderColor: t.line2 }}>
                <Pressable accessibilityRole="menuitem" onPress={() => { const m = menu.m; setMenu(null); setRenaming({ id: m.id, name: m.name }); }} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 / SCALE, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 999 }}><Pencil size={16} color={t.fg} /><RNText style={{ color: t.fg, fontSize: 17 / SCALE }}>Rename</RNText></Pressable>
                <Pressable accessibilityRole="menuitem" onPress={() => { const m = menu.m; void run(m.id, () => duplicate(m)); }} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 / SCALE, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 999 }}><Copy size={16} color={t.fg} /><RNText style={{ color: t.fg, fontSize: 17 / SCALE }}>Duplicate</RNText></Pressable>
                <Pressable accessibilityRole="menuitem" onPress={() => { const m = menu.m; void run(m.id, () => patch(m.id, { action: "trash" })); }} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 / SCALE, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 999 }}><Trash2 size={16} color={t.danger} /><RNText style={{ color: t.danger, fontSize: 17 / SCALE }}>Delete</RNText></Pressable>
              </View>
            ) : null}
          </Pressable>
        </ScaleView>
      </Modal>
    </Page>
  );
}

function CanvasEditor({ id, onBack }: { id: string; onBack: () => void }) {
  const { current } = useSession();
  return <Page title="Canvas" scroll={false} pad={false}>{current ? <CanvasEditorView projectId={current.id} canvasId={id} onClose={onBack} /> : <ActivityIndicator style={{ marginTop: 40 }} />}</Page>;
}
