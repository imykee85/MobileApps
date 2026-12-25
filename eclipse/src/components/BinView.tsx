import { Image } from "expo-image";
import { Clock, RotateCcw, Trash2, X } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { AudioRow } from "@/components/AudioRow";
import { LoopClip } from "@/components/LoopClip";
import { ScaleView } from "@/components/ScaleView";
import { Spinner } from "@/components/kit";
import { errText, useApi, useAuthHeaders } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { LIGHT_INK, useAppearance } from "@/lib/appearance";
import { sidePad, vw } from "@/lib/scale";
import type { AudioItem, Project, Render } from "@/lib/types";
import { useTheme } from "@/theme";

// The Bin, copied from the website's dashboard: two sections (Projects, Media) and an Empty bin button. Projects show as the folder cards with Restore and Delete forever;
// Media lists deleted pictures and videos (with the project each came from) and deleted sounds, each with Restore and a two-step Delete forever.
const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - +new Date(iso)) / 60000));
  if (m < 1) return "just now"; if (m < 60) return `${m} min ago`; const h = Math.round(m / 60); if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.round(h / 24); return `${d} day${d === 1 ? "" : "s"} ago`;
};

// The small cached copy of a deleted picture; if it cannot be read the full picture is used once.
function BinPic({ id, full, headers }: { id: string; full: string; headers?: Record<string, string> }) {
  const [big, setBig] = useState(false);
  return <Image source={big ? { uri: full } : { uri: `${API_URL}/api/generations/${id}/thumb`, headers }} onError={() => setBig(true)} recyclingKey={id} cachePolicy="disk" transition={0} style={{ width: "100%", height: "100%" }} contentFit="cover" />;
}

function Pill({ label, icon, onPress, danger, disabled, small }: { label: string; icon?: React.ReactNode; onPress: () => void; danger?: boolean; disabled?: boolean; small?: boolean }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: small ? 5 : 8, paddingHorizontal: small ? 9 : 14, borderRadius: 999, borderWidth: 1, borderColor: danger ? "rgba(255,107,107,0.4)" : t.line2, opacity: disabled ? 0.5 : 1 }}>
      {icon}
      <Text style={{ color: danger ? t.danger : t.fg, fontSize: small ? 12 : 13, fontWeight: "500" }}>{label}</Text>
    </Pressable>
  );
}

export function BinView({ query, projects, onChanged, initialSection, projectFilter, onClearFilter }: { query: string; projects: Project[]; onChanged: () => void; initialSection?: "projects" | "media"; projectFilter?: string | null; onClearFilter?: () => void }) {
  const t = useTheme();
  const api = useApi();
  const headers = useAuthHeaders();
  const { folder } = useAppearance();
  const [section, setSection] = useState<"projects" | "media">(initialSection ?? "projects");
  useEffect(() => { if (initialSection) setSection(initialSection); }, [initialSection]);
  const [bin, setBin] = useState<Project[] | null>(null);
  const [renders, setRenders] = useState<Render[] | null>(null);
  const [audio, setAudio] = useState<AudioItem[] | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [emptying, setEmptying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const [total, setTotal] = useState(0);
  const q = query.trim().toLowerCase();
  const names = new Map(projects.map((p) => [p.id, p]));

  const loadProjects = useCallback(() => api.get<Project[]>("/api/projects").then((l) => setBin((Array.isArray(l) ? l : []).filter((p) => p.deletedAt))).catch(() => setBin([])), [api]);
  const loadRenders = useCallback(() => api.get<{ items?: Render[] }>(`/api/generations?bin=1&limit=100${projectFilter ? `&projectId=${projectFilter}` : ""}`).then((r) => setRenders(r.items ?? [])).catch(() => setRenders([])), [api, projectFilter]);
  const loadAudio = useCallback(() => api.get<{ items?: AudioItem[] }>("/api/audio?bin=1").then((r) => setAudio(r.items ?? [])).catch(() => setAudio([])), [api]);
  useEffect(() => { void loadProjects(); }, [loadProjects]);
  useEffect(() => { if (section === "media") { void loadRenders(); void loadAudio(); } }, [section, loadRenders, loadAudio]);

  async function act(fn: () => Promise<unknown>, reload: () => unknown) {
    setError("");
    try { await fn(); setConfirm(null); await reload(); onChanged(); } catch (e) { setError(errText(e)); }
  }

  async function emptyBin() {
    setBusy(true); setError(""); setDone(0); setTotal(0);
    try {
      const jobs: (() => Promise<unknown>)[] = [];
      const ids = async (path: string) => { const r = await api.get<{ items?: { id: string }[] }>(path).catch(() => ({ items: [] as { id: string }[] })); return (r.items ?? []).map((x) => x.id); };
      const ps = (await api.get<Project[]>("/api/projects").catch(() => [] as Project[])).filter((p) => p.deletedAt);
      for (const p of ps) jobs.push(() => api.del(`/api/projects/${p.id}`));
      for (const id of await ids("/api/generations?bin=1&limit=100")) jobs.push(() => api.del(`/api/generations/${id}`));
      for (const id of await ids("/api/audio?bin=1")) jobs.push(() => api.del(`/api/audio/${id}?forever=1`));
      setTotal(jobs.length);
      for (let i = 0; i < jobs.length; i += 6) await Promise.allSettled(jobs.slice(i, i + 6).map(async (j) => { try { await j(); } finally { setDone((n) => n + 1); } }));
      await Promise.all([loadProjects(), loadRenders(), loadAudio()]);
      onChanged();
    } catch (e) { setError(errText(e)); }
    setBusy(false); setEmptying(false);
  }

  const ink = "#0b3a5c";
  const fInk = folder === "default" ? ink : LIGHT_INK.includes(folder) ? "#ffffff" : "#14141a";
  const site = (p: string) => `${API_URL}${p}`;
  const shownProjects = (bin ?? []).filter((p) => !q || p.name.toLowerCase().includes(q));
  const shownRenders = (renders ?? []).filter((g) => !q || g.prompt.toLowerCase().includes(q));
  const shownAudio = (audio ?? []).filter((a) => !q || a.text.toLowerCase().includes(q) || (a.voiceName ?? "").toLowerCase().includes(q));
  const cardW = Math.floor((vw() - sidePad() * 2 - 10) / 2);
  const empty = (title: string, body: string) => (
    <View style={{ alignItems: "center", gap: 10, paddingTop: 64 }}>
      <Text style={{ color: t.fg, fontSize: 24, fontWeight: "700", letterSpacing: -0.4, textAlign: "center" }}>{title}</Text>
      <Text style={{ color: t.muted, fontSize: 15, textAlign: "center" }}>{body}</Text>
    </View>
  );

  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        {(["projects", "media"] as const).map((k) => (
          <Pressable key={k} onPress={() => setSection(k)} style={{ height: 34, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: section === k ? t.accent : t.line2, backgroundColor: section === k ? t.active : "transparent", alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: section === k ? t.fg : t.muted, fontSize: 14, fontWeight: "500" }}>{k === "projects" ? "Projects" : "Media"}</Text>
          </Pressable>
        ))}
        <View style={{ flex: 1 }} />
        <Pressable onPress={() => setEmptying(true)} style={{ height: 34, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: "rgba(255,107,107,0.4)", flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Trash2 size={14} color={t.danger} /><Text style={{ color: t.danger, fontSize: 14, fontWeight: "500" }}>Empty bin</Text>
        </Pressable>
      </View>
      {error ? <Text style={{ color: t.danger, fontSize: 14 }}>{error}</Text> : null}

      {section === "projects" ? (
        bin === null ? <Spinner /> : !shownProjects.length ? empty(q ? "No matches" : "Bin is empty", q ? "Nothing in the bin matches your search." : "Deleted projects will show up here.") : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>
            {shownProjects.map((p) => (
              <View key={p.id} style={{ width: (vw() - sidePad() * 2 - 16) / 2, aspectRatio: 1.155 }}>
                <Image source={{ uri: site(folder === "default" ? (p.hasWork ? "/dashboard/folder-paper.webp" : "/dashboard/folder.webp") : `/dashboard/folders/${folder}${p.hasWork || folder === "collage" ? "" : "-empty"}.webp`) }} style={{ width: "100%", height: "100%" }} contentFit="contain" />
                <View style={{ position: "absolute", left: "6%", right: "6%", top: "34%", bottom: "8%", justifyContent: "center", gap: 6 }}>
                  <Text style={{ color: fInk, fontWeight: "700", fontSize: 14, textTransform: "uppercase" }} numberOfLines={1}>{p.name}</Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    <Pill small label="Restore" icon={<RotateCcw size={12} color={fInk} />} onPress={() => void act(() => api.patch(`/api/projects/${p.id}`, { action: "restore" }), loadProjects)} />
                    <Pill small danger label="Delete forever" icon={<Trash2 size={12} color="#8a1212" />} onPress={() => void act(() => api.del(`/api/projects/${p.id}`), loadProjects)} />
                  </View>
                  <View style={{ height: 1, backgroundColor: "rgba(11,58,92,.25)" }} />
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}><Clock size={13} color={fInk} /><Text style={{ color: fInk, fontSize: 13 }}>Deleted {ago(p.deletedAt ?? p.updatedAt)}</Text></View>
                </View>
              </View>
            ))}
          </View>
        )
      ) : (
        <View style={{ gap: 14 }}>
          {projectFilter ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <Text style={{ color: t.muted, fontSize: 14 }}>Showing images deleted from <Text style={{ color: t.fg, fontWeight: "600" }}>{names.get(projectFilter)?.name ?? "this project"}</Text></Text>
              <Pill small label="Show all" icon={<X size={13} color={t.fg} />} onPress={() => onClearFilter?.()} />
            </View>
          ) : null}
          {renders === null || audio === null ? <Spinner /> : !shownRenders.length && !shownAudio.length ? empty(q ? "No matches" : "No deleted images or videos", q ? "Nothing in the bin matches your search." : "Images and videos you delete from a Gallery or the Library show up here.") : (
            <>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                {shownRenders.map((g) => {
                  const proj = g.projectId ? names.get(g.projectId) : undefined;
                  const r = g.aspectRatio ? g.aspectRatio.split(":").map(Number) : [1, 1];
                  const ratio = r[0] && r[1] ? r[0] / r[1] : 1;
                  return (
                    <View key={g.id} style={{ width: cardW, padding: 10, borderWidth: 1, borderColor: t.line2, borderRadius: 22, backgroundColor: t.card }}>
                      <View style={{ width: cardW - 22, height: Math.min(320, (cardW - 22) / Math.max(ratio, 0.6)), borderRadius: 14, overflow: "hidden", backgroundColor: t.input, borderWidth: t.edge, borderColor: t.line, alignItems: "center", justifyContent: "center" }}>
                        {g.imageUrl && g.kind === "video" ? <LoopClip src={g.imageUrl} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
                          : g.imageUrl ? <BinPic id={g.id} full={g.imageUrl} headers={headers} />
                          : <Text style={{ color: t.muted, fontSize: 13 }}>{g.status === "failed" ? "Failed render" : "No preview"}</Text>}
                      </View>
                      <Text numberOfLines={1} style={{ color: t.fg, fontSize: 14, marginTop: 10, marginBottom: 4 }}>{g.prompt}</Text>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 }}><Clock size={13} color={t.muted2} /><Text style={{ color: t.muted2, fontSize: 13 }}>Deleted {g.deletedAt ? ago(g.deletedAt) : ""}</Text></View>
                      <Text numberOfLines={1} style={{ color: t.muted, fontSize: 13, marginTop: 4 }}>From {proj ? `${proj.name}${proj.deletedAt ? " (in bin)" : ""}` : "a project that no longer exists"}</Text>
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                        <Pill small label="Restore" icon={<RotateCcw size={12} color={t.fg} />} onPress={() => void act(() => api.patch(`/api/generations/${g.id}`, { action: "restore" }), loadRenders)} />
                        {confirm === g.id ? <Pill small danger label="Yes, delete" icon={<Trash2 size={12} color={t.danger} />} onPress={() => void act(() => api.del(`/api/generations/${g.id}`), loadRenders)} /> : <Pill small danger label="Delete forever" icon={<Trash2 size={12} color={t.danger} />} onPress={() => setConfirm(g.id)} />}
                      </View>
                    </View>
                  );
                })}
              </View>
              {shownAudio.map((a) => (
                <View key={a.id} style={{ padding: 12, borderWidth: 1, borderColor: t.line2, borderRadius: 22, backgroundColor: t.card }}>
                  <AudioRow item={a} />
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 }}><Clock size={13} color={t.muted2} /><Text style={{ color: t.muted2, fontSize: 13 }}>Deleted {a.deletedAt ? ago(a.deletedAt) : ""}</Text></View>
                  <Text style={{ color: t.muted, fontSize: 13, marginTop: 4 }}>{a.modelLabel}{a.voiceName ? ` · ${a.voiceName}` : ""}</Text>
                  <View style={{ flexDirection: "row", gap: 6, marginTop: 10 }}>
                    <Pill small label="Restore" icon={<RotateCcw size={12} color={t.fg} />} onPress={() => void act(() => api.patch(`/api/audio/${a.id}`, { action: "restore" }), loadAudio)} />
                    {confirm === a.id ? <Pill small danger label="Yes, delete" icon={<Trash2 size={12} color={t.danger} />} onPress={() => void act(() => api.del(`/api/audio/${a.id}?forever=1`), loadAudio)} /> : <Pill small danger label="Delete forever" icon={<Trash2 size={12} color={t.danger} />} onPress={() => setConfirm(a.id)} />}
                  </View>
                </View>
              ))}
            </>
          )}
        </View>
      )}

      <Modal visible={emptying} transparent animationType="fade" onRequestClose={() => { if (!busy) setEmptying(false); }}>
        <ScaleView>
          <Pressable style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "rgba(0,0,0,0.66)" }} onPress={() => { if (!busy) setEmptying(false); }} />
          <View pointerEvents="box-none" style={{ flex: 1, justifyContent: "center", padding: 16 }}>
            <View style={{ padding: 28, borderWidth: 1, borderColor: t.line2, borderRadius: 28, backgroundColor: t.card, gap: 8 }}>
              <Pressable accessibilityLabel="Close" disabled={busy} onPress={() => setEmptying(false)} hitSlop={8} style={{ position: "absolute", top: 16, right: 16, zIndex: 2, width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: t.hover, borderWidth: 1, borderColor: t.line2 }}><X size={17} color={t.fg} /></Pressable>
              <Text style={{ color: t.fg, fontSize: 26, fontWeight: "700", letterSpacing: -0.5, paddingRight: 40 }}>Empty the bin?</Text>
              <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22, marginBottom: 16 }}>This deletes every project, picture, video and sound in the bin for good. It cannot be undone.</Text>
              {busy ? (
                <View style={{ gap: 8, marginBottom: 8 }}>
                  <View style={{ height: 6, borderRadius: 6, backgroundColor: "rgba(128,128,128,0.25)", overflow: "hidden" }}><View style={{ height: "100%", borderRadius: 6, backgroundColor: t.accent, width: `${total ? Math.min(100, (done / total) * 100) : 4}%` }} /></View>
                  <Text style={{ color: t.muted, fontSize: 14 }}>{total ? `Deleting ${Math.min(done, total)} of ${total}` : "Counting what is in the bin"}</Text>
                </View>
              ) : null}
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Pill label="Cancel" disabled={busy} onPress={() => setEmptying(false)} />
                <Pill label="Empty bin" danger disabled={busy} icon={<Trash2 size={14} color={t.danger} />} onPress={() => void emptyBin()} />
              </View>
            </View>
          </View>
        </ScaleView>
      </Modal>
    </View>
  );
}
