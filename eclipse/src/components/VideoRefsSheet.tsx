// The picker behind Start frame, End frame and Ingredients, like the website's ReferencePicker: tabs Ingredients, Assets, My images, My videos and My audio
// (only the ones the chosen model takes), tap to pick up to the model's limit, and Upload a new picture.
import { Check, Music, Play, X, Upload } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/AppText";
import { Tile } from "@/components/kit";
import { ScaleView } from "@/components/ScaleView";
import { vw } from "@/lib/scale";
import { IngredientDialog } from "@/components/IngredientDialog";
import { useApi } from "@/lib/api";
import { useTheme } from "@/theme";

export type PicPick = { type: "upload" | "render"; id: string; label: string; url: string; sub?: string };
export type ClipPick = { type: "render"; id: string; label: string; url: string; sec: number | null };
export type SoundPick = { id: string; label: string };
type Tab = "ingredients" | "assets" | "images" | "library" | "vids" | "sounds";
const LABEL: Record<Tab, string> = { ingredients: "Ingredients", assets: "Assets", images: "Gallery", library: "Library", vids: "My videos", sounds: "My audio" };
const CELL = Math.floor((vw() - 24 - 46 - 20) / 3); // three pictures a row inside the dialog
const INGREDIENT_KINDS = ["character", "product", "scene"];

export function VideoRefsSheet({ open, onClose, title, projectId, pics, onPics, picMax, clips, onClips, clipMax, sounds, onSounds, soundMax, note, pictureTabsOnly }: {
  open: boolean; onClose: () => void; title: string; projectId?: string | null;
  note?: string; // the website's ReferencePicker line under the heading, replacing the usual one
  pictureTabsOnly?: boolean; // the website's picture picker has three tabs: Ingredients, Assets, My images
  pics: PicPick[]; onPics: (l: PicPick[]) => void; picMax: number;
  clips: ClipPick[]; onClips: (l: ClipPick[]) => void; clipMax: number;
  sounds: SoundPick[]; onSounds: (l: SoundPick[]) => void; soundMax: number;
}) {
  const t = useTheme();
  const api = useApi();
  const tabs: Tab[] = [
    ...(picMax > 0 ? ((pictureTabsOnly ? ["ingredients", "assets", "images"] : ["ingredients", "assets", "images", "library"]) as Tab[]) : []),
    ...(clipMax > 0 ? (["vids"] as Tab[]) : []),
    ...(soundMax > 0 ? (["sounds"] as Tab[]) : []),
  ];
  const [tab, setTab] = useState<Tab>(tabs[0] ?? "ingredients");
  const [uploads, setUploads] = useState<(PicPick & { kind: string })[]>([]);
  const [images, setImages] = useState<PicPick[]>([]);
  const [libraryImages, setLibraryImages] = useState<PicPick[]>([]);
  const [videos, setVideos] = useState<ClipPick[]>([]);
  const [audio, setAudio] = useState<SoundPick[]>([]);
  const [err, setErr] = useState("");
  const [adding, setAdding] = useState(false);
  const [addKind, setAddKind] = useState<"product" | "asset">("product");
  useEffect(() => { if (open && tabs.length && !tabs.includes(tab)) setTab(tabs[0]); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    api.get<{ items: { id: string; imageUrl: string; name: string; kind: string }[] }>("/api/uploads").then((r) => setUploads((r.items ?? []).filter((u) => u.imageUrl).map((u) => ({ type: "upload" as const, id: u.id, label: u.name, url: u.imageUrl, kind: u.kind })))).catch(() => {});
    api.get<{ items?: { id: string; kind: string; status: string; imageUrl: string | null; prompt: string; modelLabel?: string | null; durationSec: number | null; deletedAt: string | null }[] }>(`/api/generations?limit=60${projectId ? `&projectId=${projectId}` : ""}`).then((r) => {
      const l = (r.items ?? []).filter((g) => g.status === "completed" && !g.deletedAt);
      setImages(l.filter((g) => g.kind !== "video" && g.imageUrl).map((g) => ({ type: "render" as const, id: g.id, label: g.prompt.slice(0, 40), sub: g.modelLabel ?? "", url: g.imageUrl as string })));
      setVideos(l.filter((g) => g.kind === "video").map((g) => ({ type: "render" as const, id: g.id, label: g.prompt.slice(0, 40) || "Video", url: g.imageUrl ?? "", sec: g.durationSec })));
    }).catch(() => {});
    // Library: the pictures of every project, not only the one that is open.
    if (picMax > 0) api.get<{ items?: { id: string; kind: string; status: string; imageUrl: string | null; prompt: string; modelLabel?: string | null; deletedAt: string | null }[] }>("/api/generations?limit=60").then((r) => {
      setLibraryImages((r.items ?? []).filter((g) => g.status === "completed" && !g.deletedAt && g.kind !== "video" && g.imageUrl).map((g) => ({ type: "render" as const, id: g.id, label: g.prompt.slice(0, 40), sub: g.modelLabel ?? "", url: g.imageUrl as string })));
    }).catch(() => {});
    if (soundMax > 0) api.get<{ items?: { id: string; status: string; text: string; modelLabel: string }[] }>("/api/audio").then((r) => setAudio((r.items ?? []).filter((a) => a.status === "completed").map((a) => ({ id: a.id, label: a.text?.slice(0, 40) || a.modelLabel })))).catch(() => {});
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const togglePic = (p: PicPick) => {
    if (picMax === 1) { onPics([p]); onClose(); return; }
    const on = pics.some((x) => x.id === p.id);
    if (on) onPics(pics.filter((x) => x.id !== p.id)); else if (pics.length >= picMax) setErr(`This model takes up to ${picMax} pictures.`); else { setErr(""); onPics([...pics, p]); }
  };
  const toggleClip = (c: ClipPick) => {
    if (clipMax === 1) { onClips(clips.some((x) => x.id === c.id) ? [] : [c]); return; }
    const on = clips.some((x) => x.id === c.id);
    if (on) onClips(clips.filter((x) => x.id !== c.id)); else if (clips.length >= clipMax) setErr(`This model takes up to ${clipMax} clips.`); else { setErr(""); onClips([...clips, c]); }
  };
  const toggleSound = (s: SoundPick) => {
    const on = sounds.some((x) => x.id === s.id);
    if (on) onSounds(sounds.filter((x) => x.id !== s.id)); else if (sounds.length >= soundMax) setErr(`This model takes up to ${soundMax} sounds.`); else { setErr(""); onSounds([...sounds, s]); }
  };
  // A new upload joins the picture list when it is added (the sheet is closed first so one pop-up is up at a time).
  function added(u: { id: string; name: string; imageUrl: string } | null) {
    if (!u) return;
    if (picMax === 1) { onPics([{ type: "upload", id: u.id, label: u.name, url: u.imageUrl }]); return; }
    if (pics.length >= picMax) return;
    onPics([...pics, { type: "upload", id: u.id, label: u.name, url: u.imageUrl }]);
  }
  const tick = <View style={{ position: "absolute", right: 4, top: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}><Check size={13} color={t.onAccent} /></View>;
  const pictureList: PicPick[] = tab === "images" ? images : tab === "library" ? libraryImages : (uploads as PicPick[]).filter((u) => (tab === "ingredients" ? INGREDIENT_KINDS.includes((u as PicPick & { kind: string }).kind) : (u as PicPick & { kind: string }).kind === "asset"));
  const showUpload = tab === "ingredients" || tab === "assets";
  return (
    <>
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
    <ScaleView>
    <View style={{ flex: 1, justifyContent: "center", padding: 12 }}>
    <Pressable accessibilityLabel="Close" onPress={onClose} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.55)" }} />
    <View style={{ maxHeight: "90%", borderRadius: 28, backgroundColor: t.card, borderWidth: 1, borderColor: t.line, paddingTop: 22, paddingHorizontal: 22, paddingBottom: 18, gap: 12 }}>
      <Text style={{ color: t.fg, fontSize: 22, fontWeight: "700", paddingRight: 56 }}>{title === "Ingredients" ? "Choose ingredients" : title}</Text>
      <Pressable accessibilityLabel="Close" onPress={onClose} hitSlop={10} style={{ position: "absolute", top: 16, right: 16, width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><X size={20} color={t.fg} /></Pressable>
      {note ? <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22 }}>{note}</Text> : null}
      {!note ? <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22 }}>
        {`Choose up to ${[picMax > 0 ? `${picMax} ${picMax === 1 ? "picture" : "pictures"}` : "", clipMax > 0 ? `${clipMax} of your ${clipMax === 1 ? "video" : "videos"}` : "", soundMax > 0 ? `${soundMax} ${soundMax === 1 ? "sound" : "sounds"}` : ""].filter(Boolean).join(" and ")}. The model uses them as a starting point for your prompt. `}
        {[picMax > 0 ? [pics.length, picMax, "pictures"] : null, clipMax > 0 ? [clips.length, clipMax, "videos"] : null, soundMax > 0 ? [sounds.length, soundMax, "sounds"] : null].filter(Boolean).map((x, i, a) => { const [n, m, w] = x as [number, number, string]; return <Text key={w} style={{ color: t.fg, fontWeight: "700", fontSize: 15 }}>{`${n} of ${m}`}<Text style={{ color: t.muted, fontWeight: "400", fontSize: 15 }}>{` ${w}${i < a.length - 1 ? ", " : " chosen."}`}</Text></Text>; })}
      </Text> : null}
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingBottom: 4 }}>
      {tabs.length > 1 ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
          {tabs.map((k) => (
            <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} onPress={() => setTab(k)} style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: tab === k ? t.accent : t.line2, backgroundColor: tab === k ? t.active : "transparent", alignItems: "center", justifyContent: "center" }}>
              <Text style={{ color: t.fg, fontSize: 15, fontWeight: "500" }}>{LABEL[k]}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {err ? <Text style={{ color: t.danger, fontSize: 15 }}>{err}</Text> : null}
      {tab === "vids" ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {!videos.length ? <Text style={{ color: t.muted, fontSize: 15 }}>You have no videos yet. Make one in Video Studio.</Text> : null}
          {videos.map((c) => <View key={c.id} accessibilityRole="checkbox" accessibilityState={{ checked: clips.some((x) => x.id === c.id) }}><Tile size={CELL} uri={c.url || null} onPress={() => toggleClip(c)} badge={clips.some((x) => x.id === c.id) ? tick : undefined}>{!c.url ? <Play size={18} color={t.muted} /> : null}</Tile></View>)}
        </View>
      ) : tab === "sounds" ? (
        <View style={{ gap: 6 }}>
          {!audio.length ? <Text style={{ color: t.muted, fontSize: 15 }}>No sounds yet.</Text> : null}
          {audio.map((s) => (
            <Pressable key={s.id} accessibilityRole="checkbox" accessibilityState={{ checked: sounds.some((x) => x.id === s.id) }} onPress={() => toggleSound(s)} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, padding: 10, borderRadius: 999, borderWidth: 1, borderColor: sounds.some((x) => x.id === s.id) ? t.accent : t.line }}>
              <Music size={16} color={t.fg} /><Text numberOfLines={1} style={{ color: t.fg, fontSize: 15, flex: 1 }}>{s.label}</Text>{sounds.some((x) => x.id === s.id) ? <Check size={16} color={t.accent} /> : null}
            </Pressable>
          ))}
        </View>
      ) : (
        <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 10, rowGap: 12 }}>
            {pictureList.slice(0, 60).map((p) => {
              const on = pics.some((x) => x.id === p.id);
              return <View key={`${p.type}${p.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={{ width: CELL }}><Tile size={CELL} uri={p.url} thumb={{ type: p.type, id: p.id }} onPress={() => togglePic(p)} badge={on ? tick : undefined} /><Text numberOfLines={1} style={{ color: t.fg, fontSize: 13, marginTop: 4 }}>{p.label}</Text>{p.sub ? <Text numberOfLines={1} style={{ color: t.muted, fontSize: 12 }}>{p.sub}</Text> : null}</View>;
            })}
          </View>
          {!pictureList.length ? <Text style={{ color: t.muted, fontSize: 15 }}>{tab === "images" || tab === "library" ? "You have no finished images yet." : `Nothing here yet. Add pictures on the Ingredients page.`}</Text> : null}
          {showUpload ? <Pressable onPress={() => { setErr(""); setAddKind(tab === "assets" ? "asset" : "product"); onClose(); setAdding(true); }} disabled={pics.length >= picMax} accessibilityRole="button" style={{ minHeight: 46, borderRadius: 999, borderWidth: 1, borderStyle: "dashed", borderColor: t.line2, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 }}><Upload size={16} color={t.fg} /><Text style={{ color: t.fg, fontSize: 17 }}>Upload a new picture</Text></Pressable> : null}
        </>
      )}
      </ScrollView>
      <Pressable accessibilityRole="button" onPress={onClose} style={{ height: 52, borderRadius: 999, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.onAccent, fontSize: 17, fontWeight: "600" }}>Done</Text></Pressable>
    </View>
    </View>
    </ScaleView>
    </Modal>
    <IngredientDialog open={adding} initial={addKind} kinds={addKind === "asset" ? ["asset"] : ["character", "product", "scene"]} onClose={() => setAdding(false)} onDone={added} />
    </>
  );
}
