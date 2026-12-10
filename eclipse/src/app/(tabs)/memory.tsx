import { Brain, Heart, Package, Palette, Folder, User as UserIcon, Trash2 } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { Page } from "@/components/Shell";
import { Chip, Empty, Muted, Row, Spinner } from "@/components/kit";
import { errText, useApi } from "@/lib/api";
import { useTheme } from "@/theme";

type Item = { id: string; topic: string; text: string; source: string };
const TOPICS = [
  { id: "projects", label: "Projects", icon: Folder }, { id: "products", label: "Products", icon: Package }, { id: "characters", label: "Characters", icon: UserIcon },
  { id: "style", label: "Style", icon: Palette }, { id: "tastes", label: "Tastes", icon: Heart },
] as const;

export default function Memory() {
  const t = useTheme();
  const api = useApi();
  const [items, setItems] = useState<Item[] | null>(null);
  const [topic, setTopic] = useState<string>("tastes");
  const [filter, setFilter] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const load = useCallback(() => api.get<{ items: Item[] }>("/api/memory").then((r) => setItems(r.items ?? [])).catch((e) => { setItems([]); setMsg(errText(e)); }), [api]);
  useEffect(() => { load(); }, [load]);
  async function add() {
    if (!text.trim()) return;
    setMsg("");
    try { await api.post("/api/memory", { topic, text: text.trim() }); setText(""); load(); } catch (e) { setMsg(errText(e)); }
  }
  const shown = (items ?? []).filter((i) => !filter || i.topic === filter);
  const footer = (
    <View style={{ padding: 12, gap: 8, borderTopWidth: 1, borderTopColor: t.line, backgroundColor: t.bg }}>
      {msg ? <Text style={{ color: t.danger, fontSize: 14 }}>{msg}</Text> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{TOPICS.map((x) => <Chip key={x.id} label={x.label} active={topic === x.id} onPress={() => setTopic(x.id)} />)}</ScrollView>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: t.line2, borderRadius: 24, backgroundColor: t.input, paddingHorizontal: 14, minHeight: 50 }}>
        <TextInput value={text} onChangeText={setText} placeholder="Add a memory" placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 16 }} onSubmitEditing={add} returnKeyType="done" />
        <Pressable onPress={add} disabled={!text.trim()} style={{ paddingVertical: 8 }}><Text style={{ color: text.trim() ? t.accent : t.muted, fontWeight: "700" }}>Add</Text></Pressable>
      </View>
    </View>
  );
  return (
    <Page title="Memory" footer={footer}>
      <View style={{ alignItems: "center", gap: 4 }}><Brain size={30} color={t.accent} /><Text style={{ color: t.fg, fontSize: 24, fontWeight: "700" }}>Your creative memory</Text><Muted>{items ? `${items.length} thing${items.length === 1 ? "" : "s"} remembered` : ""}</Muted></View>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
        <Chip label="All" active={!filter} onPress={() => setFilter(null)} />
        {TOPICS.map((x) => <Chip key={x.id} label={`${x.label} ${items ? items.filter((i) => i.topic === x.id).length : 0}`} active={filter === x.id} onPress={() => setFilter(filter === x.id ? null : x.id)} />)}
      </View>
      {items === null ? <Spinner /> : !shown.length ? <Empty title="Nothing remembered yet" body="Add what you like, your characters and your products. Core and Atlas use it." /> : shown.map((i) => (
        <Row key={i.id} label={i.text} sub={TOPICS.find((x) => x.id === i.topic)?.label} right={<Pressable hitSlop={10} onPress={async () => { await api.del(`/api/memory/${i.id}`).catch(() => {}); load(); }}><Trash2 size={18} color={t.muted} /></Pressable>} />
      ))}
    </Page>
  );
}
