import * as SecureStore from "expo-secure-store";
import { BadgeCheck, Check, Code, FileText, Inbox, LayoutGrid, List, ListChecks, Mail, MessageSquare, Plus, Share2, Video, X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Alert } from "@/components/AppAlert";
import { Text } from "@/components/AppText";
import { BrandLogo } from "@/components/BrandLogo";
import { Page } from "@/components/Shell";
import { CnBtn, CnModal, ConnectHeader, ConnectNav, EmptyCard, Field, FindRow, H2, SoonTag, SquareBtn, UTabs } from "@/components/connect/kit";
import { errText, useApi } from "@/lib/api";
import { connectorGroups, connectorId, connectorWorkflows, directConnectors, type Connector } from "@/lib/connectors";
import { useTheme } from "@/theme";

// The Connectors page, copied from the web (AppsView.tsx + connect.css): Explore / My connectors tabs, search with a list/grid switch, the "Best workflows" row, the grouped app rows
// (logo, name, one line, a round + or a check), the connect dialog with the fields each app needs, and the list of what is connected.
const VIEW_KEY = "eclipse-connect-apps-view";
const GROUP_ICON = (icon: string, c: string) => {
  const p = { size: 20, color: c };
  return icon === "share" ? <Share2 {...p} /> : icon === "message" ? <MessageSquare {...p} /> : icon === "mail" ? <Mail {...p} /> : icon === "docs" ? <FileText {...p} /> : icon === "tasks" ? <ListChecks {...p} /> : icon === "code" ? <Code {...p} /> : <Video {...p} />;
};
const FLOW_BG: [string, string, string][] = [["#b9c9f3", "#9db6f0", "#c9b5ef"], ["#66c7d9", "#7a8fe0", "#d96aa8"], ["#f1c9a0", "#e79a8f", "#c78bd6"], ["#a9dcc0", "#86c3b1", "#8fa6e0"]];

function FlowArt({ i, art, brand, w }: { i: number; art: "chat" | "post"; brand: string; w: number }) {
  const h = w / 1.14;
  const name = connectorGroups.flatMap((g) => g.items).find((c) => c.brand === brand)?.name ?? "";
  const bar = (width: string, color = "rgba(0,0,0,.14)") => <View style={{ height: 9, width: width as never, borderRadius: 5, backgroundColor: color }} />;
  return (
    <View style={{ width: w, height: h, overflow: "hidden", alignItems: "center", justifyContent: "center" }}>
      <Svg width={w} height={h} style={{ position: "absolute" }}>
        <Defs><LinearGradient id={`fl${i}`} x1="0" y1="0" x2="0.4" y2="1">{FLOW_BG[i % 4].map((c, k) => <Stop key={k} offset={k / 2} stopColor={c} />)}</LinearGradient></Defs>
        <Rect width={w} height={h} fill={`url(#fl${i})`} />
      </Svg>
      {art === "chat" ? (
        <View style={{ width: "52%", height: "86%", marginTop: "14%", padding: 12, paddingHorizontal: 10, gap: 7, borderWidth: 3, borderBottomWidth: 0, borderColor: "rgba(20,20,30,.85)", borderTopLeftRadius: 22, borderTopRightRadius: 22, backgroundColor: "rgba(255,255,255,.88)" }}>
          <View style={{ width: "36%", height: 7, alignSelf: "center", borderRadius: 4, backgroundColor: "rgba(0,0,0,.18)", marginBottom: 4 }} />
          {bar("100%")}{bar("60%")}
          <View style={{ height: 46, borderRadius: 10, backgroundColor: "#9b6b8f" }} />
          {bar("100%")}{bar("60%")}
        </View>
      ) : (
        <>
          <View style={{ position: "absolute", top: 12, left: 12, paddingVertical: 5, paddingHorizontal: 10, borderRadius: 999, backgroundColor: "rgba(20,20,30,.78)" }}><Text style={{ color: "#fff", fontSize: 11, fontWeight: "500" }}>Publishing to {name}</Text></View>
          <View style={{ width: "44%", height: "58%", marginTop: -h * 0.08, borderRadius: 14, backgroundColor: "#9b6b8f" }} />
          <View style={{ position: "absolute", left: 12, right: 12, bottom: 12, gap: 6, padding: 10, paddingHorizontal: 12, borderRadius: 14, backgroundColor: "rgba(20,20,30,.82)" }}>
            <View style={{ height: 7, borderRadius: 4, backgroundColor: "rgba(255,255,255,.55)" }} /><View style={{ height: 7, width: "55%", borderRadius: 4, backgroundColor: "rgba(255,255,255,.35)" }} />
          </View>
        </>
      )}
    </View>
  );
}

export default function Connectors() {
  const t = useTheme();
  const api = useApi();
  const [tab, setTab] = useState<"explore" | "mine">("explore");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"list" | "grid">("list");
  const [linked, setLinked] = useState<Record<string, string>>({});
  const [target, setTarget] = useState<Connector | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    SecureStore.getItemAsync(VIEW_KEY).then((v) => { if (v === "grid") setView("grid"); }).catch(() => {});
    api.get<{ items: { id: string; label: string }[] }>("/api/connectors").then((d) => setLinked(Object.fromEntries((d.items ?? []).map((i) => [i.id, i.label])))).catch(() => {});
  }, [api]);
  const flip = () => { const n = view === "list" ? "grid" : "list"; setView(n); SecureStore.setItemAsync(VIEW_KEY, n).catch(() => {}); };
  function begin(c: Connector) { setTarget(c); setValues({}); setError(""); }
  async function connect() {
    if (!target) return;
    setBusy(true); setError("");
    const id = connectorId(target);
    try { const d = await api.post<{ label: string }>(`/api/connectors/${id}`, values); setLinked((l) => ({ ...l, [id]: d.label })); setTarget(null); }
    catch (e) { setError(errText(e, "Could not connect.")); } finally { setBusy(false); }
  }
  async function disconnect(c: Connector) {
    const id = connectorId(c);
    // Shown as disconnected only once the server has really forgotten the app's key.
    try { await api.del(`/api/connectors/${id}`); setLinked((l) => { const n = { ...l }; delete n[id]; return n; }); }
    catch (e) { Alert.alert(`${c.name} is still connected`, errText(e, "It could not be disconnected. Please try again.")); }
  }
  const spec = target ? directConnectors[connectorId(target)] : undefined;
  const mine = connectorGroups.flatMap((g) => g.items).filter((c) => linked[connectorId(c)] !== undefined);
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return connectorGroups.map((g) => ({ ...g, items: g.items.filter((c) => !q || c.name.toLowerCase().includes(q) || c.blurb.toLowerCase().includes(q)) })).filter((g) => g.items.length > 0);
  }, [query]);

  const row = (c: Connector, grid: boolean) => {
    const id = connectorId(c), on = linked[id] !== undefined, direct = Boolean(directConnectors[id]);
    return (
      <View key={c.name} style={{ flexDirection: grid ? "column" : "row", alignItems: grid ? "flex-start" : "center", gap: 14, padding: 12, borderWidth: 1, borderColor: t.line2, borderRadius: 22, backgroundColor: t.card, width: grid ? "48.5%" : "100%" }}>
        <BrandLogo brand={c.brand} size={58} />
        <View style={{ flex: grid ? undefined : 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={{ color: t.fg, fontSize: 17, fontWeight: "500" }}>{c.name}</Text>
          <Text numberOfLines={2} style={{ color: t.muted, fontSize: 14, lineHeight: 19 }}>{c.blurb}</Text>
        </View>
        {on ? <Pressable accessibilityLabel={`${c.name} is connected. Disconnect`} onPress={() => void disconnect(c)} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: "rgba(63,138,31,.18)", alignItems: "center", justifyContent: "center" }}><Check size={20} color="#3f8a1f" /></Pressable>
        : direct ? <Pressable accessibilityLabel={`Connect ${c.name}`} onPress={() => begin(c)} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: t.card, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><Plus size={20} color={t.fg} /></Pressable>
          : <SoonTag />}
      </View>
    );
  };

  return (
    <Page onRefresh={() => api.get<{ items: { id: string; label: string }[] }>("/api/connectors").then((d) => setLinked(Object.fromEntries((d.items ?? []).map((i) => [i.id, i.label]))))} title="Connectors">
      <ConnectHeader title="Connectors" badge={<SoonTag />} line="Link the apps where you publish, store files and chat." />
      <ConnectNav current="/connectors" />
      <View style={{ marginTop: 6 }}>
        <UTabs tabs={[["explore", "Explore"], ["mine", "My connectors"]]} value={tab} onChange={(v) => setTab(v as "explore" | "mine")} />
        {tab === "explore" ? (
          <FindRow value={query} onChange={setQuery} buttons={<SquareBtn label={view === "list" ? "Show as grid" : "Show as list"} onPress={flip}>{view === "list" ? <LayoutGrid size={18} color={t.fg} /> : <List size={18} color={t.fg} />}</SquareBtn>} />
        ) : null}
      </View>

      {tab === "mine" ? (
        mine.length === 0 ? <EmptyCard icon={<Inbox size={44} strokeWidth={1.4} color={t.muted2} />} title="Nothing connected yet" body="Connectors you add will appear here." /> : (
          <View style={{ gap: 10, marginTop: 18 }}>
            {mine.map((c) => (
              <View key={c.name} style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 12, borderWidth: 1, borderColor: t.line2, borderRadius: 22, backgroundColor: t.card }}>
                <BrandLogo brand={c.brand} size={58} />
                <View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={{ color: t.fg, fontSize: 17, fontWeight: "500" }}>{c.name}</Text><Text numberOfLines={1} style={{ color: t.muted, fontSize: 14 }}>{linked[connectorId(c)]}</Text></View>
                <CnBtn label="Disconnect" onPress={() => void disconnect(c)} />
              </View>
            ))}
          </View>
        )
      ) : (
        <View>
          {!query ? (
            <View>
              <H2 icon={<BadgeCheck size={24} color={t.accent} />}>Best workflows</H2>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingBottom: 4 }}>
                {connectorWorkflows.map((w, i) => (
                  <View key={w.title} style={{ width: 300, overflow: "hidden", borderWidth: 1, borderColor: t.line2, borderRadius: 22, backgroundColor: t.card }}>
                    <FlowArt i={i} art={w.art} brand={w.brand} w={278} />
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, paddingHorizontal: 14 }}><BrandLogo brand={w.brand} size={40} /><Text style={{ flex: 1, color: t.fg, fontSize: 16, fontWeight: "500", lineHeight: 21 }}>{w.title}</Text></View>
                  </View>
                ))}
              </ScrollView>
            </View>
          ) : null}
          {groups.map((g) => (
            <View key={g.title}>
              <H2 icon={GROUP_ICON(g.icon, t.fg)}>{g.title}</H2>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>{g.items.map((c) => row(c, view === "grid"))}</View>
            </View>
          ))}
          {groups.length === 0 ? <Text style={{ color: t.muted, margin: 30 }}>No connectors match “{query}”.</Text> : null}
        </View>
      )}

      <CnModal open={!!target} onClose={() => setTarget(null)} title={`Connect ${target?.name ?? ""}`} line={spec ? `${spec.help} ${spec.verifyOnly ? "We check the key with the service first (nothing is posted)" : "We send a test message first"}, and keep the credential encrypted.` : `${target?.name ?? ""} connects through a sign-in the service has to approve. Press Connect to start it.`}>
        {spec ? spec.fields.map((f) => <Field key={f.key} label={f.label} value={values[f.key] ?? ""} onChange={(v) => setValues({ ...values, [f.key]: v })} placeholder={f.hint} />) : null}
        {error ? <Text style={{ color: t.danger, fontSize: 14, marginBottom: 8 }}>{error}</Text> : null}
        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 8 }}>
          <CnBtn label="Cancel" icon={<X size={14} color={t.fg} />} onPress={() => setTarget(null)} />
          <CnBtn red label={busy ? "Connecting…" : "Connect"} disabled={busy || (spec ? spec.fields.some((f) => !f.optional && !(values[f.key] ?? "").trim()) : false)} onPress={() => void connect()} />
        </View>
      </CnModal>
    </Page>
  );
}
