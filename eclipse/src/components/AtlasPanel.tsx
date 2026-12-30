import { Grab, SwipeArea, SwipeRoot, SwipeScroll, useSwipeDown } from "@/components/SwipeDown";
import { AlertHost } from "@/components/AppAlert";
import { ReportLink } from "@/components/ReportLink";
import { PlusMenu } from "@/components/PlusMenu";
import { RightsGateHost } from "@/components/RightsGate";
import { reportTouch } from "@/lib/atlas/look";
import * as Clipboard from "expo-clipboard";
import { ArrowUp, Copy, History, Maximize2, Minimize2, Pencil, Play, Plus, RotateCcw, Square, SquarePen, Trash2, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Dimensions, Modal, Pressable, ScrollView, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { Image } from "expo-image";
import { AtlasBot } from "@/components/AtlasBot";
import { ScaleView, useKeyboard } from "@/components/ScaleView";
import { ManualSheet } from "@/components/ManualSheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SCALE } from "@/lib/scale";
import { errText, useApi, useAuthHeaders } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { matchCommands } from "@/lib/atlas/commands";
import { diffWords, thinkingLines, type Proposal } from "@/lib/atlas/proposal";
import { atlas, canUseFrame, useAtlas, type Attach, type AttachedDoc, type HostPicture, type Msg } from "@/lib/atlas/store";
import { attachFromDevice } from "@/lib/atlas/attach";
import type { Source } from "@/lib/device-pick";
import type { PlanState } from "@/lib/atlas/plan";
import type { MissionSpec, MissionView } from "@/lib/atlas/mission-spec";
import { creditsText } from "@/lib/image-start";
import { AttachmentViewer, type Viewed } from "@/components/AttachmentViewer";
import { useSession } from "@/lib/session";
import { useTheme } from "@/theme";

const MAX_ATTACH = 8;
const CHIPS: { label: string; text: string; needsRef?: boolean }[] = [
  { label: "Improve my prompt", text: "Improve my prompt." },
  { label: "Help me start", text: "Help me start. Ask me a few short questions, one at a time, then write the prompt." },
  { label: "Match my reference", text: "Match the look of the reference picture in my prompt box.", needsRef: true },
  { label: "Make it moodier", text: "Make my prompt moodier." },
];
const SCENE_CHIPS: typeof CHIPS = [
  { label: "What would you change?", text: "Watch the scene. What would you change?" },
  { label: "Better camera", text: "Give this scene a better camera move." },
  { label: "Make it moodier", text: "Make this scene moodier." },
];

function Thinking({ page }: { page?: string }) {
  const t = useTheme();
  const lines = thinkingLines(page);
  const [i, setI] = useState(() => Math.floor(Math.random() * lines.length));
  useEffect(() => { const id = setInterval(() => setI((n) => n + 1), 2200); return () => clearInterval(id); }, []);
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><ActivityIndicator size="small" color={t.muted} /><Text style={{ color: t.muted, fontSize: 15 }}>{lines[i % lines.length]}…</Text></View>;
}

function ProposalCard({ p, busy, onApply }: { p: Proposal; busy: boolean; onApply: (gen: boolean) => void }) {
  const t = useTheme();
  const done = !!p.applied;
  const pieces = p.prompt ? diffWords(p.before, p.prompt) : [];
  return (
    <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 14, padding: 12, gap: 10, backgroundColor: t.input }}>
      {p.prompt ? (
        <View style={{ gap: 4 }}>
          <Text style={{ color: t.muted2, fontSize: 11, fontWeight: "700", letterSpacing: 1 }}>PROMPT</Text>
          {p.before.trim() ? <Text style={{ color: t.muted, fontSize: 15, textDecorationLine: "line-through" }}>{p.before}</Text> : null}
          <Text style={{ color: t.fg, fontSize: 15 }} selectable>{pieces.map((x, i) => <Text key={i} style={x.added && p.before.trim() ? { backgroundColor: `${t.accent}3d` } : undefined}>{x.text}</Text>)}</Text>
        </View>
      ) : null}
      {p.settings.map((l) => (
        <View key={l.label} style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={{ color: t.muted, fontSize: 15 }}>{l.label}</Text>
          <Text style={{ color: t.fg, fontSize: 15 }}>{l.from ? `${l.from} → ` : ""}{l.to}</Text>
        </View>
      ))}
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable disabled={done || busy} onPress={() => onApply(false)} style={{ flex: 1, height: 38, borderRadius: 999, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center", opacity: done ? 0.5 : 1 }}><Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>{p.applied === "apply" ? "Applied ✓" : "Apply"}</Text></Pressable>
        <Pressable disabled={done || busy} onPress={() => onApply(true)} style={{ flex: 1.4, height: 38, borderRadius: 999, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", opacity: done ? 0.5 : 1 }}><Text style={{ color: t.onAccent, fontSize: 15, fontWeight: "600" }}>{p.applied === "generate" ? "Applied ✓" : "Apply and generate"}</Text></Pressable>
      </View>
    </View>
  );
}

function PlanCard({ plan, busy, onApprove, onStop }: { plan: PlanState; busy: boolean; onApprove: () => void; onStop: () => void }) {
  const t = useTheme();
  const running = plan.status === "running";
  return (
    <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 14, padding: 12, gap: 8, backgroundColor: t.input }}>
      <Text style={{ color: t.fg, fontSize: 16, fontWeight: "700" }}>{plan.spec.title}</Text>
      {plan.steps.map((s) => (
        <View key={s.id} style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
          <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: s.state === "failed" ? t.danger : s.state === "done" ? t.accent : t.line2, backgroundColor: s.state === "done" ? t.accent : "transparent", alignItems: "center", justifyContent: "center", marginTop: 2 }}><Text style={{ color: s.state === "done" ? t.onAccent : t.fg, fontSize: 11 }}>{s.state === "done" ? "✓" : s.state === "failed" ? "!" : s.state === "running" ? "…" : ""}</Text></View>
          <Text style={{ color: t.fg, fontSize: 15, flex: 1 }}>{s.label}{s.error ? <Text style={{ color: t.danger }}> {s.error}</Text> : null}</Text>
        </View>
      ))}
      {plan.price != null && plan.status === "ready" ? <Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>Total {creditsText(plan.price)}</Text> : null}
      {plan.note ? <Text style={{ color: t.muted, fontSize: 13 }}>{plan.note}</Text> : null}
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        {plan.status === "ready" ? <Pressable disabled={busy} onPress={onApprove} style={{ paddingHorizontal: 16, height: 38, justifyContent: "center", borderRadius: 999, backgroundColor: t.accent }}><Text style={{ color: t.onAccent, fontSize: 15, fontWeight: "600" }}>Approve plan</Text></Pressable> : null}
        {running ? <Pressable onPress={onStop} style={{ paddingHorizontal: 16, height: 38, justifyContent: "center", borderRadius: 999, borderWidth: 1, borderColor: t.line2 }}><Text style={{ color: t.fg, fontSize: 15 }}>Stop after this step</Text></Pressable> : null}
        {plan.status === "done" ? <Text style={{ color: t.muted, fontSize: 14 }}>All done. It is in your Gallery.</Text> : null}
        {plan.status === "canceled" ? <Text style={{ color: t.muted, fontSize: 14 }}>Stopped.</Text> : null}
      </View>
    </View>
  );
}

function MissionCard({ spec, id, error, busy, onStart }: { spec: MissionSpec; id?: string; error?: string; busy: boolean; onStart: () => void }) {
  const t = useTheme();
  const api = useApi();
  const [view, setView] = useState<MissionView | null>(null);
  const [reply, setReply] = useState("");
  const [err, setErr] = useState("");
  const [working, setWorking] = useState(false);
  const live = !view || view.status === "running" || view.status.startsWith("waiting");
  useEffect(() => {
    if (!id || !live) return;
    let stop = false;
    const look = async () => { try { const v = await api.get<MissionView>(`/api/agent/missions/${id}`); if (!stop && v?.id) setView(v); } catch (e) { if ((e as { status?: number }).status === 404 && !stop) setErr("This mission can no longer be found."); } };
    void look();
    const tm = setInterval(() => void look(), 4000);
    return () => { stop = true; clearInterval(tm); };
  }, [api, id, live]);
  const act = async (b: { action: "approve" | "decline" | "cancel" } | { action: "reply"; text: string }) => {
    if (!id) return;
    setWorking(true); setErr("");
    try { const v = await api.post<MissionView>(`/api/agent/missions/${id}`, b); setView(v); setReply(""); } catch (e) { setErr(errText(e)); } finally { setWorking(false); }
  };
  const w = view?.waiting;
  const shown = view?.trace.filter((x) => x.kind !== "result").slice(-12) ?? [];
  const btn = (label: string, fn: () => void, primary: boolean, off?: boolean) => <Pressable disabled={off} onPress={fn} style={{ paddingHorizontal: 16, height: 38, justifyContent: "center", borderRadius: 999, backgroundColor: primary ? t.accent : "transparent", borderWidth: primary ? 0 : 1, borderColor: t.line2, opacity: off ? 0.5 : 1 }}><Text style={{ color: primary ? t.onAccent : t.fg, fontSize: 15, fontWeight: primary ? "600" : "400" }}>{label}</Text></Pressable>;
  return (
    <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 14, padding: 12, gap: 8, backgroundColor: t.input }}>
      <Text style={{ color: t.fg, fontSize: 16, fontWeight: "700" }}>Mission</Text>
      <Text style={{ color: t.fg, fontSize: 15 }}>{spec.goal}</Text>
      {!id ? (<>
        <Text style={{ color: t.muted, fontSize: 13 }}>{spec.autopilot && spec.budget > 0 ? `Atlas may commit up to ${spec.budget} credits on its own. Anything beyond that waits for you.` : "Atlas asks before every spend."} It keeps going if you close the app.</Text>
        {error ? <Text style={{ color: t.danger, fontSize: 13 }}>{error}</Text> : null}
        <View style={{ flexDirection: "row" }}>{btn("Start mission", onStart, true, busy)}</View>
      </>) : (<>
        <View style={{ gap: 4 }}>
          {shown.map((x, i) => <Text key={i} style={{ color: x.kind === "error" ? t.danger : x.kind === "say" ? t.fg : t.muted, fontSize: 13 }}>• {x.text}</Text>)}
          {!view ? <Text style={{ color: t.muted, fontSize: 13 }}>Starting…</Text> : null}
        </View>
        {view && view.committed > 0 ? <Text style={{ color: t.fg, fontSize: 14, fontWeight: "600" }}>Committed {creditsText(view.committed)}</Text> : null}
        {w?.kind === "approval" ? (
          <View style={{ gap: 8 }}>
            {w.calls?.map((c) => <Text key={c.id} style={{ color: t.fg, fontSize: 14 }}>• {c.summary}{c.price != null ? ` · ${creditsText(c.price)}` : ""}</Text>)}
            {w.total != null ? <Text style={{ color: t.fg, fontSize: 14, fontWeight: "600" }}>Total {creditsText(w.total)}</Text> : null}
            <View style={{ flexDirection: "row", gap: 8 }}>{btn("Approve", () => void act({ action: "approve" }), true, working)}{btn("Decline", () => void act({ action: "decline" }), false, working)}</View>
          </View>
        ) : null}
        {w?.kind === "question" || w?.kind === "chat" ? (
          <View style={{ gap: 8 }}>
            <Text style={{ color: t.fg, fontSize: 14 }}>{w.question}</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TextInput value={reply} onChangeText={setReply} placeholder="Your answer" placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 16, backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 12, paddingHorizontal: 12, height: 40 }} />
              {btn("Send", () => reply.trim() && void act({ action: "reply", text: reply }), true, working || !reply.trim())}
            </View>
          </View>
        ) : null}
        {view?.summary ? <Text style={{ color: t.muted, fontSize: 13 }}>{view.summary}</Text> : null}
        {err ? <Text style={{ color: t.danger, fontSize: 13 }}>{err}</Text> : null}
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
          {live && view ? btn("Stop mission", () => void act({ action: "cancel" }), false, working) : null}
          {view?.status === "done" ? <Text style={{ color: t.muted, fontSize: 14 }}>Finished. What it made is in your Gallery.</Text> : null}
          {view?.status === "canceled" ? <Text style={{ color: t.muted, fontSize: 14 }}>Stopped.</Text> : null}
        </View>
      </>)}
    </View>
  );
}

const PLAN_LABEL: Record<string, string> = { running: "Running", done: "Done", failed: "Stopped with a problem", canceled: "Stopped", ready: "Waiting for approval" };
const MISSION_LABEL: Record<string, string> = { running: "Working", waiting_approval: "Needs your OK", waiting_user: "Needs your answer", done: "Done", failed: "Stopped with a problem", canceled: "Stopped" };
function Histories() {
  const t = useTheme();
  const api = useApi();
  const [plans, setPlans] = useState<{ id: string; createdAt: string; plan: PlanState }[]>([]);
  const [missions, setMissions] = useState<MissionView[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    const load = () => { api.get<{ plans?: typeof plans }>("/api/plans").then((r) => live && setPlans(r.plans ?? [])).catch(() => {}); api.get<{ missions?: MissionView[] }>("/api/agent/missions").then((r) => live && setMissions(r.missions ?? [])).catch(() => {}); };
    load(); const tm = setInterval(load, 9000);
    return () => { live = false; clearInterval(tm); };
  }, [api]);
  const day = (d: string) => new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  return (
    <>
      {plans.length ? <Text style={{ color: t.fg, fontSize: 15, fontWeight: "700", marginTop: 8 }}>Your plans</Text> : null}
      {plans.map((p) => (
        <View key={p.id} style={{ borderWidth: 1, borderColor: t.line, borderRadius: 12 }}>
          <Pressable style={{ padding: 12, gap: 2 }} onPress={() => setOpenId(openId === p.id ? null : p.id)}><Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }} numberOfLines={1}>{p.plan.spec.title}</Text><Text style={{ color: t.muted, fontSize: 13 }}>{day(p.createdAt)} · {PLAN_LABEL[p.plan.status] ?? p.plan.status}</Text></Pressable>
          {openId === p.id ? <View style={{ padding: 8 }}><PlanCard plan={p.plan} busy={false} onApprove={() => {}} onStop={() => void api.post(`/api/plans/${p.id}`, { action: "cancel" }).catch(() => {})} /></View> : null}
        </View>
      ))}
      {missions.length ? <Text style={{ color: t.fg, fontSize: 15, fontWeight: "700", marginTop: 8 }}>Your missions</Text> : null}
      {missions.map((m) => (
        <View key={m.id} style={{ borderWidth: 1, borderColor: t.line, borderRadius: 12 }}>
          <Pressable style={{ padding: 12, gap: 2 }} onPress={() => setOpenId(openId === m.id ? null : m.id)}><Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }} numberOfLines={1}>{m.goal.slice(0, 60)}</Text><Text style={{ color: t.muted, fontSize: 13 }}>{day(m.createdAt)} · {MISSION_LABEL[m.status] ?? m.status}</Text></Pressable>
          {openId === m.id ? <View style={{ padding: 8 }}><MissionCard spec={{ goal: m.goal, budget: Math.round(m.budget / 10), autopilot: m.autopilot }} id={m.id} busy={false} onStart={() => {}} /></View> : null}
        </View>
      ))}
    </>
  );
}

function FrameImage({ id }: { id: string }) {
  const api = useApi();
  const [src, setSrc] = useState<{ uri: string; headers?: Record<string, string> } | null>(null);
  const ref = useRef(api);
  ref.current = api;
  useEffect(() => { ref.current.authSource(`/api/uploads/${id}/file`).then(setSrc).catch(() => {}); }, [id]);
  return src ? <Image source={src} style={{ width: "100%", aspectRatio: 16 / 9, borderRadius: 10 }} contentFit="cover" /> : null;
}

const Round = ({ label, onPress, children, on, off }: { label: string; onPress: () => void; children: React.ReactNode; on?: boolean; off?: boolean }) => {
  const t = useTheme();
  return <Pressable accessibilityLabel={label} disabled={off} onPress={onPress} hitSlop={6} style={{ width: 38, height: 38, borderRadius: 999, alignItems: "center", justifyContent: "center", borderWidth: on ? 1 : 0, borderColor: t.accent, opacity: off ? 0.4 : 1 }}>{children}</Pressable>;
};

export function AtlasPanel({ open, onClose, clear }: { open: boolean; onClose: () => void; /** Over a scene the person watches while he works: this much of the screen, and the rest stays in full light. */ clear?: number }) {
  const t = useTheme();
  const api = useApi();
  const { messages, past, busy, host, own } = useAtlas(api);
  const [big, setBig] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const [help, setHelp] = useState(false);
  const swipe = useSwipeDown({ open, onClose });
  const [text, setText] = useState("");
  const [atts, setAtts] = useState<Attach[]>([]);
  const [uploading, setUploading] = useState(false);
  const [upPct, setUpPct] = useState<number | null>(null);
  const [attErr, setAttErr] = useState("");
  const [docs, setDocs] = useState<AttachedDoc[]>([]);
  const { current } = useSession();
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [viewingItem, setViewingItem] = useState<Viewed | null>(null);
  // A document opens in full: text in full, PDFs in the phone's PDF view. A sent document keeps its text only (PDFs are not kept once sent).
  function openDoc(d: { name: string; text?: string; pdf?: string }) {
    if (d.pdf) { setViewingItem({ kind: "pdf", uri: `data:application/pdf;base64,${d.pdf}`, name: d.name }); return; }
    setViewingItem({ kind: "text", uri: "", name: d.name, text: d.text ?? "This document was attached by name only. Its text was not kept." });
  }
  // Opens a picture or video added in the chat at full size: pictures from their own address, videos through the signed-in file route.
  async function openAttach(a: Attach) {
    if (a.kind === "picture" && a.url) { setViewingItem({ kind: "picture", uri: a.url, name: a.name }); return; }
    const src = await api.authSource(`/api/generations/${a.id}/file`);
    setViewingItem({ kind: "video", uri: src.uri, headers: src.headers as Record<string, string>, name: a.name });
  }
  const [refs, setRefs] = useState<HostPicture[]>([]);
  const [nod, setNod] = useState(0);
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const kb = useKeyboard();
  const topInset = useSafeAreaInsets().top / SCALE;

  useEffect(() => {
    if (!open) return;
    const read = () => { const p = host ? (host.pictures ? host.pictures() : host.context().pictures ?? []) : []; setRefs((cur) => (JSON.stringify(cur) === JSON.stringify(p) ? cur : p.slice(0, MAX_ATTACH))); };
    read();
    const id = setInterval(read, 800);
    return () => clearInterval(id);
  }, [open, host]);
  useEffect(() => { if (!open) { setBig(false); setShowPast(false); } }, [open]);

  const room = atts.length + docs.length < MAX_ATTACH;
  async function addAny(src?: Source) {
    if (busy || !room) return;
    setAttErr(""); setUploading(true); setUpPct(null);
    try {
      const r = await attachFromDevice(api, current?.id ?? null, setUpPct, src);
      if (r?.att) setAtts((x) => [...x, r.att!].slice(-MAX_ATTACH));
      else if (r?.doc) setDocs((d) => [...d, r.doc!].slice(-MAX_ATTACH));
      else if (r?.error) setAttErr(r.error);
    } catch (e) { setAttErr(errText(e)); } finally { setUploading(false); }
  }
  function submit() {
    const v = text.trim();
    if (!v || busy || uploading) return;
    setText(""); const sent = atts, sentDocs = docs; setAtts([]); setDocs([]); setAttErr("");
    atlas.send(v, sent, sentDocs);
  }
  const lastAgent = (() => { for (let i = messages.length - 1; i >= 0; i--) if (messages[i].role === "agent" && !messages[i].note) return i; return -1; })();
  const cmds = matchCommands(text);
  const chips = (host?.page === "scene" ? SCENE_CHIPS : CHIPS).filter((c) => !c.needsRef || refs.length > 0);
  const winH = Dimensions.get("window").height / SCALE;
  const height = kb > 0 ? Math.max(260, winH - kb - topInset - 6) : big ? winH * 0.92 : winH * (clear ?? 0.64);
  const act = (id: string, icon: React.ReactNode, fn: () => void) => <Pressable key={id} accessibilityLabel={id} onPress={fn} hitSlop={6}>{icon}</Pressable>;
  // Pictures and videos in the chat: a picture shows its thumbnail (with sign-in); a video shows a play tile. Tapping opens it full size.
  const attachHeaders = useAuthHeaders();
  const thumb = (a: Attach, size = 44) => <Pressable key={a.id} onPress={() => void openAttach(a)}>{a.kind === "video" ? <View style={{ width: size, height: size, borderRadius: 8, backgroundColor: t.input, borderWidth: t.edge, borderColor: t.line, alignItems: "center", justifyContent: "center" }}><Play size={Math.round(size / 3)} color={t.fg} /></View> : <Image source={{ uri: `${API_URL}/api/uploads/${a.id}/thumb`, headers: attachHeaders }} style={{ width: size, height: size, borderRadius: 8 }} contentFit="cover" />}</Pressable>;

  return (
    <>
      <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
        <View style={{ flex: 1 }} onTouchStartCapture={(e) => reportTouch(e.nativeEvent.pageX, e.nativeEvent.pageY)} onTouchMoveCapture={(e) => reportTouch(e.nativeEvent.pageX, e.nativeEvent.pageY)}>
        <SwipeRoot><ScaleView>
          <Pressable style={{ flex: 1, backgroundColor: clear ? "transparent" : "rgba(0,0,0,0.5)" }} onPress={onClose} />
          <View style={{ position: "absolute", left: 0, right: 0, bottom: kb }}>
            <Animated.View style={{ transform: [{ translateY: swipe.y }], height, backgroundColor: t.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 1, borderColor: t.line }}>
              <SwipeArea swipe={swipe}>
                <Grab />
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 2 }}>
                  <AtlasBot size={30} thinking={busy} nod={nod} />
                  <Text style={{ color: t.fg, fontSize: 17, fontWeight: "700", flex: 1 }}>Atlas</Text>
                  <Round label="Open the Atlas manual" onPress={() => setHelp(true)}><Text style={{ color: t.muted, fontSize: 19, fontWeight: "700" }}>?</Text></Round>
                  {own ? null : <Round label="Chat history" on={showPast} onPress={() => setShowPast((v) => !v)}><History size={21} color={t.muted} /></Round>}
                  <Round label="New chat" off={busy} onPress={() => { atlas.newChat(); setShowPast(false); }}><SquarePen size={20} color={t.muted} /></Round>
                  <Round label={big ? "Make smaller" : "Expand"} onPress={() => setBig((b) => !b)}>{big ? <Minimize2 size={21} color={t.muted} /> : <Maximize2 size={21} color={t.muted} />}</Round>
                  <Round label="Close" onPress={onClose}><X size={22} color={t.muted} /></Round>
                </View>
              </SwipeArea>

              {showPast && !own ? (
                <SwipeScroll swipe={swipe} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 8 }}>
                  {past.length === 0 ? <Text style={{ color: t.muted, fontSize: 15 }}>No earlier chats yet. Press New chat to keep this one and start another.</Text> : null}
                  {past.map((c) => (
                    <View key={c.id} style={{ flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: t.line, borderRadius: 12 }}>
                      <Pressable style={{ flex: 1, padding: 12, gap: 2 }} onPress={() => { atlas.openPast(c.id); setShowPast(false); }}>
                        <Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }} numberOfLines={1}>{c.title}</Text>
                        <Text style={{ color: t.muted, fontSize: 13 }}>{new Date(c.at).toLocaleDateString(undefined, { day: "numeric", month: "short" })} · {c.messages.length} messages</Text>
                      </Pressable>
                      <Pressable accessibilityLabel="Delete this chat" onPress={() => atlas.deletePast(c.id)} style={{ padding: 12 }}><Trash2 size={15} color={t.muted} /></Pressable>
                    </View>
                  ))}
                  <Histories />
                </SwipeScroll>
              ) : (
                <>
                  <SwipeArea swipe={swipe} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, marginTop: 12, marginBottom: 2 }}>
                    <Text style={{ color: t.muted, fontSize: 12, marginRight: 2 }}>Using</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, alignItems: "center" }} style={{ flex: 1 }}>
                      {refs.map((r, i) => (
                        <View key={r.id + i} style={{ width: 80, height: 80, borderRadius: 14, overflow: "hidden", borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}>{r.url ? <Image source={{ uri: r.url }} style={{ width: "100%", height: "100%" }} contentFit="cover" /> : null}</View>
                      ))}
                    </ScrollView>
                    {/* The add box always shows, beside the pictures, as on the website (outside the scroll so it never collapses). */}
                    <PlusMenu onSelect={(src) => void addAny(src)} disabled={busy || !room}><View accessibilityLabel="Add a picture" style={{ width: 44, height: 44, flexShrink: 0, borderRadius: 10, borderWidth: 1, borderStyle: "dashed", borderColor: t.line2, alignItems: "center", justifyContent: "center", opacity: busy || !room ? 0.4 : 1 }}>{uploading ? <ActivityIndicator size="small" color={t.muted} /> : <Plus size={16} color={t.muted} />}</View></PlusMenu>
                  </SwipeArea>
                  <SwipeScroll swipe={swipe} ref={list} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 10, gap: 8 }} keyboardShouldPersistTaps="handled" onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}>
                    {messages.length === 0 ? <Text style={{ color: t.muted, fontSize: 15 }}>Say hello, or tell me what you want to make.</Text> : null}
                    {messages.length === 0 && !own ? (
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                        {chips.map((c) => (<Pressable key={c.label} disabled={busy} onPress={() => atlas.send(c.text)} style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 999, paddingHorizontal: 12, height: 34, justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 15 }}>{c.label}</Text></Pressable>))}
                      </View>
                    ) : null}
                    {messages.map((m: Msg, at) => (
                      <View key={m.id} style={m.role === "user" ? { alignSelf: "flex-end", maxWidth: "92%", gap: 6, backgroundColor: t.bubble, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 9 } : { gap: 8, maxWidth: "92%", paddingHorizontal: 12, paddingVertical: 9 }}>
                        {m.attach && m.attach.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>{m.attach.map((a) => thumb(a, 96))}</View> : null}
                        {m.docs && m.docs.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>{m.docs.map((d, i) => <Pressable key={i} accessibilityLabel={`Open ${d.name}`} onPress={() => openDoc(d)}><Text style={{ color: t.muted, fontSize: 13, borderWidth: 1, borderColor: t.line2, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 }}>{d.name}</Text></Pressable>)}</View> : null}
                        {editing?.id === m.id ? (
                          <View style={{ gap: 8 }}>
                            <TextInput value={editing.text} onChangeText={(v) => setEditing({ id: m.id, text: v })} multiline autoFocus style={{ color: t.fg, fontSize: 16, backgroundColor: t.input, borderWidth: 1, borderColor: t.line2, borderRadius: 14, padding: 10, minHeight: 60 }} />
                            <View style={{ flexDirection: "row", gap: 8, justifyContent: "flex-end" }}>
                              <Pressable onPress={() => setEditing(null)} style={{ paddingHorizontal: 14, height: 34, justifyContent: "center", borderRadius: 999, borderWidth: 1, borderColor: t.line2 }}><Text style={{ color: t.fg, fontSize: 14 }}>Cancel</Text></Pressable>
                              <Pressable disabled={!editing.text.trim()} onPress={() => { const v = editing.text; setEditing(null); atlas.resend(m.id, v); }} style={{ paddingHorizontal: 14, height: 34, justifyContent: "center", borderRadius: 999, backgroundColor: t.accent, opacity: editing.text.trim() ? 1 : 0.5 }}><Text style={{ color: t.onAccent, fontSize: 14 }}>Send</Text></Pressable>
                            </View>
                          </View>
                        ) : m.text ? (
                          m.role === "user"
                            ? <Text style={{ color: t.fg, fontSize: 17.3, lineHeight: 24 }} selectable>{m.text}</Text>
                            : <Text style={{ color: m.error ? t.danger : m.note ? t.muted : t.fg, fontSize: m.note && !clear ? 19 : 17.3, lineHeight: m.note && !clear ? 26 : 24 }} selectable>{m.text}</Text>
                        ) : null}
                        {m.frames && m.frames.length ? (
                          <View style={{ gap: 8 }}>
                            {m.frames.map((f) => (
                              <View key={f.id} style={{ gap: 6 }}>
                                <FrameImage id={f.id} />
                                <Text style={{ color: t.muted, fontSize: 12 }}>{f.sec.toFixed(1)} s · saved to Assets</Text>
                                {canUseFrame() ? (
                                  <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                                    {([["start", "Use as start frame", "Start frame ✓"], ["ingredient", "Use as ingredient", "Ingredient ✓"]] as const).map(([k, l, done]) => <Pressable key={k} disabled={!!f.used || busy} onPress={() => void atlas.useFrame(m.id, f.id, k)} style={{ paddingHorizontal: 12, height: 32, justifyContent: "center", borderRadius: 999, borderWidth: 1, borderColor: t.line2, opacity: f.used ? 0.5 : 1 }}><Text style={{ color: t.fg, fontSize: 14 }}>{f.used === k ? done : l}</Text></Pressable>)}
                                  </View>
                                ) : null}
                              </View>
                            ))}
                          </View>
                        ) : null}
                        {m.mission ? <MissionCard spec={m.mission.spec} id={m.mission.id} error={m.mission.error} busy={busy} onStart={() => void atlas.startMission(m.id)} /> : null}
                        {m.plan ? <PlanCard plan={m.plan} busy={busy} onApprove={() => void atlas.approvePlan(m.id)} onStop={() => atlas.cancelPlan(m.id)} /> : null}
                        {m.proposal ? <ProposalCard p={m.proposal} busy={busy} onApply={(g) => { setNod((n) => n + 1); void atlas.applyProposal(m.id, g); }} /> : null}
                        {m.actions && m.actions.length ? (
                          <View style={{ gap: 8 }}>
                            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                              {m.actions.map((a) => (
                                <Pressable key={a.id} disabled={a.used || busy} onPress={() => { setNod((n) => n + 1); void atlas.run(m.id, a.id); }} style={{ paddingHorizontal: 14, height: 36, justifyContent: "center", borderRadius: 18, backgroundColor: a.kind === "reply" ? "transparent" : t.accent, borderWidth: a.kind === "reply" ? 1 : 0, borderColor: t.line2, opacity: a.used ? 0.5 : 1 }}>
                                  <Text style={{ color: a.kind === "reply" ? t.fg : t.onAccent, fontSize: 15, fontWeight: "600" }}>{a.used ? `${a.label} ✓` : a.label}</Text>
                                </Pressable>
                              ))}
                            </View>
                            {m.actions.some((a) => a.prompt) ? <View style={{ borderLeftWidth: 3, borderLeftColor: t.line2, paddingLeft: 10 }}><Text style={{ color: t.fg2, fontSize: 15 }} selectable>{m.actions.find((a) => a.prompt)?.prompt}</Text></View> : null}
                          </View>
                        ) : null}
                        {m.follow && !busy ? <Pressable onPress={() => atlas.send(m.follow!.text)} style={{ alignSelf: "flex-start", paddingHorizontal: 12, height: 32, justifyContent: "center", borderRadius: 999, borderWidth: 1, borderColor: t.line2 }}><Text style={{ color: t.fg, fontSize: 14 }}>{m.follow.label}</Text></Pressable> : null}
                        {!own && !busy && !editing && !m.note ? (
                          <View style={{ flexDirection: "row", gap: 14, justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
                            {act("Copy", <Copy size={14} color={t.muted} />, () => void Clipboard.setStringAsync(m.text))}
                            {m.role !== "user" ? <ReportLink kind="reply" targetId={`atlas:${m.id}`} note={m.text} size={14} box={24} /> : null}
                            {m.role === "user" ? act("Edit and resend", <Pencil size={14} color={t.muted} />, () => setEditing({ id: m.id, text: m.text })) : (m.error || at === lastAgent) ? act("Try again", <RotateCcw size={14} color={t.muted} />, () => atlas.retry(m.id)) : null}
                          </View>
                        ) : null}
                      </View>
                    ))}
                    {busy ? <Thinking page={host?.page} /> : null}
                  </SwipeScroll>
                </>
              )}

              {atts.length || docs.length || uploading || attErr ? (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, paddingHorizontal: 16, paddingBottom: 6, alignItems: "center" }}>
                  {atts.map((a) => <View key={a.id} style={{ width: 80, height: 80 }}><View style={{ width: 80, height: 80, borderRadius: 14, overflow: "hidden", borderWidth: 1, borderColor: t.line2 }}>{thumb(a, 80)}</View><Pressable accessibilityLabel={`Remove ${a.name}`} onPress={() => setAtts((l) => l.filter((x) => x.id !== a.id))} style={{ position: "absolute", top: -4, right: -4, width: 18, height: 18, borderRadius: 9, backgroundColor: t.card, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><X size={11} color={t.fg} /></Pressable></View>)}
                  {docs.map((d, i) => <View key={`${d.name}-${i}`} style={{ flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: t.line2, borderRadius: 14, paddingHorizontal: 10, height: 28 }}><Pressable accessibilityLabel={`Open ${d.name}`} onPress={() => openDoc(d)}><Text style={{ color: t.fg, fontSize: 13 }} numberOfLines={1}>{d.name}</Text></Pressable><Pressable onPress={() => setDocs((l) => l.filter((_, j) => j !== i))}><X size={12} color={t.muted} /></Pressable></View>)}
                  {uploading ? <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><ActivityIndicator size="small" color={t.muted} />{upPct != null && upPct < 1 ? <Text style={{ color: t.muted, fontSize: 13 }}>Uploading… {Math.round(upPct * 100)}%</Text> : null}</View> : null}
                  {attErr ? <Text style={{ color: t.danger, fontSize: 13 }}>{attErr}</Text> : null}
                </View>
              ) : null}
              {cmds.length ? (
                <ScrollView style={{ maxHeight: 180, marginHorizontal: 12, marginBottom: 6, borderWidth: 1, borderColor: t.line2, borderRadius: 12, backgroundColor: t.input }} keyboardShouldPersistTaps="handled">
                  {cmds.map((c) => <Pressable key={c.id} onPress={() => setText(`/${c.id} `)} style={{ paddingHorizontal: 12, paddingVertical: 9, flexDirection: "row", gap: 8 }}><Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>/{c.id}</Text><Text style={{ color: t.muted, fontSize: 14, flex: 1 }} numberOfLines={1}>{c.hint}</Text></Pressable>)}
                </ScrollView>
              ) : null}
              <SwipeArea swipe={swipe} style={{ padding: 12, paddingBottom: kb > 0 ? 12 : 24, borderTopWidth: 1, borderTopColor: t.line }}>
                <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 22, backgroundColor: t.box, padding: 8, flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
                  <PlusMenu onSelect={(src) => void addAny(src)} disabled={busy || !room}><View accessibilityLabel="Add a file" style={{ width: 32, height: 32, borderRadius: 999, alignItems: "center", justifyContent: "center", opacity: busy ? 0.5 : 1 }}>{uploading ? <ActivityIndicator size="small" color={t.muted} /> : <Plus size={17} color={t.muted} />}</View></PlusMenu>
                  <TextInput value={text} onChangeText={setText} multiline numberOfLines={1} placeholder="Message Atlas…" placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 16, lineHeight: 22, maxHeight: 100, minHeight: 32, paddingTop: 5, paddingBottom: 5, textAlignVertical: "center" }} />
                  {busy
                    ? <Pressable accessibilityLabel="Stop" onPress={() => atlas.stop()} style={{ width: 32, height: 32, borderRadius: 999, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}><Square size={13} color={t.onAccent} /></Pressable>
                    : <Pressable accessibilityLabel="Send" onPress={submit} disabled={!text.trim() || uploading} style={{ width: 32, height: 32, borderRadius: 999, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", opacity: !text.trim() || uploading ? 0.5 : 1 }}><ArrowUp size={18} color={t.onAccent} /></Pressable>}
                </View>
              </SwipeArea>
            </Animated.View>
          </View>
        </ScaleView></SwipeRoot>
        </View>
        <ManualSheet id={help ? "atlas" : null} onClose={() => setHelp(false)} />
        {open ? <RightsGateHost /> : null}{open ? <AlertHost /> : null}{/* inside this window, so the agreement can show over the panel */}
      </Modal>
      <AttachmentViewer item={viewingItem} onClose={() => setViewingItem(null)} />
    </>
  );
}
