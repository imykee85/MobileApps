import { useRouter } from "expo-router";
import { Clock, FolderOpen, MoreHorizontal, Plus, Search, Trash2 } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Alert, Dimensions, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Image } from "expo-image";
import { Page } from "@/components/Shell";
import { Chip, Empty, Heading, Muted, Row, Sheet, Spinner } from "@/components/kit";
import { Button, Field } from "@/components/ui";
import { errText, useApi } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { useSession } from "@/lib/session";
import type { Project } from "@/lib/types";
import { useTheme } from "@/theme";

const site = (p: string) => `${API_URL}${p}`;
const W = Dimensions.get("window").width;
const COLLECTIONS = [
  { name: "Art Direction", pics: ["product-1", "product-2", "product-3", "product-4"] },
  { name: "Characters", pics: ["portrait-1", "portrait-2", "portrait-3", "portrait-4"] },
  { name: "Interiors", pics: ["interior-1", "interior-2", "interior-3", "interior-4"] },
  { name: "Beauty", pics: ["beauty-portrait", "beauty-2", "beauty-3", "beauty-4"] },
];

const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - +new Date(iso)) / 60000));
  if (m < 1) return "just now"; if (m < 60) return `${m} min ago`; const h = Math.round(m / 60); if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.round(h / 24); return `${d} day${d === 1 ? "" : "s"} ago`;
};

export default function Dashboard() {
  const t = useTheme();
  const router = useRouter();
  const api = useApi();
  const { projects, loading, error, current, select, refresh, create } = useSession();
  const [tab, setTab] = useState<"projects" | "bin">("projects");
  const [q, setQ] = useState("");
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [menu, setMenu] = useState<Project | null>(null);
  const [rename, setRename] = useState("");
  const [bin, setBin] = useState<Project[]>([]);

  const loadBin = useCallback(() => api.get<Project[]>("/api/projects").then((l) => setBin((Array.isArray(l) ? l : []).filter((p) => p.deletedAt))).catch(() => {}), [api]);
  useEffect(() => { if (tab === "bin") loadBin(); }, [tab, loadBin]);

  async function make() {
    setBusy(true); setMsg("");
    try { await create(name.trim()); setNaming(false); setName(""); } catch (e) { setMsg(errText(e)); } finally { setBusy(false); }
  }
  const list = projects.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));
  const tile = (W - 16 * 2 - 12) / 2;

  return (
    <Page title="Dashboard">
      <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
        <Chip label="Projects" icon={<FolderOpen size={16} color={t.fg} />} active={tab === "projects"} onPress={() => setTab("projects")} />
        <Chip label="Bin" icon={<Trash2 size={16} color={t.fg} />} active={tab === "bin"} onPress={() => setTab("bin")} />
        <View style={{ flex: 1 }} />
        <Pressable onPress={() => setNaming(true)} style={{ minHeight: 42, borderRadius: 21, backgroundColor: t.accent, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Plus size={18} color={t.onAccent} /><Text style={{ color: t.onAccent, fontWeight: "600", fontSize: 16 }}>New Project</Text>
        </Pressable>
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: t.line2, borderRadius: 24, paddingHorizontal: 14, minHeight: 46, backgroundColor: t.input }}>
        <Search size={18} color={t.muted} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search projects..." placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 16 }} />
      </View>

      {tab === "projects" ? (
        loading ? <Spinner /> : error && !projects.length ? <Muted>{error}</Muted> :
        !list.length ? <Empty title="No projects yet" body="Create your first project to get started." icon={<View style={{ width: 64, height: 64, borderRadius: 18, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}><Plus size={30} color={t.onAccent} /></View>} /> : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            {list.map((p) => (
              <Pressable key={p.id} onPress={() => { select(p.id); router.navigate("/create"); }} style={{ width: tile, aspectRatio: 1.15 }}>
                <Image source={{ uri: site("/dashboard/folder.webp") }} style={{ width: "100%", height: "100%" }} contentFit="contain" />
                <View style={{ position: "absolute", left: 12, right: 12, bottom: 16, gap: 4 }}>
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <Text style={{ flex: 1, color: "#0b3a5c", fontWeight: "700", fontSize: 14, textTransform: "uppercase" }} numberOfLines={1}>{p.name}</Text>
                    <Pressable hitSlop={10} onPress={() => { setMenu(p); setRename(p.name); }}><MoreHorizontal size={20} color="#0b3a5c" /></Pressable>
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><Clock size={12} color="#0b3a5c" /><Text style={{ color: "#0b3a5c", fontSize: 12 }}>Last edited {ago(p.updatedAt)}</Text></View>
                </View>
                {p.id === current?.id ? <View style={{ position: "absolute", top: 4, right: 6, width: 10, height: 10, borderRadius: 5, backgroundColor: t.accent }} /> : null}
              </Pressable>
            ))}
          </View>
        )
      ) : (
        !bin.length ? <Empty title="The Bin is empty" body="Projects you delete wait here until you remove them for good." /> : (
          <View style={{ gap: 10 }}>
            {bin.map((p) => (
              <Row key={p.id} label={p.name} sub={`Deleted ${ago(p.deletedAt ?? p.updatedAt)}`} right={
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Chip label="Restore" onPress={async () => { await api.patch(`/api/projects/${p.id}`, { action: "restore" }).catch(() => {}); loadBin(); refresh(); }} />
                  <Chip label="Delete" onPress={() => Alert.alert("Delete forever?", `"${p.name}" will be removed for good.`, [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: async () => { await api.del(`/api/projects/${p.id}`).catch(() => {}); loadBin(); } }])} />
                </View>} />
            ))}
          </View>
        )
      )}

      <Heading>Explore collections</Heading>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
        {COLLECTIONS.map((c) => (
          <View key={c.name} style={{ width: 200, gap: 8 }}>
            <View style={{ width: 200, height: 200, flexDirection: "row", flexWrap: "wrap", gap: 2, borderRadius: 16, overflow: "hidden" }}>
              {c.pics.map((p) => <Image key={p} source={{ uri: site(`/dashboard/${p}.jpg`) }} style={{ width: 99, height: 99 }} contentFit="cover" />)}
            </View>
            <Text style={{ color: t.fg, fontSize: 16, fontWeight: "600" }}>{c.name}</Text>
          </View>
        ))}
      </ScrollView>

      <Heading>A video library for every idea</Heading>
      <Muted>Find footage, templates and motion to power up your projects.</Muted>
      <Pressable onPress={() => router.push("/motion")} style={{ borderRadius: 20, overflow: "hidden", height: 200 }}>
        <Image source={{ uri: site("/dashboard/motion-card-poster.jpg") }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
        <View style={{ position: "absolute", left: 16, bottom: 14 }}><Text style={{ color: "#fff", fontSize: 20, fontWeight: "700" }}>Motion graphics</Text></View>
      </Pressable>

      <Sheet open={naming} onClose={() => setNaming(false)} title="New project">
        <Field value={name} onChangeText={setName} placeholder="Project name" maxLength={60} autoFocus />
        {msg ? <Text style={{ color: t.danger }}>{msg}</Text> : null}
        <Button label="Create project" onPress={make} busy={busy} disabled={!name.trim()} />
      </Sheet>

      <Sheet open={!!menu} onClose={() => setMenu(null)} title={menu?.name}>
        <Field value={rename} onChangeText={setRename} placeholder="Project name" maxLength={60} />
        <Button label="Rename" secondary disabled={!rename.trim() || rename.trim() === menu?.name} onPress={async () => { if (menu) { await api.patch(`/api/projects/${menu.id}`, { action: "rename", name: rename.trim() }).catch(() => {}); setMenu(null); refresh(); } }} />
        <Button label="Move to Bin" secondary onPress={async () => { if (menu) { await api.patch(`/api/projects/${menu.id}`, { action: "trash" }).catch(() => {}); setMenu(null); refresh(); } }} />
      </Sheet>
    </Page>
  );
}
