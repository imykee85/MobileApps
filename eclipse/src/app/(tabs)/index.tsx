import { Alert } from "@/components/AppAlert";
import { pt, sidePad, vw } from "@/lib/scale";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronLeft, ChevronRight, Clock, Crown, FolderOpen, Info, LayoutGrid, Pencil, Rows3, MoreHorizontal, MoreVertical, Plus, Search, Trash2 } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text as RNText, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import * as Linking from "expo-linking";
import { ArrowRight } from "lucide-react-native";
import { LoopClip } from "@/components/LoopClip";
import { Image } from "expo-image";
import { Page } from "@/components/Shell";
import { FirstRun } from "@/components/FirstRun";
import { BinView } from "@/components/BinView";
import { Empty, Muted, Row, Sheet, Spinner } from "@/components/kit";
import { ScaleView } from "@/components/ScaleView";
import { SCALE } from "@/lib/scale";
import { Button, Field } from "@/components/ui";
import { errText, useApi } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { LIGHT_INK, useAppearance } from "@/lib/appearance";
import { useSession } from "@/lib/session";
import type { Project } from "@/lib/types";
import { useTheme } from "@/theme";

const site = (p: string) => `${API_URL}${p}`;


// Pieces of the home feed, sized like the web's home-feed.css (section gap 44, headings 22/600, pills 42 high, rows scroll sideways).
const Sec = ({ children }: { children: ReactNode }) => <View style={{ marginTop: 28 }}>{children}</View>;
function H2({ children }: { children: ReactNode }) { const t = useTheme(); return <Text style={{ color: t.fg, fontSize: 22, fontWeight: "600", letterSpacing: -0.4 }}>{children}</Text>; }
function Sub({ children }: { children: ReactNode }) { const t = useTheme(); return <Text style={{ color: t.muted, fontSize: 15, marginTop: 8 }}>{children}</Text>; }
function Pill({ label, onPress, mt }: { label: string; onPress?: () => void; mt?: boolean }) {
  const t = useTheme();
  return <Pressable onPress={onPress} style={{ alignSelf: "flex-start", height: 42, borderRadius: 999, paddingHorizontal: 20, justifyContent: "center", backgroundColor: t.input, marginTop: mt ? 16 : 0 }}><Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>{label}</Text></Pressable>;
}
const K = () => vw() / 570;
const Row2 = ({ children, gap }: { children: ReactNode; gap: number }) => <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -sidePad(), marginTop: 20 }} contentContainerStyle={{ gap, paddingHorizontal: sidePad(), paddingBottom: 6 }}>{children}</ScrollView>;
function Wide({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable onPress={onPress} style={{ width: 330 * K(), height: 254 * K(), borderRadius: 20, overflow: "hidden", backgroundColor: "#000" }}>
      {children}
      <Crown size={18} color="#e8b923" fill="#f4c430" style={{ position: "absolute", top: 10, right: 10 }} />
      <Text style={{ position: "absolute", left: 18, bottom: 16, color: "#fff", fontSize: 15, fontWeight: "500", textShadowColor: "rgba(0,0,0,.6)", textShadowRadius: 8 }}>{label}</Text>
    </Pressable>
  );
}
function ToolCard({ title, onPress, children }: { title: string; onPress: () => void; children: ReactNode }) {
  return (
    <View style={{ width: 280 * K(), height: 308 * K(), borderRadius: 20, overflow: "hidden", backgroundColor: "#1a1a1a" }}>
      {children}
      <Text style={{ position: "absolute", top: 18, left: 18, right: 18, color: "#fff", fontSize: 18, fontWeight: "500", textShadowColor: "rgba(0,0,0,.5)", textShadowRadius: 10 }}>{title}</Text>
      <Pressable onPress={onPress} style={{ position: "absolute", left: 18, bottom: 18, height: 40, borderRadius: 999, paddingHorizontal: 17, backgroundColor: "#fff", flexDirection: "row", alignItems: "center", gap: 8 }}><Text style={{ color: "#000", fontSize: 15, fontWeight: "600" }}>Try it</Text><ArrowRight size={15} color="#000" /></Pressable>
    </View>
  );
}
const COLLECTIONS = [
  { name: "Art Direction", pics: ["product-1", "product-2", "product-3", "product-4"] },
  { name: "Characters", pics: ["portrait-1", "portrait-2", "portrait-3", "portrait-4"] },
  { name: "Interiors", pics: ["interior-1", "interior-2", "interior-3", "interior-4"] },
  { name: "Product shots", pics: ["productshot-1", "productshot-2", "productshot-3", "productshot-4"] },
  { name: "Beauty shots", pics: ["beauty-portrait", "beauty-2", "beauty-3", "beauty-4"] },
];
const slug = (v: string) => (v === "Characters" ? "portraits" : v.toLowerCase().replace(/[^a-z0-9]+/g, "-"));
const FAQ: [string, string][] = [
  ["What can I create?", "Images, videos, voices, sound effects and music."],
  ["Where do my creations go?", "Everything you make is saved to your private Library; images and videos also go to the Gallery of the project you made them in."],
  ["What is Core?", "Your creative computer: a chat that can make images, follow skills, remember your style and send finished work to apps such as Telegram, Slack, Discord, email, Notion or Linear."],
  ["Can I use my own pictures?", "Yes. Add them under Ingredients or Assets, then pick them as references in Image Studio when the model supports it."],
];

const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - +new Date(iso)) / 60000));
  if (m < 1) return "just now"; if (m < 60) return `${m} min ago`; const h = Math.round(m / 60); if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.round(h / 24); return `${d} day${d === 1 ? "" : "s"} ago`;
};

function fmtBytes(n: number): string {
  if (!n) return "0 B";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
function detailRows(d: any): [string, string][] {
  if (!d) return [["Details", "Could not load this project's details."]];
  const when = (v: string) => (v ? new Date(v).toLocaleString() : "");
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  return [
    ["Name", d.name ?? ""],
    ["Total size", fmtBytes(d.totalBytes ?? 0)],
    ["Images", `${d.images?.count ?? 0} · ${fmtBytes(d.images?.bytes ?? 0)}${d.unmeasured ? ` (${d.unmeasured} older ${d.unmeasured === 1 ? "image is" : "images are"} not measured)` : ""}`],
    ["In the bin", d.binned?.count ? `${plural(d.binned.count, "image", "images")} · ${fmtBytes(d.binned.bytes)}` : "Nothing"],
    ["Canvas", d.canvas ? `${plural(d.canvas.nodes, "node", "nodes")} · ${fmtBytes(d.canvas.bytes)}` : "Empty"],
    ["Created", when(d.createdAt)],
    ["Last edited", when(d.updatedAt)],
    ["Project ID", d.id ?? ""],
  ];
}
// The web's project rail: one swipeable row of folders (two to a view on a phone, one in the large view), with round < and > buttons under it
// that page through the row and hide when everything fits. Same as the website's db-rail / db-grid.
const RAIL_GAP = 12;
function FolderRail({ large, children }: { large: boolean; children: ReactNode }) {
  const t = useTheme();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ref = useRef<any>(null); // the ScrollView instance; only scrollTo is used
  const [x, setX] = useState(0);
  const [view, setView] = useState(0);
  const [total, setTotal] = useState(0);
  const cardW = large ? vw() - sidePad() * 2 : (vw() - sidePad() * 2 - RAIL_GAP) / 2;
  const pageW = cardW + RAIL_GAP;
  const more = { prev: x > 4, next: x + view < total - 4 };
  const page = (dir: 1 | -1) => ref.current?.scrollTo({ x: Math.max(0, x + dir * (view || pageW)), animated: true });
  return (
    <View style={{ marginTop: 16 }}>
      <ScrollView
        ref={ref}
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={pageW}
        style={{ marginHorizontal: -sidePad() }}
        contentContainerStyle={{ paddingHorizontal: sidePad(), gap: RAIL_GAP }}
        onScroll={(e) => setX(e.nativeEvent.contentOffset.x)}
        onLayout={(e) => setView(e.nativeEvent.layout.width)}
        onContentSizeChange={(w) => setTotal(w)}
        scrollEventThrottle={16}
      >
        {children}
      </ScrollView>
      {more.prev || more.next ? (
        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
          {more.prev ? <Pressable accessibilityLabel="Earlier projects" onPress={() => page(-1)} style={{ width: pt(44), height: pt(44), borderRadius: pt(22), borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, alignItems: "center", justifyContent: "center" }}><ChevronLeft size={pt(18)} color={t.fg} /></Pressable> : null}
          {more.next ? <Pressable accessibilityLabel="More projects" onPress={() => page(1)} style={{ width: pt(44), height: pt(44), borderRadius: pt(22), borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, alignItems: "center", justifyContent: "center" }}><ChevronRight size={pt(18)} color={t.fg} /></Pressable> : null}
        </View>
      ) : null}
    </View>
  );
}

export default function Dashboard() {
  const t = useTheme();
  const router = useRouter();
  const api = useApi();
  const { projects, loading, error, current, select, refresh, create } = useSession();
  const { folder } = useAppearance();
  const params = useLocalSearchParams<{ bin?: string; project?: string }>();
  const [binProject, setBinProject] = useState<string | null>(null);
  useEffect(() => { if (params.project) setBinProject(String(params.project)); }, [params.project]);
  const [tab, setTab] = useState<"projects" | "bin">(params.bin ? "bin" : "projects");
  useEffect(() => { if (params.bin) setTab("bin"); }, [params.bin]);
  const [large, setLarge] = useState(false);
  const [q, setQ] = useState("");
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [menu, setMenu] = useState<Project | null>(null);
  const [rename, setRename] = useState("");
  // The three-dot popup under its folder (Rename, Project details, Move to bin), like the web's project menu.
  const [pop, setPop] = useState<{ p: Project; x: number; y: number; w: number } | null>(null);
  const [details, setDetails] = useState<{ name: string; rows: [string, string][] } | null>(null);
  const dotRefs = useRef<Record<string, { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void } | null>>({});
  const [openFaq, setOpenFaq] = useState<number | null>(null);


  async function make() {
    setBusy(true); setMsg("");
    try { await create(name.trim()); setNaming(false); setName(""); } catch (e) { setMsg(errText(e)); } finally { setBusy(false); }
  }
  const list = projects.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));
  const dark = t.mode === "dark";
  const ink = "#0b3a5c";
  const fInk = folder === "default" ? ink : LIGHT_INK.includes(folder) ? "#ffffff" : "#14141a";
  const crown = <View style={{ position: "absolute", top: 6, right: 6 }}><Crown size={20} color="#f5c542" fill="#f5c542" /></View>;

  return (
    <Page title="Dashboard">
      <FirstRun onStart={() => router.push("/image")} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flexDirection: "row", borderWidth: 1, borderColor: t.line2, borderRadius: 24, padding: 4, height: 48, alignItems: "center" }}>
          {(["projects", "bin"] as const).map((k) => (
            <Pressable key={k} onPress={() => setTab(k)} style={{ flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999, backgroundColor: tab === k ? t.active : "transparent" }}>
              {k === "projects" ? <FolderOpen size={15} color={t.fg} /> : <Trash2 size={15} color={t.fg} />}
              <Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>{k === "projects" ? "Projects" : "Bin"}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={() => setLarge((x) => !x)} style={{ width: 46, height: 46, borderRadius: 23, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}>{large ? <LayoutGrid size={19} color={t.fg} /> : <Rows3 size={19} color={t.fg} />}</Pressable>
        <View style={{ flex: 1 }} />
        <Pressable onPress={() => setNaming(true)} style={{ height: 46, borderRadius: 999, backgroundColor: dark ? "#ffffff" : t.accent, paddingHorizontal: 22, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}>
          <Plus size={16} color={dark ? "#000" : t.onAccent} /><Text style={{ color: dark ? "#000" : t.onAccent, fontWeight: "500", fontSize: 15 }}>New Project</Text>
        </Pressable>
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: t.line2, borderRadius: 24, paddingHorizontal: 16, height: 46, backgroundColor: t.input }}>
        <Search size={18} color={t.muted} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search projects..." placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 16 }} />
      </View>

      {tab === "projects" ? (
        loading ? <Spinner /> : error && !projects.length ? <Muted>{error}</Muted> :
        !list.length ? <Empty title="No projects yet" body="Create your first project to get started." icon={<View style={{ width: 64, height: 64, borderRadius: 18, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}><Plus size={30} color={t.onAccent} /></View>} /> : (
          <FolderRail large={large}>
            {list.map((p) => (
              <Pressable key={p.id} onPress={() => { select(p.id); router.navigate("/create"); }} style={{ width: large ? vw() - sidePad() * 2 : (vw() - sidePad() * 2 - RAIL_GAP) / 2, aspectRatio: 1.155 }}>
                <Image source={{ uri: site(folder === "default" ? (p.hasWork ? "/dashboard/folder-paper.webp" : "/dashboard/folder.webp") : `/dashboard/folders/${folder}${p.hasWork || folder === "collage" ? "" : "-empty"}.webp`) }} style={{ width: "100%", height: "100%" }} contentFit="contain" />
                <View style={{ position: "absolute", left: "6%", right: "6%", top: "34%", bottom: "8%", justifyContent: "center", gap: 6 }}>
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <Text style={{ flex: 1, color: fInk, fontWeight: "600", fontSize: 17, textTransform: "uppercase" }} numberOfLines={1}>{p.name}</Text>
                    <View ref={(r) => { dotRefs.current[p.id] = r as unknown as { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void } | null; }}><Pressable hitSlop={10} accessibilityLabel={`More options for ${p.name}`} onPress={() => dotRefs.current[p.id]?.measureInWindow((x, y, w, h) => setPop({ p, x, y: y + h, w }))}><MoreHorizontal size={20} color={fInk} /></Pressable></View>
                  </View>
                  <View style={{ height: 1, backgroundColor: "rgba(11,58,92,.25)" }} />
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}><Clock size={16} color={fInk} /><RNText style={{ color: fInk, fontSize: 12 / SCALE }}>Last edited {ago(p.updatedAt)}</RNText></View>
                </View>
              </Pressable>
            ))}
          </FolderRail>
        )
      ) : (
        <BinView query={q} projects={projects} onChanged={refresh} initialSection={params.bin === "images" ? "media" : undefined} projectFilter={binProject} onClearFilter={() => setBinProject(null)} />
      )}

      {tab === "projects" && !q.trim() ? (
        <>
      <View style={{ height: 1, backgroundColor: t.line, marginTop: 16 }} />

      <Sec>
        <Pill label="Explore collections" />
        <Row2 gap={16}>
          {COLLECTIONS.map((c) => (
            <Pressable key={c.name} onPress={() => router.push({ pathname: "/collection", params: { slug: slug(c.name) } })} style={{ width: 240 * K() }}>
              <View style={{ width: 240 * K(), height: 228 * K(), flexDirection: "row", flexWrap: "wrap", gap: 3, borderRadius: 18, overflow: "hidden" }}>
                {c.pics.map((p, i) => p ? <Image key={i} source={{ uri: site(`/dashboard/${p}.jpg`) }} style={{ width: 118.5 * K(), height: 112.5 * K() }} contentFit="cover" /> : <View key={i} style={{ width: 118.5 * K(), height: 112.5 * K(), backgroundColor: t.card, borderWidth: 1, borderColor: t.line }} />)}
              </View>
              <Crown size={18} color="#e8b923" fill="#f4c430" style={{ position: "absolute", top: 10, right: 10 }} />
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12 }}><Text style={{ color: t.fg, fontSize: 16, fontWeight: "500" }}>{c.name}</Text><MoreVertical size={16} color={t.muted} /></View>
            </Pressable>
          ))}
        </Row2>
      </Sec>

      <Sec>
        <H2>A video library for every idea</H2>
        <Sub>Find footage, templates and motion to power up your projects.</Sub>
        <Pill label="Discover all videos" onPress={() => router.push("/motion")} mt />
        <Row2 gap={16}>
          <Wide label="Filmmaking" onPress={() => router.push({ pathname: "/collection", params: { slug: "filmmaking" } })}><LoopClip src="/dashboard/templates-card.mp4" poster="/dashboard/templates-card-poster.jpg" style={StyleSheet.absoluteFill} /></Wide>
          <Wide label="Influencer Marketing" onPress={() => router.push({ pathname: "/collection", params: { slug: "influencer-marketing" } })}>
            <View style={[StyleSheet.absoluteFill, { flexDirection: "row" }]}>{[1, 2, 3].map((n) => <LoopClip key={n} src={`/landing/influencer-${n}.mp4`} poster={`/landing/influencer-${n}-poster.jpg`} style={{ flex: 1 }} />)}</View>
          </Wide>
          <Wide label="Motion graphics" onPress={() => router.push("/motion")}><LoopClip src="/dashboard/motion-card.mp4" poster="/dashboard/motion-card-poster.jpg" style={StyleSheet.absoluteFill} /></Wide>
        </Row2>
      </Sec>

      <Sec>
        <H2>Looks for every style</H2>
        <Sub>Browse photo, product and illustration looks for all your creative needs.</Sub>
        <Pill label="Discover all looks" mt />
        <Row2 gap={16}>
          {["Photography", "Illustration"].map((n) => (
            <Pressable key={n} onPress={() => router.push({ pathname: "/collection", params: { slug: n.toLowerCase() } })} style={{ width: 330 * K(), padding: 24, borderRadius: 20, backgroundColor: t.card, borderWidth: 1, borderColor: t.line }}>
              <Text style={{ color: t.fg, fontSize: 20, fontWeight: "500" }}>{n}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 18, marginTop: 22 }}>
                {Array.from({ length: 9 }, (_, i) => <Image key={i} source={{ uri: site(`/dashboard/look-${n.toLowerCase()}-${i + 1}.jpg`) }} style={{ width: (330 * K() - 48 - 2 - 36) / 3, height: (330 * K() - 48 - 2 - 36) / 3, borderRadius: 16, backgroundColor: t.input }} contentFit="cover" />)}
              </View>
              <Crown size={18} color="#e8b923" fill="#f4c430" style={{ position: "absolute", top: 14, right: 14 }} />
            </Pressable>
          ))}
        </Row2>
      </Sec>

      <Sec>
        <H2>Tools to skyrocket your creative freedom</H2>
        <Pill label="Discover all tools" onPress={() => router.push("/tools")} mt />
        <Row2 gap={16}>
          <ToolCard title="Generate an image" onPress={() => router.push("/image")}><Image source={{ uri: site("/dashboard/tools-image.jpg") }} style={StyleSheet.absoluteFill} contentFit="cover" /></ToolCard>
          <ToolCard title="Generate a video" onPress={() => router.push("/video")}><LoopClip src="/dashboard/generate-card.mp4" poster="/dashboard/generate-card-poster.jpg" style={StyleSheet.absoluteFill} /></ToolCard>
          <ToolCard title="Agentic Assistance" onPress={() => router.push("/agents")}><Image source={{ uri: site("/dashboard/agentic-image.jpg") }} style={StyleSheet.absoluteFill} contentFit="cover" /></ToolCard>
        </Row2>
      </Sec>

      <Sec>
        <H2>Frequently asked questions</H2>
        <View style={{ marginTop: 14 }}>
          {FAQ.map(([q, a], i) => (
            <View key={q} style={{ borderBottomWidth: 1, borderBottomColor: t.line }}>
              <Pressable onPress={() => setOpenFaq(openFaq === i ? null : i)} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 14, paddingVertical: 20 }}>
                <Text style={{ color: t.fg, fontSize: 17, flex: 1 }}>{q}</Text>
                <Plus size={18} color={t.muted} style={{ transform: [{ rotate: openFaq === i ? "45deg" : "0deg" }] }} />
              </Pressable>
              {openFaq === i ? <Text style={{ color: t.muted, fontSize: 14, lineHeight: 22, marginBottom: 18 }}>{a}</Text> : null}
            </View>
          ))}
        </View>
      </Sec>

        </>
      ) : null}

      <Sheet open={naming} onClose={() => setNaming(false)} title="New project">
        <Field value={name} onChangeText={setName} placeholder="Project name" maxLength={60} autoFocus />
        {msg ? <Text style={{ color: t.danger }}>{msg}</Text> : null}
        <Button label="Create project" onPress={make} busy={busy} disabled={!name.trim()} />
      </Sheet>
      <Sheet open={!!menu} onClose={() => setMenu(null)} title={menu?.name}>
        <Field value={rename} onChangeText={setRename} placeholder="Project name" maxLength={60} />
        <Button label="Rename" secondary disabled={!rename.trim() || rename.trim() === menu?.name} onPress={async () => { if (menu) { await api.patch(`/api/projects/${menu.id}`, { action: "rename", name: rename.trim() }).catch(() => {}); setMenu(null); refresh(); } }} />
      </Sheet>
      <Modal visible={!!pop} transparent animationType="fade" onRequestClose={() => setPop(null)}>
        <ScaleView>
        <Pressable accessibilityLabel="Close" style={{ flex: 1 }} onPress={() => setPop(null)}>
          {pop ? (
            <View style={{ position: "absolute", left: Math.max(12, (pop.x + pop.w) / SCALE - 320), top: pop.y / SCALE + 6, width: 320, padding: 6, borderRadius: 18, backgroundColor: t.card, borderWidth: 1, borderColor: t.line2 }}>
              <Pressable accessibilityRole="menuitem" onPress={() => { const p = pop.p; setPop(null); setMenu(p); setRename(p.name); }} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 / SCALE, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 999 }}><Pencil size={16} color={t.fg} /><RNText style={{ color: t.fg, fontSize: 17 / SCALE }}>Rename</RNText></Pressable>
              <Pressable accessibilityRole="menuitem" onPress={async () => { const p = pop.p; setPop(null); const d = await api.get<any>(`/api/projects/${p.id}/details`).catch(() => null); setDetails({ name: p.name, rows: detailRows(d) }); }} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 / SCALE, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 999 }}><Info size={16} color={t.fg} /><RNText style={{ color: t.fg, fontSize: 17 / SCALE }}>Project details</RNText></Pressable>
              <Pressable accessibilityRole="menuitem" onPress={async () => { const p = pop.p; setPop(null); await api.patch(`/api/projects/${p.id}`, { action: "trash" }).catch(() => {}); refresh(); }} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 / SCALE, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 999 }}><Trash2 size={16} color={t.danger} /><RNText style={{ color: t.danger, fontSize: 17 / SCALE }}>Move to bin</RNText></Pressable>
            </View>
          ) : null}
        </Pressable>
        </ScaleView>
      </Modal>
      <Sheet open={!!details} onClose={() => setDetails(null)} title="Project details">
        {details ? details.rows.map(([k, v]) => (
          <View key={k} style={{ gap: 2, paddingVertical: 8, borderBottomWidth: 1, borderColor: t.line }}><Text style={{ color: t.muted, fontSize: 13 }}>{k}</Text><Text style={{ color: t.fg, fontSize: 15 }}>{v}</Text></View>
        )) : null}
      </Sheet>
    </Page>
  );
}
