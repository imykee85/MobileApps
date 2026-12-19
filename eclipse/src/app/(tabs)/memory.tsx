import { pickDeviceDocs } from "@/lib/device-pick";
import { ArrowUp, ChevronLeft, ChevronsUpDown, Folder, Heart, Package, Palette, Plus, Trash2, Upload, User as UserIcon } from "lucide-react-native";
import * as DocumentPicker from "expo-document-picker";
import { memoryFileToText } from "@/lib/memory-file";
import { ImportMemory } from "@/components/ImportMemory";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, PanResponder, Pressable, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { Text, TextInput } from "@/components/AppText";
import { MenuPick } from "@/components/MenuPick";
import { Page } from "@/components/Shell";
import { Spinner } from "@/components/kit";
import { CnBtn, CnModal } from "@/components/connect/kit";
import { errText, useApi } from "@/lib/api";
import { useTheme } from "@/theme";
import { PlusMenu } from "@/components/PlusMenu";
import type { Source } from "@/lib/device-pick";

// Memory, copied from the web (MemoryView.tsx + memory.css): the Core animation (a glowing orb inside two dashed rings that turn opposite ways, the five topics travelling on them
// as round nodes with their counts), "Your creative memory", the remembered list, the Import dialog and the add bar with a topic.
type Item = { id: string; topic: string; text: string; source: string };
const TOPICS = [
  { id: "projects", label: "Projects", icon: Folder, ring: 0, angle: -30 }, { id: "products", label: "Products", icon: Package, ring: 0, angle: 90 }, { id: "characters", label: "Characters", icon: UserIcon, ring: 1, angle: 30 }, { id: "style", label: "Style", icon: Palette, ring: 0, angle: 210 }, { id: "tastes", label: "Tastes", icon: Heart, ring: 1, angle: 210 },
];
const SIZE = 456, NODE = 52;

function Spin({ seconds, reverse, children }: { seconds: number; reverse?: boolean; children: (back: Animated.AnimatedInterpolation<string>) => React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { const a = Animated.loop(Animated.timing(v, { toValue: 1, duration: seconds * 1000, easing: Easing.linear, useNativeDriver: true })); a.start(); return () => a.stop(); }, [v, seconds]);
  const rot = v.interpolate({ inputRange: [0, 1], outputRange: reverse ? ["360deg", "0deg"] : ["0deg", "360deg"] });
  const back = v.interpolate({ inputRange: [0, 1], outputRange: reverse ? ["-360deg", "0deg"] : ["0deg", "-360deg"] });
  return <Animated.View style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, transform: [{ rotate: rot }] }}>{children(back)}</Animated.View>;
}

// The glowing orb of the web (.glow-orb): a flat radial glow, red at the middle fading to the page edge colour, with a red halo, breathing every 5 s.
function Breathe({ size, left, top, light }: { size: number; left: number; top: number; light: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { const a = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: 2500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }), Animated.timing(v, { toValue: 0, duration: 2500, easing: Easing.inOut(Easing.sin), useNativeDriver: true })])); a.start(); return () => a.stop(); }, [v]);
  const edge = light ? "rgba(255,255,255,0.95)" : "rgba(230,226,220,0.9)";
  return (
    <Animated.View style={{ position: "absolute", left, top, width: size, height: size, borderRadius: size / 2, shadowColor: "#c00707", shadowOpacity: 0.55, shadowRadius: size * 0.22, shadowOffset: { width: 0, height: 0 }, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] }) }] }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs><RadialGradient id="mmorb" cx="50" cy="50" r="70.71" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#ff3b3b" /><Stop offset="0.38" stopColor="#c00707" /><Stop offset="0.62" stopColor="#c00707" stopOpacity="0.35" /><Stop offset="1" stopColor={edge} /></RadialGradient></Defs>
        <Circle cx="50" cy="50" r="50" fill="url(#mmorb)" />
      </Svg>
    </Animated.View>
  );
}

export default function Memory() {
  const t = useTheme();
  const api = useApi();
  const [items, setItems] = useState<Item[] | null>(null);
  const [topic, setTopic] = useState<string | null>(null);
  const [saveTopic, setSaveTopic] = useState("tastes");
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const [importing, setImporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const swipe = useRef(PanResponder.create({ onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 8 && Math.abs(g.dy) > Math.abs(g.dx), onPanResponderRelease: (_, g) => { if (g.dy < -20) setOpen(true); else if (g.dy > 20) setOpen(false); } })).current;
  const load = useCallback(() => api.get<{ items: Item[] }>("/api/memory").then((r) => setItems(r.items ?? [])).catch((e) => { setItems([]); setMsg(errText(e)); }), [api]);
  useEffect(() => { load(); }, [load]);
  const counts = useMemo(() => { const c: Record<string, number> = {}; for (const i of items ?? []) c[i.topic] = (c[i.topic] ?? 0) + 1; return c; }, [items]);
  const shown = (items ?? []).filter((i) => !topic || i.topic === topic);

  async function add() {
    if (!text.trim() || busy) return;
    setBusy(true); setMsg("");
    try { const d = await api.post<Item>("/api/memory", { topic: saveTopic, text: text.trim() }); setText(""); setItems((l) => [d, ...(l ?? [])]); } catch (e) { setMsg(errText(e, "Could not save that.")); } finally { setBusy(false); }
  }
  async function remove(id: string) { setItems((l) => l?.filter((i) => i.id !== id) ?? null); await api.del(`/api/memory/${id}`).catch(() => { setMsg("Could not delete that."); load(); }); }
  // The + takes a file: text (.txt, .md, .csv, .json) or Word are read here, a PDF or a picture is read by the assistant (/api/memory/extract), which answers with labelled
  // lines. Each line becomes a memory under the chosen topic, and lines that start with a label such as "Style:" go under that topic.
  async function uploadFile(src?: Source) {
    if (busy) return;
    setMsg("");
    const r = await pickDeviceDocs({ type: "*/*", copyToCacheDirectory: true, multiple: false }, src);
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    const name = a.name;
    const isDocx = /\.docx$/i.test(name);
    const isRead = /\.pdf$/i.test(name) || /^image\/(png|jpeg|webp)$/.test(a.mimeType ?? "");
    const isText = /\.(txt|md|markdown|csv|json)$/i.test(name) || (a.mimeType ?? "").startsWith("text/");
    if (!isDocx && !isRead && !isText) { setMsg("Upload a text file (.txt, .md, .csv, .json), a Word file, a PDF or a picture."); return; }
    const blob = await (await fetch(a.uri)).blob();
    if (isText && blob.size > 200_000) { setMsg("That file is larger than 200 KB. Please use a smaller one."); return; }
    if ((isRead || isDocx) && blob.size > 3_000_000) { setMsg("PDFs, Word files and pictures up to 3 MB can be read."); return; }
    setBusy(true);
    try {
      let body: string;
      if (isDocx) { const mammoth = await import("mammoth"); body = (await mammoth.extractRawText({ arrayBuffer: await blob.arrayBuffer() })).value; }
      else if (isRead) {
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        const d = await api.post<{ text?: string }>("/api/memory/extract", { data: btoa(bin) });
        body = String(d.text ?? "");
      } else body = memoryFileToText(name, await blob.text());
      const d = await api.post<{ added: number; skipped?: number }>("/api/memory/import", { topic: saveTopic, text: body });
      setMsg(`Added ${d.added} ${d.added === 1 ? "memory" : "memories"} from ${name}${d.skipped ? ` (${d.skipped} skipped, memory is full)` : ""}.`); load();
    } catch (e) { setMsg(errText(e, "That file could not be read.")); } finally { setBusy(false); }
  }

  const node = (x: (typeof TOPICS)[number], back: Animated.AnimatedInterpolation<string>) => {
    const Ic = x.icon, on = saveTopic === x.id, dark = t.mode === "dark";
    const r = x.ring === 0 ? SIZE / 2 : SIZE * 0.35;
    const a = (x.angle - 90) * Math.PI / 180;
    return (
      <Animated.View key={x.id} style={{ position: "absolute", left: SIZE / 2 + Math.cos(a) * r - NODE / 2, top: SIZE / 2 + Math.sin(a) * r - NODE / 2, width: NODE, height: NODE, transform: [{ rotate: back }] }}>
        <Pressable accessibilityLabel={`${x.label}, ${counts[x.id] ?? 0}`} onPress={() => { const next = topic === x.id ? null : x.id; setSaveTopic(x.id); setTopic(next); setOpen(!!next); }}
          style={{ width: NODE, height: NODE, borderRadius: NODE / 2, backgroundColor: dark ? "#f6f3ee" : "#141414", alignItems: "center", justifyContent: "center", borderWidth: on ? 3 : 0, borderColor: t.accent }}>
          <Ic size={19} color={dark ? "#141414" : "#f6f3ee"} />
          {counts[x.id] ? <View style={{ position: "absolute", top: -7, right: -7, minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.onAccent, fontSize: 11, fontWeight: "600" }}>{counts[x.id]}</Text></View> : null}
        </Pressable>
      </Animated.View>
    );
  };

  const footer = (
    <View style={{ paddingHorizontal: 12, paddingBottom: 12, gap: 8, backgroundColor: t.bg }}>
      <Pressable accessibilityLabel="Show history" onPress={() => setOpen((o) => !o)} {...swipe.panHandlers} style={{ height: 30, alignItems: "center", justifyContent: "center", opacity: open || !(items && items.length) ? 0 : 1 }}><View style={{ width: 38, height: 5, borderRadius: 3, backgroundColor: t.muted2 }} /></Pressable>
      {msg ? <Text style={{ color: t.danger, fontSize: 14, textAlign: "center" }}>{msg}</Text> : null}
      <View {...swipe.panHandlers} style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 8, borderWidth: 1, borderColor: t.line2, borderRadius: 999, backgroundColor: t.box }}>
        <PlusMenu onSelect={(src) => void uploadFile(src)}><Pressable accessibilityLabel="Upload a file" style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.active, alignItems: "center", justifyContent: "center" }}><Plus size={18} color={t.fg} /></Pressable></PlusMenu>
        <TextInput value={text} onChangeText={setText} placeholder="Add a memory" placeholderTextColor={t.placeholder} maxLength={400} style={{ flex: 1, minWidth: 0, color: t.fg, fontSize: 15 }} onSubmitEditing={() => void add()} returnKeyType="done" />
        <MenuPick options={TOPICS.map((x) => ({ id: x.id, label: x.label }))} value={saveTopic} onChange={(v) => { setSaveTopic(v); setTopic(v); }}>
          <View style={{ height: 36, paddingLeft: 14, paddingRight: 10, borderWidth: 1, borderColor: t.line2, borderRadius: 999, backgroundColor: t.input, flexDirection: "row", alignItems: "center", gap: 6 }}><Text style={{ color: t.fg, fontSize: 13 }}>{TOPICS.find((x) => x.id === saveTopic)?.label}</Text><ChevronsUpDown size={13} color={t.muted} /></View>
        </MenuPick>
        <Pressable accessibilityLabel="Save memory" disabled={!text.trim() || busy} onPress={() => void add()} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: text.trim() && !busy ? t.accent : t.line, alignItems: "center", justifyContent: "center" }}><ArrowUp size={18} color={t.onAccent} /></Pressable>
      </View>
    </View>
  );

  return (
    <Page title="Memory" footer={footer} scroll={false} pad={false}><View style={{ flex: 1, padding: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Pressable accessibilityLabel="Back to Core" onPress={() => (router.canGoBack() ? router.back() : router.navigate("/core" as never))} hitSlop={8} style={{ width: 40, height: 44, justifyContent: "center", marginLeft: -8 }}><ChevronLeft size={24} color={t.fg} /></Pressable>
        <Pressable onPress={() => setImporting(true)} style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 40, paddingHorizontal: 16, borderRadius: 999, backgroundColor: t.accent }}><Upload size={15} color={t.onAccent} /><Text style={{ color: t.onAccent, fontSize: 14, fontWeight: "500" }}>Import</Text></Pressable>
      </View>
      <View style={{ alignItems: "center", marginTop: 6 }}>
        <Text style={{ color: t.fg, fontSize: 22, fontWeight: "600", letterSpacing: -0.4 }}>Your creative memory</Text>
        <Text style={{ color: t.muted, fontSize: 18, fontWeight: "500", marginTop: 4 }}>{items === null ? "Loading…" : items.length === 0 ? "Nothing remembered yet" : `${items.length} thing${items.length > 1 ? "s" : ""} remembered`}</Text>
      </View>

      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <View style={{ width: SIZE + NODE, height: SIZE + NODE, alignItems: "center", justifyContent: "center" }}>
          <View style={{ width: SIZE, height: SIZE }}>
            <View style={{ position: "absolute", left: 0, top: 0, width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 1, borderStyle: "dashed", borderColor: t.line2 }} />
            <View style={{ position: "absolute", left: SIZE * 0.15, top: SIZE * 0.15, width: SIZE * 0.70, height: SIZE * 0.70, borderRadius: SIZE, borderWidth: 1, borderStyle: "dashed", borderColor: t.line2, opacity: 0.75 }} />
            <Breathe size={SIZE * 0.46} left={SIZE * 0.27} top={SIZE * 0.27} light={t.mode === "light"} />
            <Spin seconds={60}>{(back) => TOPICS.filter((x) => x.ring === 0).map((x) => node(x, back))}</Spin>
            <Spin seconds={44} reverse>{(back) => TOPICS.filter((x) => x.ring === 1).map((x) => node(x, back))}</Spin>
          </View>
        </View>
      </View>

      {open ? <Pressable onPress={() => setOpen(false)} style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }} /> : null}
      {open ? (
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, maxHeight: "62%", paddingHorizontal: 10, paddingBottom: 12, borderWidth: 1, borderColor: t.line2, borderRadius: 22, backgroundColor: t.card }}>
          <Pressable accessibilityLabel="Hide history" onPress={() => setOpen(false)} {...swipe.panHandlers} style={{ height: 30, alignItems: "center", justifyContent: "center" }}><View style={{ width: 38, height: 5, borderRadius: 3, backgroundColor: t.muted2 }} /></Pressable>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 4 }}>
            {items === null ? <Spinner /> : shown.map((i) => (
              <View key={i.id} style={{ padding: 12, paddingRight: 44, borderWidth: 1, borderColor: t.line2, borderRadius: 16, backgroundColor: t.input, gap: 4 }}>
                <Text style={{ color: t.accent, fontSize: 11, fontWeight: "600", letterSpacing: 0.7, textTransform: "uppercase" }}>{TOPICS.find((x) => x.id === i.topic)?.label}</Text>
                <Text style={{ color: t.fg, fontSize: 14, lineHeight: 20 }}>{i.text}</Text>
                {i.source === "agent" ? <Text style={{ color: t.muted2, fontSize: 12 }}>saved by the assistant</Text> : null}
                <Pressable accessibilityLabel="Forget this" onPress={() => void remove(i.id)} hitSlop={8} style={{ position: "absolute", top: 8, right: 8, width: 30, height: 30, alignItems: "center", justifyContent: "center" }}><Trash2 size={15} color={t.muted} /></Pressable>
              </View>
            ))}
          </ScrollView>
        </View>
      ) : null}
      <ImportMemory open={importing} onClose={() => setImporting(false)} onImported={(added, skipped) => { setMsg(`Added ${added} ${added === 1 ? "memory" : "memories"}${skipped ? ` (${skipped} skipped, memory is full)` : ""}.`); load(); }} />
    </View></Page>
  );
}
