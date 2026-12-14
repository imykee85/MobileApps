import { Check, Music, Play, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { Sheet, Tile } from "@/components/kit";
import { useApi } from "@/lib/api";
import { IngredientDialog } from "@/components/IngredientDialog";
import { useTheme } from "@/theme";

// The picker behind Start frame, End frame and Ingredients (website ReferencePicker): pictures (your Assets and finished images), your videos and your sounds, with the limits the chosen model takes.
export type PicPick = { type: "upload" | "render"; id: string; label: string; url: string };
export type ClipPick = { type: "render"; id: string; label: string; url: string; sec: number | null };
export type SoundPick = { id: string; label: string };
type Tab = "pics" | "vids" | "sounds";

export function VideoRefsSheet({ open, onClose, title, projectId, pics, onPics, picMax, clips, onClips, clipMax, sounds, onSounds, soundMax }: {
  open: boolean; onClose: () => void; title: string; projectId?: string | null;
  pics: PicPick[]; onPics: (l: PicPick[]) => void; picMax: number;
  clips: ClipPick[]; onClips: (l: ClipPick[]) => void; clipMax: number;
  sounds: SoundPick[]; onSounds: (l: SoundPick[]) => void; soundMax: number;
}) {
  const t = useTheme();
  const api = useApi();
  const [adding, setAdding] = useState(false);
  const tabs = ([picMax > 0 ? "pics" : null, clipMax > 0 ? "vids" : null, soundMax > 0 ? "sounds" : null].filter(Boolean)) as Tab[];
  const [tab, setTab] = useState<Tab>("pics");
  const [uploads, setUploads] = useState<PicPick[]>([]);
  const [images, setImages] = useState<PicPick[]>([]);
  const [videos, setVideos] = useState<ClipPick[]>([]);
  const [audio, setAudio] = useState<SoundPick[]>([]);
  const [err, setErr] = useState("");
  useEffect(() => { if (tabs.length && !tabs.includes(tab)) setTab(tabs[0]); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    api.get<{ items: { id: string; imageUrl: string; name: string }[] }>("/api/uploads").then((r) => setUploads((r.items ?? []).filter((u) => u.imageUrl).map((u) => ({ type: "upload" as const, id: u.id, label: u.name, url: u.imageUrl })))).catch(() => {});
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
  // The web's "Upload a new picture" opens the Add dialog (three ingredient kinds, Name, Upload). The sheet closes first so only one pop-up is up; the new picture is ticked when it is added.
  function fromPhone() { setErr(""); onClose(); setAdding(true); }
  function added(u: { id: string; name: string; imageUrl: string } | null) {
    if (!u) return;
    if (picMax === 1) { onPics([{ type: "upload", id: u.id, label: u.name, url: u.imageUrl }]); return; }
    if (pics.length >= picMax) return;
    onPics([...pics, { type: "upload", id: u.id, label: u.name, url: u.imageUrl }]);
  }
  const tick = <View style={{ position: "absolute", right: 4, top: 4, width: 20, height: 20, borderRadius: 10, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}><Check size={12} color={t.onAccent} /></View>;
  const label = { pics: "Pictures", vids: "My videos", sounds: "My audio" };
  return (
    <>
    <Sheet open={open} onClose={onClose} tall>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ color: t.fg, fontSize: 18, fontWeight: "700" }}>{title}</Text>
      </View>
      {tabs.length > 1 ? (
        <View style={{ flexDirection: "row", padding: 3, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}>
          {tabs.map((k) => <Pressable key={k} onPress={() => setTab(k)} style={{ flex: 1, paddingVertical: 8, borderRadius: 999, alignItems: "center", backgroundColor: tab === k ? t.fg : "transparent" }}><Text style={{ color: tab === k ? t.bg : t.muted, fontSize: 14, fontWeight: "600" }}>{label[k]}</Text></Pressable>)}
        </View>
      ) : null}
      {err ? <Text style={{ color: t.danger, fontSize: 14 }}>{err}</Text> : null}
      {tab === "pics" ? (
        <>
          <Pressable onPress={fromPhone} style={{ height: 44, borderRadius: 14, borderWidth: 1, borderStyle: "dashed", borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 15 }}>+ Upload from your phone</Text></Pressable>
          {[["YOUR ASSETS", uploads], ["MY IMAGES", images]].map(([h, l]) => (l as PicPick[]).length ? (
            <View key={h as string} style={{ gap: 8 }}>
              <Text style={{ color: t.muted2, fontSize: 12, fontWeight: "700", letterSpacing: 1.1 }}>{h as string}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {(l as PicPick[]).slice(0, 60).map((p) => <Tile key={`${p.type}${p.id}`} size={92} uri={p.url} onPress={() => togglePic(p)} badge={pics.some((x) => x.id === p.id) ? tick : undefined} />)}
              </View>
            </View>
          ) : null)}
        </>
      ) : tab === "vids" ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {!videos.length ? <Text style={{ color: t.muted, fontSize: 15 }}>No videos yet.</Text> : null}
          {videos.map((c) => <Tile key={c.id} size={92} uri={c.url || null} onPress={() => toggleClip(c)} badge={clips.some((x) => x.id === c.id) ? tick : undefined}>{!c.url ? <Play size={18} color={t.muted} /> : null}</Tile>)}
        </View>
      ) : (
        <View style={{ gap: 6 }}>
          {!audio.length ? <Text style={{ color: t.muted, fontSize: 15 }}>No sounds yet.</Text> : null}
          {audio.map((s) => (
            <Pressable key={s.id} onPress={() => toggleSound(s)} style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: sounds.some((x) => x.id === s.id) ? t.accent : t.line }}>
              <Music size={16} color={t.fg} /><Text numberOfLines={1} style={{ color: t.fg, fontSize: 15, flex: 1 }}>{s.label}</Text>{sounds.some((x) => x.id === s.id) ? <Check size={16} color={t.accent} /> : null}
            </Pressable>
          ))}
        </View>
      )}
    </Sheet>
    <IngredientDialog open={adding} initial="product" onClose={() => setAdding(false)} onDone={added} />
    </>
  );
}
