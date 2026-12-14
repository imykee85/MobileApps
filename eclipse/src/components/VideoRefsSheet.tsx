// The picker behind Start frame, End frame and Ingredients, like the website's ReferencePicker: tabs Ingredients, Assets, My images, My videos and My audio
// (only the ones the chosen model takes), tap to pick up to the model's limit, and Upload a new picture.
import { Check, Music, Play } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/AppText";
import { Sheet, Tile } from "@/components/kit";
import { IngredientDialog } from "@/components/IngredientDialog";
import { useApi } from "@/lib/api";
import { useTheme } from "@/theme";

export type PicPick = { type: "upload" | "render"; id: string; label: string; url: string };
export type ClipPick = { type: "render"; id: string; label: string; url: string; sec: number | null };
export type SoundPick = { id: string; label: string };
type Tab = "ingredients" | "assets" | "images" | "vids" | "sounds";
const LABEL: Record<Tab, string> = { ingredients: "Ingredients", assets: "Assets", images: "My images", vids: "My videos", sounds: "My audio" };
const INGREDIENT_KINDS = ["character", "product", "scene"];

export function VideoRefsSheet({ open, onClose, title, projectId, pics, onPics, picMax, clips, onClips, clipMax, sounds, onSounds, soundMax }: {
  open: boolean; onClose: () => void; title: string; projectId?: string | null;
  pics: PicPick[]; onPics: (l: PicPick[]) => void; picMax: number;
  clips: ClipPick[]; onClips: (l: ClipPick[]) => void; clipMax: number;
  sounds: SoundPick[]; onSounds: (l: SoundPick[]) => void; soundMax: number;
}) {
  const t = useTheme();
  const api = useApi();
  const tabs: Tab[] = [
    ...(picMax > 0 ? (["ingredients", "assets", "images"] as Tab[]) : []),
    ...(clipMax > 0 ? (["vids"] as Tab[]) : []),
    ...(soundMax > 0 ? (["sounds"] as Tab[]) : []),
  ];
  const [tab, setTab] = useState<Tab>(tabs[0] ?? "ingredients");
  const [uploads, setUploads] = useState<(PicPick & { kind: string })[]>([]);
  const [images, setImages] = useState<PicPick[]>([]);
  const [videos, setVideos] = useState<ClipPick[]>([]);
  const [audio, setAudio] = useState<SoundPick[]>([]);
  const [err, setErr] = useState("");
  const [adding, setAdding] = useState(false);
  useEffect(() => { if (open && tabs.length && !tabs.includes(tab)) setTab(tabs[0]); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    api.get<{ items: { id: string; imageUrl: string; name: string; kind: string }[] }>("/api/uploads").then((r) => setUploads((r.items ?? []).filter((u) => u.imageUrl).map((u) => ({ type: "upload" as const, id: u.id, label: u.name, url: u.imageUrl, kind: u.kind })))).catch(() => {});
    api.get<{ items?: { id: string; kind: string; status: string; imageUrl: string | null; prompt: string; durationSec: number | null; deletedAt: string | null }[] }>(`/api/generations?limit=60${projectId ? `&projectId=${projectId}` : ""}`).then((r) => {
      const l = (r.items ?? []).filter((g) => g.status === "completed" && !g.deletedAt);
      setImages(l.filter((g) => g.kind !== "video" && g.imageUrl).map((g) => ({ type: "render" as const, id: g.id, label: g.prompt.slice(0, 40), url: g.imageUrl as string })));
      setVideos(l.filter((g) => g.kind === "video").map((g) => ({ type: "render" as const, id: g.id, label: g.prompt.slice(0, 40) || "Video", url: g.imageUrl ?? "", sec: g.durationSec })));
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
  const pictureList: PicPick[] = tab === "images" ? images : (uploads as PicPick[]).filter((u) => (tab === "ingredients" ? INGREDIENT_KINDS.includes((u as PicPick & { kind: string }).kind) : (u as PicPick & { kind: string }).kind === "asset"));
  const showUpload = tab === "ingredients" || tab === "assets";
  return (
    <>
    <Sheet open={open} onClose={onClose} tall title={title}>
      {tabs.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 6 }}>
          {tabs.map((k) => (
            <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} onPress={() => setTab(k)} style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: tab === k ? t.fg : t.line2, backgroundColor: tab === k ? t.fg : "transparent", alignItems: "center", justifyContent: "center" }}>
              <Text style={{ color: tab === k ? t.bg : t.fg, fontSize: 15, fontWeight: "600" }}>{LABEL[k]}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      {err ? <Text style={{ color: t.danger, fontSize: 15 }}>{err}</Text> : null}
      {tab === "vids" ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {!videos.length ? <Text style={{ color: t.muted, fontSize: 15 }}>You have no videos yet. Make one in Video Studio.</Text> : null}
          {videos.map((c) => <Pressable key={c.id} accessibilityRole="checkbox" accessibilityState={{ checked: clips.some((x) => x.id === c.id) }} onPress={() => toggleClip(c)}><Tile size={92} uri={c.url || null} badge={clips.some((x) => x.id === c.id) ? tick : undefined}>{!c.url ? <Play size={18} color={t.muted} /> : null}</Tile></Pressable>)}
        </View>
      ) : tab === "sounds" ? (
        <View style={{ gap: 6 }}>
          {!audio.length ? <Text style={{ color: t.muted, fontSize: 15 }}>No sounds yet.</Text> : null}
          {audio.map((s) => (
            <Pressable key={s.id} accessibilityRole="checkbox" accessibilityState={{ checked: sounds.some((x) => x.id === s.id) }} onPress={() => toggleSound(s)} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: sounds.some((x) => x.id === s.id) ? t.accent : t.line }}>
              <Music size={16} color={t.fg} /><Text numberOfLines={1} style={{ color: t.fg, fontSize: 15, flex: 1 }}>{s.label}</Text>{sounds.some((x) => x.id === s.id) ? <Check size={16} color={t.accent} /> : null}
            </Pressable>
          ))}
        </View>
      ) : (
        <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {pictureList.slice(0, 60).map((p) => {
              const on = pics.some((x) => x.id === p.id);
              return <Pressable key={`${p.type}${p.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => togglePic(p)}><Tile size={92} uri={p.url} badge={on ? tick : undefined} /></Pressable>;
            })}
          </View>
          {!pictureList.length ? <Text style={{ color: t.muted, fontSize: 15 }}>{tab === "images" ? "You have no finished images yet." : `Nothing here yet. Add pictures with Upload a new picture.`}</Text> : null}
          {showUpload ? <Pressable onPress={() => { setErr(""); onClose(); setAdding(true); }} accessibilityRole="button" style={{ minHeight: 46, borderRadius: 14, borderWidth: 1, borderStyle: "dashed", borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 17 }}>+ Upload a new picture</Text></Pressable> : null}
        </>
      )}
    </Sheet>
    <IngredientDialog open={adding} initial="product" onClose={() => setAdding(false)} onDone={added} />
    </>
  );
}
