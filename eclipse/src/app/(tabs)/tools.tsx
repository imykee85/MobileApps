import { useRouter } from "expo-router";
import { Image } from "expo-image";
import * as SecureStore from "expo-secure-store";
import { ArrowDownAZ, ArrowUp, ChevronRight, Film, Image as ImageIcon, Inbox, LayoutGrid, List, Palette, Plus, Shapes, Type, Wrench } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { MenuPick } from "@/components/MenuPick";
import { VideoRefsSheet, type PicPick } from "@/components/VideoRefsSheet";
import { useSession } from "@/lib/session";
import { Text } from "@/components/AppText";
import { Page } from "@/components/Shell";
import { ConnectHeader, ConnectNav, EmptyCard, FindRow, H2, SquareBtn, UTabs } from "@/components/connect/kit";
import { useApi } from "@/lib/api";
import { TOOLS, type Tool } from "@/lib/catalog";
import { API_URL } from "@/lib/config";
import { useTheme } from "@/theme";

// The Tools page, copied from the web (ToolsView.tsx + tools.css): the "What do you want to build?" box, Explore / Eclipse tools / My tools tabs, search with card/list and sort,
// Featured cards with a headline over the picture and an Open button, and "Built with Core" for the tools you made.
const VIEW_KEY = "eclipse-tools-view";
const RECENT_KEY = "eclipse-tools-recent";
const KINDS = ["Auto", "Page in the browser", "Runs on a computer"];
const INPUTS = ["Any input", "Pictures", "Text", "Videos", "Numbers or tables"];
const LOOKS = ["Any look", "Minimal", "Bold", "Playful", "Editorial"];
const MAX_ATTACH = 50;
type Tab = "explore" | "eclipse" | "mine";
type Built = { id: string; name: string; description: string; kind: string };

export default function Tools() {
  const t = useTheme();
  const router = useRouter();
  const api = useApi();
  const [idea, setIdea] = useState("");
  const [kind, setKind] = useState(KINDS[0]);
  const [input, setInput] = useState(INPUTS[0]);
  const [look, setLook] = useState(LOOKS[0]);
  const { current } = useSession();
  // The + attaches pictures; they go with the first message of the Core chat.
  const [attachOpen, setAttachOpen] = useState(false);
  const [picked, setPicked] = useState<PicPick[]>([]);
  const [tab, setTab] = useState<Tab>("explore");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"cards" | "list">("cards");
  const [sort, setSort] = useState<"name" | "kind">("name");
  const [recent, setRecent] = useState<string[]>([]);
  const [built, setBuilt] = useState<Built[]>([]);

  useEffect(() => {
    SecureStore.getItemAsync(VIEW_KEY).then((v) => { if (v === "list") setView("list"); }).catch(() => {});
    SecureStore.getItemAsync(RECENT_KEY).then((v) => { try { if (v) setRecent(JSON.parse(v)); } catch {} }).catch(() => {});
    api.get<{ tools: Built[] }>("/api/core/tools").then((d) => { if (Array.isArray(d?.tools)) setBuilt(d.tools); }).catch(() => {});
  }, [api]);
  const flip = () => { const n = view === "cards" ? "list" : "cards"; setView(n); SecureStore.setItemAsync(VIEW_KEY, n).catch(() => {}); };
  const start = (message: string, attach: string[] = []) => router.push({ pathname: "/core", params: { start: message, ...(attach.length ? { attach: attach.join(",") } : {}) } });
  const brief = (text: string) => `Build me a mini tool that does this: ${text}${kind !== KINDS[0] ? `\nKind: ${kind.toLowerCase()}.` : ""}${input !== INPUTS[0] ? `\nIt works on: ${input.toLowerCase()}.` : ""}${look !== LOOKS[0] ? `\nLook: ${look.toLowerCase()}.` : ""}`;
  function open(x: Tool) {
    const next = [x.id, ...recent.filter((r) => r !== x.id)].slice(0, 12);
    setRecent(next); SecureStore.setItemAsync(RECENT_KEY, JSON.stringify(next)).catch(() => {});
    start(x.start);
  }

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = TOOLS.filter((x) => !q || x.name.toLowerCase().includes(q) || x.blurb.toLowerCase().includes(q));
    return [...list].sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name)));
  }, [query, sort]);
  const hot = tab === "mine" ? recent.map((id) => TOOLS.find((x) => x.id === id)).filter((x): x is Tool => Boolean(x)) : tab === "explore" && !query ? shown.slice(0, 4) : shown;
  const ico = (x: Tool) => <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: t.active, alignItems: "center", justifyContent: "center" }}>{x.kind === "Video" ? <Film size={18} color={t.fg} /> : <ImageIcon size={18} color={t.fg} />}</View>;
  const openBtn = (x: Tool) => <Pressable onPress={() => open(x)} style={{ paddingVertical: 9, paddingHorizontal: 20, borderRadius: 999, backgroundColor: t.accent }}><Text style={{ color: t.onAccent, fontSize: 15, fontWeight: "500" }}>Open</Text></Pressable>;
  const opt = (icon: React.ReactNode, label: string, onPress: () => void) => <Pressable onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 12, height: 40 }}>{icon}<Text numberOfLines={1} style={{ color: t.muted, fontSize: 15, fontWeight: "500", maxWidth: 150 }}>{label}</Text></Pressable>;

  return (
    <Page title="Tools">
      <ConnectHeader title="Tools" line="Small tools for one job each." />

      <View style={{ marginTop: 26, marginBottom: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 18 }}>
          <View style={{ width: 46, height: 46, borderRadius: 12, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}><Wrench size={22} color={t.onAccent} /></View>
          <Text style={{ flex: 1, color: t.fg, fontSize: 26, fontWeight: "800", letterSpacing: -1 }}>What do you want to build?</Text>
        </View>
        <View style={{ paddingTop: 14, paddingBottom: 12, paddingLeft: 18, paddingRight: 14, borderWidth: 1, borderColor: t.line2, borderRadius: 28, backgroundColor: t.box }}>
          <TextInput value={idea} onChangeText={setIdea} multiline placeholder="Describe a tool, for example: turn my product photo into a lookbook" placeholderTextColor={t.placeholder} accessibilityLabel="Describe a tool"
            style={{ color: t.fg, fontSize: 16, lineHeight: 24, minHeight: 56, maxHeight: 120, paddingTop: 4, paddingBottom: 10, textAlignVertical: "top" }} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Pressable accessibilityLabel={`Attach pictures from your Library${picked.length ? ` (${picked.length})` : ""}`} onPress={() => setAttachOpen(true)} style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center", backgroundColor: picked.length ? t.active : "transparent" }}><Plus size={18} color={t.fg} />{picked.length ? <View style={{ position: "absolute", top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.onAccent, fontSize: 11, fontWeight: "700" }}>{picked.length}</Text></View> : null}</Pressable>
            <MenuPick options={KINDS.map((k) => ({ id: k, label: k }))} value={kind} onChange={setKind}>
              <View accessibilityLabel="Kind of tool" style={{ flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 12, height: 40 }}><Shapes size={15} color={t.muted} /><Text numberOfLines={1} style={{ color: t.muted, fontSize: 15, fontWeight: "500", maxWidth: 150 }}>{kind}</Text></View>
            </MenuPick>
            <MenuPick options={INPUTS.map((k) => ({ id: k, label: k }))} value={input} onChange={setInput}>
              <View accessibilityLabel="What it works on" style={{ flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 12, height: 40 }}><Type size={15} color={t.muted} /><Text numberOfLines={1} style={{ color: t.muted, fontSize: 15, fontWeight: "500", maxWidth: 150 }}>{input}</Text></View>
            </MenuPick>
            <Pressable accessibilityLabel="Create" disabled={!idea.trim()} onPress={() => start(brief(idea.trim()), picked.map((x) => (x.type === "upload" ? `up_${x.id}` : x.id)))} style={{ marginLeft: "auto", width: 44, height: 44, borderRadius: 999, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", opacity: idea.trim() ? 1 : 0.5 }}><ArrowUp size={18} color={t.onAccent} /></Pressable>
          </View>
        </View>
      </View>

      <ConnectNav current="/tools" />
      <View style={{ marginTop: 6 }}>
        <UTabs tabs={[["explore", "Explore"], ["eclipse", "Eclipse tools"], ["mine", "My tools"]]} value={tab} onChange={(v) => setTab(v as Tab)} />
        {tab !== "mine" ? (
          <FindRow value={query} onChange={setQuery} buttons={<>
            <SquareBtn label={view === "cards" ? "Show as list" : "Show as cards"} onPress={flip}>{view === "cards" ? <List size={18} color={t.fg} /> : <LayoutGrid size={18} color={t.fg} />}</SquareBtn>
            <SquareBtn label="Sort" onPress={() => setSort((s) => (s === "name" ? "kind" : "name"))}>{sort === "name" ? <ArrowDownAZ size={18} color={t.fg} /> : <Shapes size={18} color={t.fg} />}</SquareBtn>
          </>} />
        ) : null}
      </View>

      {tab === "mine" && built.length > 0 ? (
        <View>
          <H2 icon={<Wrench size={22} color={t.accent} />}>Built with Core</H2>
          <View style={{ gap: 8, marginBottom: 22 }}>
            {built.map((b) => (
              <View key={b.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: t.line, borderRadius: 16, backgroundColor: t.card }}>
                <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: t.active, alignItems: "center", justifyContent: "center" }}>{b.kind === "browser" ? <LayoutGrid size={18} color={t.fg} /> : <Wrench size={18} color={t.fg} />}</View>
                <View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={{ color: t.fg, fontSize: 17, fontWeight: "500" }}>{b.name}</Text><Text numberOfLines={1} style={{ color: t.muted, fontSize: 14 }}>{b.description}</Text></View>
                <Pressable onPress={() => start(`Open my tool "${b.name}" (id: ${b.id}).`)} style={{ paddingVertical: 9, paddingHorizontal: 20, borderRadius: 999, backgroundColor: t.accent }}><Text style={{ color: t.onAccent, fontSize: 15, fontWeight: "500" }}>Open</Text></Pressable>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {tab === "mine" && recent.length === 0 ? (built.length > 0 ? null : <EmptyCard icon={<Inbox size={44} strokeWidth={1.4} color={t.muted2} />} title="No tools opened yet" body="Tools you open appear here so you can jump back in." />) : (
        <View>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <H2 icon={<LayoutGrid size={22} color={t.accent} />}>{tab === "mine" ? "Recently opened" : tab === "explore" && !query ? "Featured" : "All tools"}</H2>
            {tab === "explore" && !query ? <Pressable onPress={() => setTab("eclipse")} style={{ flexDirection: "row", alignItems: "center", marginTop: 14 }}><Text style={{ color: t.fg, fontSize: 16, fontWeight: "500" }}>See all</Text><ChevronRight size={18} color={t.fg} /></Pressable> : null}
          </View>
          <View style={{ gap: view === "list" ? 12 : 22 }}>
            {hot.map((x) => view === "list" ? (
              <View key={x.id} style={{ flexDirection: "row", alignItems: "center", gap: 16, padding: 10, borderWidth: 1, borderColor: t.line, borderRadius: 22, backgroundColor: t.card }}>
                <View style={{ width: 112, height: 84, borderRadius: 14, overflow: "hidden" }}>
                  <Image source={{ uri: `${API_URL}${x.image}` }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
                  <View style={{ position: "absolute", inset: 0, backgroundColor: "rgba(0,0,0,.4)", alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#fff", fontSize: 16, fontWeight: "800", textTransform: "uppercase", textAlign: "center" }}>{x.headline}</Text></View>
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>{ico(x)}<View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={{ color: t.fg, fontSize: 17, fontWeight: "500" }}>{x.name}</Text><Text numberOfLines={1} style={{ color: t.muted, fontSize: 14 }}>{x.blurb}</Text></View></View>
                  <View style={{ alignItems: "flex-end" }}>{openBtn(x)}</View>
                </View>
              </View>
            ) : (
              <View key={x.id} style={{ gap: 12 }}>
                <View style={{ width: "100%", aspectRatio: 16 / 11, borderRadius: 18, overflow: "hidden", borderWidth: 1, borderColor: t.line2, backgroundColor: t.input }}>
                  <Image source={{ uri: `${API_URL}${x.image}` }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
                  <View style={{ position: "absolute", inset: 0, backgroundColor: "rgba(0,0,0,.38)", alignItems: "center", justifyContent: "center", paddingHorizontal: 16 }}>
                    <Text style={{ color: "#fff", fontSize: 30, fontWeight: "800", letterSpacing: -1.2, textTransform: "uppercase", textAlign: "center" }}>{x.headline}</Text>
                  </View>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 4 }}>
                  {ico(x)}
                  <View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={{ color: t.fg, fontSize: 17, fontWeight: "500" }}>{x.name}</Text><Text numberOfLines={1} style={{ color: t.muted, fontSize: 14 }}>{x.blurb}</Text></View>
                  {openBtn(x)}
                </View>
              </View>
            ))}
          </View>
          {hot.length === 0 ? <Text style={{ color: t.muted, margin: 30 }}>No tools match “{query}”.</Text> : null}
        </View>
      )}
      <VideoRefsSheet open={attachOpen} onClose={() => setAttachOpen(false)} title="Attach pictures" projectId={current?.id} pics={picked} onPics={(l) => setPicked(l.slice(0, MAX_ATTACH))} picMax={MAX_ATTACH} clips={[]} onClips={() => {}} clipMax={0} sounds={[]} onSounds={() => {}} soundMax={0} />
    </Page>
  );
}
