import * as DocumentPicker from "expo-document-picker";
import { Check, Music, Plus, X } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Modal, Pressable, TextInput, View } from "react-native";
import { Text } from "@/components/AppText";
import { AudioRow } from "@/components/AudioRow";
import { RenderGrid, gridSize } from "@/components/Grid";
import { ScaleView } from "@/components/ScaleView";
import { Page } from "@/components/Shell";
import { Chip, Spinner, Tile } from "@/components/kit";
import { errText, useApi } from "@/lib/api";
import { kindOf, uploadAsset, type Picked } from "@/lib/asset-upload";
import { useRenders } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import type { AudioItem } from "@/lib/types";
import { useTheme } from "@/theme";

type Up = { id: string; name: string; imageUrl: string };
const TABS = ["All", "Pictures", "Videos", "Audio"] as const;

// The web's "Upload an asset" dialog: choose a file, name it, tick the rights box, Upload.
function UploadDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const t = useTheme();
  const api = useApi();
  const { current } = useSession();
  const [file, setFile] = useState<Picked | null>(null);
  const [name, setName] = useState("");
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { if (open) { setFile(null); setName(""); setRights(false); setErr(""); setBusy(false); } }, [open]);
  async function choose() {
    setErr("");
    const r = await DocumentPicker.getDocumentAsync({ type: ["image/*", "video/*", "audio/*"], copyToCacheDirectory: true }).catch(() => null);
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
    try { await uploadAsset(api, file, name.trim() || "Asset", current?.id ?? null); onDone(); onClose(); } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  }
  const ready = !!file && rights && !busy;
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => { if (!busy) onClose(); }}>
      <ScaleView>
        <Pressable style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "rgba(0,0,0,0.66)" }} onPress={() => !busy && onClose()} />
        <View pointerEvents="box-none" style={{ flex: 1, justifyContent: "center", padding: 16 }}>
          <View style={{ gap: 14, padding: 24, borderWidth: 1, borderColor: t.line2, borderRadius: 28, backgroundColor: t.bg }}>
            <Pressable accessibilityLabel="Close" onPress={onClose} disabled={busy} hitSlop={8} style={{ position: "absolute", top: 18, right: 18, zIndex: 2, width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" }}><X size={18} color={t.fg} /></Pressable>
            <Text style={{ color: t.fg, fontSize: 22, fontWeight: "700", paddingRight: 36 }}>Upload an asset</Text>
            <Pressable onPress={choose} disabled={busy} style={{ minHeight: 190, borderWidth: 1, borderStyle: "dashed", borderColor: t.line2, borderRadius: 20, backgroundColor: t.card, alignItems: "center", justifyContent: "center", gap: 4, padding: 16 }}>
              {file ? <><Music size={30} strokeWidth={1.5} color={t.muted} /><Text style={{ color: t.muted, fontSize: 13, textAlign: "center" }} numberOfLines={2}>{file.name}</Text></> : <><Text style={{ color: t.muted, fontSize: 15 }}>Choose a file</Text><Text style={{ color: t.muted2, fontSize: 13, textAlign: "center" }}>Pictures (PNG, JPEG, WebP), videos (MP4, MOV, WebM) or sounds (MP3, WAV, M4A, OGG).</Text></>}
            </Pressable>
            <View style={{ gap: 6 }}>
              <Text style={{ color: t.muted, fontSize: 14 }}>Name</Text>
              <TextInput value={name} onChangeText={setName} maxLength={80} placeholder="e.g. Front view" placeholderTextColor={t.placeholder} style={{ height: 46, paddingHorizontal: 16, borderWidth: 1, borderColor: t.line2, borderRadius: 14, backgroundColor: t.input, color: t.fg, fontSize: 15 }} />
            </View>
            <Pressable onPress={() => setRights(!rights)} style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
              <View style={{ width: 18, height: 18, marginTop: 1, borderRadius: 4, borderWidth: 1, borderColor: rights ? t.accent : t.line2, backgroundColor: rights ? t.accent : "transparent", alignItems: "center", justifyContent: "center" }}>{rights ? <Check size={13} color={t.onAccent} /> : null}</View>
              <Text style={{ flex: 1, color: t.muted, fontSize: 13, lineHeight: 18 }}>I have the right to use this file, and it is not someone's likeness or voice used to deceive.</Text>
            </Pressable>
            {err ? <Text style={{ color: t.danger, fontSize: 14 }}>{err}</Text> : null}
            <Pressable onPress={submit} disabled={!ready} style={{ minHeight: 46, borderRadius: 23, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", opacity: ready ? 1 : 0.45 }}><Text style={{ color: t.onAccent, fontSize: 16, fontWeight: "600" }}>{busy ? "Uploading…" : "Upload"}</Text></Pressable>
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
  const videos = useRenders({ projectId: undefined, uploaded: true, limit: 60 });
  const load = useCallback(() => {
    api.get<{ items: Up[] }>("/api/uploads").then((r) => setPics(r.items ?? [])).catch(() => setPics([]));
    api.get<{ items: AudioItem[] }>("/api/audio?kind=upload").then((r) => setAudio(r.items ?? [])).catch(() => setAudio([]));
  }, [api]);
  useEffect(() => { load(); }, [load]);
  const size = gridSize();
  const q = find.trim().toLowerCase().replace(/^@/, "");
  const showPics = tab === "All" || tab === "Pictures", showVids = tab === "All" || tab === "Videos", showAud = tab === "All" || tab === "Audio";
  const pl = (pics ?? []).filter((u) => !q || u.name.toLowerCase().includes(q));
  const empty = pl.length + videos.items.length + (audio?.length ?? 0) === 0;
  return (
    <Page title="Assets">
      <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24, marginTop: -4 }}>Pictures, videos and sounds for your projects. Upload them once and reuse them in every studio.</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Pressable onPress={() => setAdding(true)} style={{ height: 46, borderRadius: 23, backgroundColor: t.accent, paddingHorizontal: 20, flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Plus size={16} color={t.onAccent} /><Text style={{ color: t.onAccent, fontWeight: "600", fontSize: 16 }}>Upload</Text>
        </Pressable>
        <TextInput value={find} onChangeText={setFind} placeholder="Find by name or @name" placeholderTextColor={t.placeholder} style={{ flex: 1, maxWidth: 260, minHeight: 38, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.input, color: t.fg, fontSize: 14 }} />
      </View>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>{TABS.map((x) => <Chip key={x} label={x} active={tab === x} onPress={() => setTab(x)} />)}</View>
      {pics === null ? <Spinner /> : empty ? (
        <View style={{ alignItems: "center", gap: 10, marginTop: 24 }}>
          <Text style={{ color: t.fg, fontSize: 22, fontWeight: "700", textAlign: "center" }}>No assets yet</Text>
          <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22, textAlign: "center", marginBottom: 8 }}>Pictures, videos and sounds you upload appear here, ready to use in every studio.</Text>
        </View>
      ) : (
        <View style={{ gap: 16 }}>
          {showPics && pl.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{pl.map((u) => <Tile key={u.id} size={size} uri={u.imageUrl} />)}</View> : null}
          {showVids && videos.items.length ? <RenderGrid items={videos.items} onChanged={videos.reload} /> : null}
          {showAud && audio?.length ? <View>{audio.map((a) => <AudioRow key={a.id} item={a} />)}</View> : null}
        </View>
      )}
      <UploadDialog open={adding} onClose={() => setAdding(false)} onDone={() => { load(); videos.reload(); }} />
    </Page>
  );
}
