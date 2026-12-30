import { GlassTabs } from "@/components/GlassTabs";
import { pickDeviceDocs } from "@/lib/device-pick";
import { Alert } from "@/components/AppAlert";
import { AtSign, Music, Play, Plus, Trash2, X } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Modal, Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { AudioRow } from "@/components/AudioRow";
import { RenderDetails } from "@/components/RenderDetails";
import { ReportLink } from "@/components/ReportLink";
import { ScaleView } from "@/components/ScaleView";
import { Page } from "@/components/Shell";
import { Sheet, Spinner, Tile } from "@/components/kit";
import { errText, useApi } from "@/lib/api";
import { kindOf, uploadAsset, type Picked } from "@/lib/asset-upload";
import { useRenders } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import type { AudioItem, Render } from "@/lib/types";
import { useTheme } from "@/theme";
import { askRights } from "@/components/RightsGate";
import { PlusMenu } from "@/components/PlusMenu";
import type { Source } from "@/lib/device-pick";

type Up = { id: string; name: string; imageUrl: string; width?: number | null; height?: number | null; sizeBytes?: number | null };
type Tag = { id: string; name: string; kind: string; targetId: string };
type Target = { kind: "upload" | "render" | "audio"; id: string; label: string };
const fmtSize = (b?: number | null) => (!b ? null : b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const fmtSecs = (n?: number | null) => (n ? `${Math.round(n)}s` : null);
const TABS = ["All", "Pictures", "Videos", "Audio"] as const;

// The web's "Upload an asset" dialog: choose a file, name it, Upload. Upload asks the media upload agreement first.
function UploadDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const t = useTheme();
  const api = useApi();
  const { current } = useSession();
  const [file, setFile] = useState<Picked | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState<number | null>(null);
  const [err, setErr] = useState("");
  // iPhone cannot show a second pop-up (the file picker, the agreement) on top of this one: the dialog steps aside while it is up and comes back after.
  const [away, setAway] = useState(false);
  const aside = async <T,>(f: () => Promise<T>): Promise<T> => { setAway(true); await new Promise((r) => setTimeout(r, 450)); try { return await f(); } finally { setAway(false); } };
  useEffect(() => { if (open) { setFile(null); setName(""); setErr(""); setBusy(false); } }, [open]);
  async function choose(src?: Source) {
    setErr("");
    const r = await aside(() => pickDeviceDocs({ type: ["image/*", "video/*", "audio/*"], copyToCacheDirectory: true }, src).catch(() => null));
    if (!r || r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    const k = kindOf(a.name, a.mimeType ?? "");
    if (!k) { setErr("Assets holds pictures, videos and sounds. Documents go into a chat (Atlas, Core, Prompts or Treatment)."); return; }
    setFile({ uri: a.uri, name: a.name, size: a.size ?? 0, mime: a.mimeType ?? "", kind: k });
    if (!name.trim()) setName(a.name.replace(/\.[^.]+$/, "").slice(0, 80));
  }
  async function submit() {
    if (!file || busy) return;
    setBusy(true); setErr("");
    if (!(await aside(() => askRights()))) { setBusy(false); return; }
    try { await uploadAsset(api, file, name.trim() || "Asset", current?.id ?? null, setProg); onDone(); onClose(); } catch (e) { setErr(errText(e)); } finally { setBusy(false); setProg(null); }
  }
  const ready = !!file && !busy;
  return (
    <Modal visible={open && !away} transparent animationType="fade" onRequestClose={() => { if (!busy) onClose(); }}>
      <ScaleView>
        <Pressable style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "rgba(0,0,0,0.66)" }} onPress={() => !busy && onClose()} />
        <View pointerEvents="box-none" style={{ flex: 1, justifyContent: "center", padding: 16 }}>
          <View style={{ gap: 14, padding: 24, borderWidth: 1, borderColor: t.line2, borderRadius: 28, backgroundColor: t.bg }}>
            <Pressable accessibilityLabel="Close" onPress={onClose} disabled={busy} hitSlop={8} style={{ position: "absolute", top: 18, right: 18, zIndex: 2, width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" }}><X size={18} color={t.fg} /></Pressable>
            <Text style={{ color: t.fg, fontSize: 22, fontWeight: "700", paddingRight: 36 }}>Upload an asset</Text>
            <PlusMenu onSelect={(src) => void choose(src)}><Pressable disabled={busy} style={{ minHeight: 190, borderWidth: 1, borderStyle: "dashed", borderColor: t.line2, borderRadius: 20, backgroundColor: t.card, alignItems: "center", justifyContent: "center", gap: 4, padding: 16 }}>
              {file ? <><Music size={30} strokeWidth={1.5} color={t.muted} /><Text style={{ color: t.muted, fontSize: 13, textAlign: "center" }} numberOfLines={2}>{file.name}</Text></> : <><Text style={{ color: t.muted, fontSize: 15 }}>Choose a file</Text><Text style={{ color: t.muted2, fontSize: 13, textAlign: "center" }}>Pictures (PNG, JPEG, WebP), videos (MP4, MOV, WebM) or sounds (MP3, WAV, M4A, OGG).</Text></>}
            </Pressable></PlusMenu>
            <View style={{ gap: 6 }}>
              <Text style={{ color: t.muted, fontSize: 14 }}>Name</Text>
              <TextInput value={name} onChangeText={setName} maxLength={80} placeholder="e.g. Front view" placeholderTextColor={t.placeholder} style={{ height: 46, paddingHorizontal: 16, borderWidth: 1, borderColor: t.line2, borderRadius: 14, backgroundColor: t.input, color: t.fg, fontSize: 15 }} />
            </View>
            {err ? <Text style={{ color: t.danger, fontSize: 14 }}>{err}</Text> : null}
            <Pressable onPress={submit} disabled={!ready} style={{ minHeight: 46, borderRadius: 999, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", opacity: ready ? 1 : 0.45 }}><Text style={{ color: t.onAccent, fontSize: 16, fontWeight: "600" }}>{busy ? (prog != null && prog < 1 ? `Uploading… ${Math.round(prog * 100)}%` : "Checking…") : "Upload"}</Text></Pressable>
            {busy && prog != null ? <View style={{ height: 4, borderRadius: 4, overflow: "hidden", backgroundColor: t.line2 }}><View style={{ width: `${Math.round(prog * 100)}%`, height: 4, backgroundColor: t.accent }} /></View> : null}
          </View>
        </View>
      </ScaleView>
    </Modal>
  );
}

export default function Assets() {
  const t = useTheme();
  const api = useApi();
  const [tab, setTab] = useState<(typeof TABS)[number]>("All");
  const [pics, setPics] = useState<Up[] | null>(null);
  const [audio, setAudio] = useState<AudioItem[] | null>(null);
  const [find, setFind] = useState("");
  const [adding, setAdding] = useState(false);
  const [tags, setTags] = useState<Tag[]>([]);
  const [naming, setNaming] = useState<Target | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [nameErr, setNameErr] = useState("");
  const [openVideo, setOpenVideo] = useState<Render | null>(null);
  const videos = useRenders({ projectId: undefined, uploaded: true, limit: 60 });
  const load = useCallback(() => {
    api.get<{ items: Up[] }>("/api/uploads").then((r) => setPics(r.items ?? [])).catch(() => setPics([]));
    api.get<{ items: AudioItem[] }>("/api/audio?kind=upload").then((r) => setAudio(r.items ?? [])).catch(() => setAudio([]));
  }, [api]);
  const loadTags = useCallback(() => api.get<{ tags?: Tag[] }>("/api/tags").then((r) => setTags(r.tags ?? [])).catch(() => setTags([])), [api]);
  useEffect(() => { load(); loadTags(); }, [load, loadTags]);
  const namesOf = (kind: string, id: string) => tags.filter((x) => x.kind === kind && x.targetId === id);
  async function addName() {
    if (!naming) return;
    setNameErr("");
    try { await api.post("/api/tags", { name: nameDraft.trim().replace(/^@/, "").toLowerCase(), kind: naming.kind, targetId: naming.id }); setNameDraft(""); await loadTags(); } catch (e) { setNameErr(errText(e)); }
  }
  async function removeName(id: string) { try { await api.del(`/api/tags/${id}`); await loadTags(); } catch (e) { setNameErr(errText(e)); } }
  function removeAsset(target?: Target) {
    const n = target ?? naming;
    if (!n) return;
    Alert.alert(n.kind === "upload" ? `Delete "${n.label}" for good?` : `Move "${n.label}" to the Bin?`, n.kind === "upload" ? "This cannot be undone." : undefined, [{ text: "Cancel", style: "cancel" }, { text: n.kind === "upload" ? "Delete" : "Move to Bin", style: "destructive", onPress: async () => {
      try { if (n.kind === "upload") await api.del(`/api/uploads/${n.id}`); else if (n.kind === "render") await api.patch(`/api/generations/${n.id}`, { action: "trash" }); else await api.del(`/api/audio/${n.id}`); setNaming(null); load(); videos.reload(); loadTags(); } catch (e) { setNameErr(errText(e)); }
    } }]);
  }
  // Thumbnails load as you scroll (twenty-four, then twenty-four more): a few hundred at once trips the server's request limit and tiles stay blank.
  const [many, setMany] = useState(24);
  const lastGrow = useRef(0);
  const grow = useCallback((_t: number, bottom: number, contentH: number) => { if (contentH > 0 && bottom > contentH - 600 && Date.now() - lastGrow.current > 800) { lastGrow.current = Date.now(); setMany((n) => n + 24); } }, []);
  const [W, setW] = useState(0);
  const GAP = 6, cw = W ? Math.floor((W - GAP * 3) / 4) : 90;
  // One cell like the web's tile: the picture with a delete button on it, its file name, and its @names.
  const cell = (id: string, kind: Target["kind"], label: string, tile: ReactNode) => (
    <View key={id} style={{ width: cw }}>
      <View>
        {tile}
        {kind === "upload" ? <View style={{ position: "absolute", top: 4, left: 4, width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: t.line2, backgroundColor: t.bg, alignItems: "center", justifyContent: "center" }}><ReportLink kind="upload" targetId={id} note={label} size={13} box={24} /></View> : null}
        <Pressable accessibilityLabel={`Delete ${label}`} onPress={() => removeAsset({ kind, id, label })} hitSlop={8} style={{ position: "absolute", top: 4, right: 4, width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: t.line2, backgroundColor: t.bg, alignItems: "center", justifyContent: "center" }}><Trash2 size={13} color={t.fg} /></Pressable>
      </View>
      <Text numberOfLines={1} ellipsizeMode="middle" style={{ color: t.muted, fontSize: 11, marginTop: 6 }}>{label}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 6 }}>
        {namesOf(kind, id).map((x) => <Text key={x.id} style={{ color: t.fg, fontSize: 12, borderWidth: 1, borderColor: t.line2, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>@{x.name}</Text>)}
        <Pressable hitSlop={8} onPress={() => { setNameErr(""); setNameDraft(""); setNaming({ kind, id, label }); }} style={{ borderWidth: 1, borderStyle: "dashed", borderColor: t.line2, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}><Text style={{ color: t.muted, fontSize: 12 }}>+ @name</Text></Pressable>
      </View>
    </View>
  );
  const q = find.trim().toLowerCase().replace(/^@/, "");
  const showPics = tab === "All" || tab === "Pictures", showVids = tab === "All" || tab === "Videos", showAud = tab === "All" || tab === "Audio";
  const hit = (kind: string, id: string, caption: string) => !q || caption.toLowerCase().includes(q) || namesOf(kind, id).some((x) => x.name.includes(q));
  const pl = (pics ?? []).filter((u) => hit("upload", u.id, u.name));
  const vl = videos.items.filter((v) => hit("render", v.id, v.prompt ?? ""));
  const al = (audio ?? []).filter((a) => hit("audio", a.id, a.text ?? ""));
  const empty = pl.length + vl.length + al.length === 0;
  return (
    <Page onRefresh={() => Promise.allSettled([load(), loadTags(), videos.reload()])} title="Assets" onScrollWindow={grow}>
      <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24, marginTop: -4 }}>Pictures, videos and sounds for your projects. Upload them once and reuse them in every studio.</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Pressable onPress={() => setAdding(true)} style={{ height: 46, borderRadius: 999, backgroundColor: t.accent, paddingHorizontal: 20, flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Plus size={16} color={t.onAccent} /><Text style={{ color: t.onAccent, fontWeight: "600", fontSize: 16 }}>Upload</Text>
        </Pressable>
        <TextInput value={find} onChangeText={setFind} placeholder="Find by name or @name" placeholderTextColor={t.placeholder} style={{ flex: 1, height: 46, paddingVertical: 0, paddingHorizontal: 18, borderRadius: 23, borderWidth: 1, borderColor: t.line2, backgroundColor: t.input, color: t.fg, fontSize: 16 }} />
      </View>
      <GlassTabs equal padX={6} height={40} size={15} value={tab} onChange={setTab} items={TABS.map((x) => ({ id: x, label: x }))} />
      {pics === null ? <Spinner /> : empty ? (
        <View style={{ alignItems: "center", gap: 10, marginTop: 24 }}>
          <Text style={{ color: t.fg, fontSize: 22, fontWeight: "700", textAlign: "center" }}>No assets yet</Text>
          <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22, textAlign: "center", marginBottom: 8 }}>Pictures, videos and sounds you upload appear here, ready to use in every studio.</Text>
        </View>
      ) : (
        <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ gap: 16 }}>
          {showPics && pl.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: GAP, rowGap: 14 }}>{pl.slice(0, many).map((u) => cell(u.id, "upload", u.name, <Tile size={cw} thumb={{ type: "upload", id: u.id }} uri={u.imageUrl} />))}</View> : null}
          {showVids && vl.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: GAP, rowGap: 14 }}>{vl.slice(0, many).map((v) => cell(v.id, "render", v.prompt || "Video", <Tile size={cw} uri={null} onPress={() => setOpenVideo(v)}><Play size={20} color={t.muted} /></Tile>))}</View> : null}
          {showAud && al.length ? <View>{al.map((a) => <View key={a.id}><AudioRow item={a} /><Pressable onPress={() => { setNameErr(""); setNameDraft(""); setNaming({ kind: "audio", id: a.id, label: a.text ?? "Sound" }); }} style={{ flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", paddingVertical: 4 }}><AtSign size={13} color={t.muted} /><Text style={{ color: t.muted, fontSize: 13 }}>{namesOf("audio", a.id).map((x) => `@${x.name}`).join(" ") || "Add a name"}</Text></Pressable></View>)}</View> : null}
        </View>
      )}
      <RenderDetails item={openVideo} onClose={() => setOpenVideo(null)} onChanged={videos.reload} />
      <Sheet open={!!naming} onClose={() => setNaming(null)} title={naming?.label}>
        <Text style={{ color: t.muted, fontSize: 13, lineHeight: 19 }}>Type @name in a prompt box to use it. Letters, numbers, _ and -, up to 32 characters.</Text>
        {naming ? namesOf(naming.kind, naming.id).map((x) => <View key={x.id} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: t.line2, borderRadius: 12 }}><Text style={{ color: t.fg, fontSize: 15 }}>@{x.name}</Text><Pressable accessibilityLabel={`Remove @${x.name}`} onPress={() => removeName(x.id)} hitSlop={8}><X size={16} color={t.muted} /></Pressable></View>) : null}
        <TextInput value={nameDraft} onChangeText={setNameDraft} maxLength={40} autoCapitalize="none" placeholder="sophie" placeholderTextColor={t.placeholder} style={{ height: 46, paddingHorizontal: 16, borderWidth: 1, borderColor: t.line2, borderRadius: 14, backgroundColor: t.input, color: t.fg, fontSize: 15 }} />
        {nameErr ? <Text style={{ color: t.danger, fontSize: 14 }}>{nameErr}</Text> : null}
        <Pressable onPress={addName} disabled={!nameDraft.trim()} style={{ minHeight: 46, borderRadius: 999, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", opacity: nameDraft.trim() ? 1 : 0.45 }}><Text style={{ color: t.onAccent, fontSize: 16, fontWeight: "600" }}>Save name</Text></Pressable>
        <Pressable onPress={() => removeAsset()} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 44 }}><Trash2 size={16} color={t.danger} /><Text style={{ color: t.danger, fontSize: 15 }}>{naming?.kind === "upload" ? "Delete" : "Move to Bin"}</Text></Pressable>
      </Sheet>
      <UploadDialog open={adding} onClose={() => setAdding(false)} onDone={() => { load(); videos.reload(); }} />
    </Page>
  );
}
