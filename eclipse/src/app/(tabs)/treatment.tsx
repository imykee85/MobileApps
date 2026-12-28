import { kindOf, uploadPicture } from "@/lib/asset-upload";
import { ReportLink } from "@/components/ReportLink";
import { askRights } from "@/components/RightsGate";
import { GlassTabs } from "@/components/GlassTabs";
import { save } from "@/lib/save";
import { pickDocsFromSource, type Source } from "@/lib/device-pick";
import { useFreshKeptLinks } from "@/lib/pick-refresh";
import { AttachmentViewer, type Viewed } from "@/components/AttachmentViewer";
import { useFloatingAtlas } from "@/lib/atlas/float";
import * as Clipboard from "expo-clipboard";
import { File as FsFile, Paths } from "expo-file-system";
import { ArrowRight, Copy, Mic, FileText, Lightbulb, Link2, MapPin, MessagesSquare, MoreHorizontal, Package, Palette, Plus, Trash2, User, X } from "lucide-react-native";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { AtlasPanel } from "@/components/AtlasPanel";
import { PromptDock, AtlasPair, RoundBtn } from "@/components/PromptDock";
import { AttachTile } from "@/components/AttachTile";
import { Page } from "@/components/Shell";
import { Sheet, Row } from "@/components/kit";
import { VideoRefsSheet } from "@/components/VideoRefsSheet";
import { errText, useApi, pictureSource, useAuthHeaders } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { Image } from "expo-image";
import { useAtlasHost } from "@/lib/atlas/store";
import { useDictation } from "@/lib/use-dictation";
import { readKey, writeKey } from "@/lib/chat-sync";
import { useSession } from "@/lib/session";
import { cleanTreatment, EMPTY_TREATMENT, treatmentText, type Treatment } from "@/lib/treatment";
import { useDraftList, useDraftText } from "@/lib/draft";
import { handOver } from "@/lib/handoff";
import { useTheme } from "@/theme";

type Mode = "brief" | "concept" | "guide";
type Msg = { id: number; role: "user" | "assistant"; text: string; full?: string; error?: boolean; docs?: { name: string; text?: string }[]; pics?: { type: "upload" | "render"; id: string; label: string; url?: string }[] };
type Pic = { type: "upload" | "render"; id: string; role: string; label: string; url?: string };

// The wording is the web's TreatmentView.
const MODES: { id: Mode; label: string; start: string; greeting: string; media: boolean; icon: typeof FileText }[] = [
  { id: "brief", label: "Brief", icon: FileText, start: "Paste or upload your brief and the goals, audience and requirements are pulled out for you.", greeting: "Paste or upload your brief. I'll pick out the goals, audience and requirements, then suggest concepts to build on.", media: false },
  { id: "concept", label: "Concept", icon: Lightbulb, start: "Describe your idea and shape it into a concept in chat.", greeting: "What's the idea? Tell me what you picture, even roughly, and we'll shape it into a concept together.", media: true },
  { id: "guide", label: "Guide", icon: MessagesSquare, start: "Answer a few questions and your brief builds up step by step.", greeting: "What product are we making this video for?", media: true },
];
const MEDIA = [{ label: "Character", icon: User }, { label: "Product", icon: Package }, { label: "Location", icon: MapPin }, { label: "Style", icon: Palette }] as const;
const MAX_ATTACH = 50; // the web's limit
let seq = 1;
const hasPlan = (p: Treatment) => !!(p.title || p.logline || p.structure.length);

export default function TreatmentScreen() {
  const t = useTheme();
  const api = useApi();
  const authHeaders = useAuthHeaders();
  const router = useRouter();
  const { current } = useSession();
  const [mode, setMode] = useState<Mode>("brief");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [plan, setPlan] = useState<Treatment>(EMPTY_TREATMENT);
  const [text, setText] = useDraftText("treatment");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [more, setMore] = useState(false);
  const [files, setFiles] = useDraftList<{ name: string; text?: string; pdf?: string }>("treatment-files");
  const [pics, setPics] = useDraftList<Pic>("treatment-pics");
  useFreshKeptLinks(api, pics, setPics);
  const [viewing, setViewing] = useState<Viewed | null>(null);
  function openDoc(d: { name: string; text?: string; pdf?: string }) {
    if (d.pdf) { setViewing({ kind: "pdf", uri: `data:application/pdf;base64,${d.pdf}`, name: d.name }); return; }
    setViewing({ kind: "text", uri: "", name: d.name, text: d.text ?? "This document was attached by name only. Its text was not kept." });
  }
  // A picture added to the chat opens at full size; pictures from Assets come through the signed-in file route.
  async function openPic(p: Pic) { const src = await api.authSource(`/api/${p.type === "upload" ? "uploads" : "generations"}/${p.id}/file`); setViewing({ kind: "picture", uri: src.uri, headers: src.headers as Record<string, string>, name: p.label }); }
  const [pickRole, setPickRole] = useState<string | null>(null); // Character, Product, Location or Style: opens the website's picker for that role
  const [links, setLinks] = useDraftList<string>("treatment-links");
  const [linkOpenKeep, setLinkOpenKeep] = useDraftText("treatment-link-open");
  const linkOpen = linkOpenKeep === "1";
  const setLinkOpen = (v: boolean | ((c: boolean) => boolean)) => setLinkOpenKeep((c) => ((typeof v === "function" ? v(c === "1") : v) ? "1" : ""));
  const [linkDraft, setLinkDraft] = useState("");
  const [agentOn, setAgentOn] = useState(false);
  const [atlasOpen, setAtlasOpen] = useState(false);
  useFloatingAtlas(agentOn && !atlasOpen, () => setAtlasOpen(true));
  const mic = useDictation(text, setText, setError);
  // The conversation and plan are kept per project in the account, like the web (eclipse-treatment-<project>).
  const projectId = current?.id;
  const ready = useRef<string | null>(null);
  const openProject = useRef(projectId);
  openProject.current = projectId;
  useEffect(() => {
    if (!projectId) return;
    ready.current = null;
    setMsgs([]); setPlan(EMPTY_TREATMENT); // another project's chat must never be shown, or saved, here
    let live = true;
    void readKey<{ mode?: Mode; msgs?: { id?: unknown; role: "user" | "assistant"; text: string; full?: string; error?: boolean }[]; plan?: unknown } | null>(api, `eclipse-treatment-${projectId}`, {}).then((d) => {
      if (!live) return;
      if (d && Array.isArray(d.msgs)) {
        const saved: typeof msgs = d.msgs.filter((m) => m && typeof m.text === "string").slice(-60).map((m) => ({ id: seq++, role: m.role, text: m.text, full: m.full, error: m.error }));
        setMsgs((early) => [...saved, ...early]); // what was sent while the saved chat was on its way comes after it
        if (d.mode && MODES.some((x) => x.id === d.mode)) setMode(d.mode);
        if (d.plan) setPlan(cleanTreatment(d.plan));
      }
      if (d) ready.current = projectId;
    });
    return () => { live = false; };
  }, [api, projectId]);
  useEffect(() => { if (projectId && ready.current === projectId) writeKey(api, `eclipse-treatment-${projectId}`, { mode, msgs: msgs.slice(-60).map((m) => ({ id: String(m.id), role: m.role, text: m.text, ...(m.full ? { full: m.full } : {}), ...(m.error ? { error: true } : {}) })), plan }); }, [api, mode, msgs, plan, projectId]);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const active = MODES.find((m) => m.id === mode)!;

  async function send(override?: string) {
    const typed = (override ?? text).trim();
    const docText = files.filter((f) => f.text).map((f) => `--- ${f.name} ---\n${f.text?.slice(0, 8000)}`).join("\n\n");
    const pdfs = files.filter((f) => f.pdf).map((f) => ({ name: f.name, pdf: f.pdf! }));
    const full = [typed, docText].filter(Boolean).join("\n\n");
    if (busy || (!full && !pdfs.length && !pics.length && !links.length)) return;
    const attached = [...files.map((f) => f.name), ...pics.map((p) => `${p.role}: ${p.label}`), ...links];
    const mine: Msg = { id: seq++, role: "user", text: (typed || `(${attached.join(", ")})`) + (typed && attached.length ? `\n(attached: ${attached.join(", ")})` : ""), full: full || typed, docs: files.map((f) => ({ name: f.name, text: f.text })), pics: pics.map((p) => ({ type: p.type, id: p.id, label: p.label, url: p.url })) };
    const history = [...msgs, mine];
    const sentPics = pics, sentLinks = links, sentFrom = projectId;
    const here = () => openProject.current === sentFrom; // an answer that comes after another project was opened does not belong in that one's chat
    setMsgs(history); setText(""); setFiles([]); setPics([]); setLinks([]); setLinkOpen(false); setBusy(true); setError("");
    try {
      const r = await api.post<{ text?: string; treatment?: unknown; linkText?: string }>("/api/treatment/chat", { mode, treatment: plan, messages: history.filter((m) => !m.error).map((m) => ({ role: m.role, text: m.full ?? m.text })), pictures: sentPics.map((p) => ({ type: p.type, id: p.id, role: p.role })), links: sentLinks, documents: pdfs });
      if (!here()) return;
      if (r.linkText) setMsgs((l) => l.map((m) => (m.id === mine.id ? { ...m, full: `${m.full ?? m.text}\n\n${r.linkText}`.slice(0, 20000) } : m)));
      if (r.treatment) setPlan(cleanTreatment(r.treatment));
      setMsgs((l) => [...l, { id: seq++, role: "assistant", text: String(r.text ?? "") }]);
    } catch (e) { if (here()) setMsgs((l) => [...l, { id: seq++, role: "assistant", text: errText(e), error: true }]); } finally { setBusy(false); }
  }
  const [plusBusy, setPlusBusy] = useState(false);
  async function attach(src: Source) {
    setError(""); setPlusBusy(true);
    const r = await pickDocsFromSource(src, { type: "*/*", copyToCacheDirectory: true, multiple: true }).catch(() => null);
    if (!r || r.canceled) { setPlusBusy(false); return; }
    const next = [...files];
    for (const a of r.assets) {
      if (kindOf(a.name, a.mimeType ?? "") === "picture") { // joins the message as a reference, like the website
        if (!(await askRights())) continue;
        try { const u = await uploadPicture(api, a.uri, a.name, "asset", current?.id ?? null); setPics((l) => [...l, { type: "upload" as const, id: u.id, role: "Reference", label: u.name, url: u.imageUrl }].slice(0, MAX_ATTACH)); } catch (e) { setError(errText(e)); }
        continue;
      }
      try {
        if (/\.pdf$/i.test(a.name)) { if ((a.size ?? 0) > 3 * 1048576) { setError(`${a.name} is larger than 3 MB.`); continue; } next.push({ name: a.name, pdf: new FsFile(a.uri).base64Sync() }); }
        else if (/\.(txt|md|csv|json)$/i.test(a.name)) next.push({ name: a.name, text: new FsFile(a.uri).textSync().slice(0, 60000) });
        else if (/\.docx$/i.test(a.name)) { const mammoth = await import("mammoth"); const d = await mammoth.extractRawText({ arrayBuffer: await (await fetch(a.uri)).arrayBuffer() }); next.push({ name: a.name, text: d.value.slice(0, 60000) }); }
        else setError(`Could not read ${a.name}. Pictures, text, Word and PDF files can be added here.`);
      } catch { setError(`Could not read ${a.name}.`); }
    }
    setFiles(next.slice(0, 6)); setPlusBusy(false);
  }
  const newPlan = () => { setMsgs([]); setPlan(EMPTY_TREATMENT); setError(""); };
  // The plan goes on together with the pictures it was made from.
  const toPrompts = () => {
    const seen = new Set<string>(), pictures = msgs.flatMap((m) => m.pics ?? []).filter((p) => !seen.has(p.id) && !!seen.add(p.id));
    if (hasPlan(plan) || pictures.length) handOver("prompts", { prompt: hasPlan(plan) ? `Write the video prompt for this treatment:\n${treatmentText(plan)}` : undefined, pictures });
    router.push("/prompts");
  };
  const addLink = () => {
    const v = linkDraft.trim();
    if (!v) return;
    let u: URL | null = null;
    try { u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`); } catch { /* not a web address */ }
    if (!u || !/^https?:$/.test(u.protocol) || !u.hostname.includes(".")) { setError("That doesn't look like a web address."); return; }
    if (links.length >= 2) { setError("Two links per message at most."); return; }
    setLinks((l) => (l.includes(u!.toString()) ? l : [...l, u!.toString()])); setLinkDraft(""); setLinkOpen(false); setError("");
  };

  useAtlasHost({
    page: "treatment",
    context: () => ({ prompt: text, settings: treatmentText(plan).split("\n").slice(0, 14), screen: [`The ${active.label} tab is open.`, busy ? "The planner is answering." : "The planner is waiting."], pictures: [] }),
    setPrompt: (v) => setText(v),
    generate: async () => { if (!text.trim()) return "Write something first."; await send(); return ""; },
    dom: () => [
      ...MODES.map((m) => ({ name: m.label, kind: "press" as const, state: m.id === mode, run: () => setMode(m.id) })),
      { name: "Message", kind: "field", value: text, run: (v) => setText(v ?? "") },
      { name: "Send", kind: "press", run: () => { if (text.trim()) void send(); } },
      { name: "Continue to prompts", kind: "press", run: () => toPrompts() },
    ],
  });

  const pill = { height: 40, borderRadius: 20, alignItems: "center" as const, justifyContent: "center" as const, flexDirection: "row" as const, gap: 6 };
  const footer = (
    <PromptDock plane
      text={text} onText={setText} placeholder={mode === "brief" ? "Paste your brief or attach a file..." : "Type your answer..."} onSend={() => send()} busy={busy} error={error}
      inside={pics.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {pics.map((p, i) => (
          <AttachTile key={p.id} uri={p.url ?? undefined} label={p.label} headers={authHeaders} onOpen={() => void openPic(p)} onRemove={() => setPics(pics.filter((_, j) => j !== i))} />
        ))}
      </View> : null}
      above={(files.length || links.length || linkOpen) ? (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {links.map((l, i) => <Pressable key={l} onPress={() => setLinks(links.filter((_, j) => j !== i))} style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 30, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.input, maxWidth: 220 }}><Link2 size={13} color={t.muted} /><Text numberOfLines={1} style={{ color: t.fg2, fontSize: 13, flexShrink: 1 }}>{l.replace(/^https?:\/\//, "")}</Text><X size={13} color={t.muted} /></Pressable>)}
            {files.map((f, i) => (
              <View key={f.name + i} style={{ flexDirection: "row", alignItems: "center", height: 30, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.input, maxWidth: 220 }}>
                <Pressable accessibilityLabel={`Open ${f.name}`} onPress={() => openDoc(f)} style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 30, paddingLeft: 10, paddingRight: 4, flexShrink: 1 }}><FileText size={13} color={t.muted} /><Text numberOfLines={1} style={{ color: t.fg2, fontSize: 13, flexShrink: 1 }}>{f.name}</Text></Pressable>
                <Pressable accessibilityLabel={`Remove ${f.name}`} onPress={() => setFiles(files.filter((_, j) => j !== i))} hitSlop={6} style={{ paddingHorizontal: 8, height: 30, justifyContent: "center" }}><X size={13} color={t.muted} /></Pressable>
              </View>
            ))}
          </View>
          {linkOpen ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: t.line2, borderRadius: 18, backgroundColor: t.input }}>
              <Link2 size={15} color={t.muted} />
              <TextInput autoFocus value={linkDraft} onChangeText={setLinkDraft} onSubmitEditing={addLink} autoCapitalize="none" keyboardType="url" placeholder="Paste a link to a brief, a reference or a page" placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 14, height: 40 }} />
              <Pressable onPress={addLink} disabled={!linkDraft.trim()} style={{ height: 28, paddingHorizontal: 12, borderRadius: 999, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", opacity: linkDraft.trim() ? 1 : 0.5 }}><Text style={{ color: t.onAccent, fontSize: 13, fontWeight: "500" }}>Add</Text></Pressable>
            </View>
          ) : null}
        </View>
      ) : null}
      tools={<>
        <RoundBtn label="Attach a file" onMenu={(src) => void attach(src)}>{plusBusy ? <ActivityIndicator size="small" color={t.fg} /> : <Plus size={18} color={t.fg} />}</RoundBtn>
        <RoundBtn label="Add a link" onPress={() => setLinkOpen((v) => !v)} on={linkOpen}><Link2 size={16} color={t.fg} /></RoundBtn>
        <RoundBtn label={mic.listening ? "Stop voice input" : "Voice input"} onPress={() => mic.toggle()} on={mic.listening}><Mic size={16} color={t.fg} /></RoundBtn>
        <AtlasPair on={agentOn} onChip={() => { setAgentOn(true); setAtlasOpen(true); }} onSwitch={() => { const on = !agentOn; setAgentOn(on); if (on) setAtlasOpen(true); }} />
      </>}
    />
  );
  return (
    <Page title="Treatment" scroll={false} pad={false} footer={footer}>
      <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 16 }} onContentSizeChange={() => msgs.length && scroller.current?.scrollToEnd({ animated: true })} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
          <View style={[pill, { width: 42, borderWidth: 1, borderColor: t.line2 }]} accessibilityLabel={plan.title || "No concept yet"}><Lightbulb size={14} color={t.muted} /></View>
          <Pressable onPress={toPrompts} style={[pill, { paddingHorizontal: 18, backgroundColor: t.accent }]}><Text style={{ color: t.onAccent, fontSize: 14, fontWeight: "500" }}>Prompts</Text><ArrowRight size={15} color={t.onAccent} /></Pressable>
          <Pressable accessibilityLabel="More options" onPress={() => setMore(true)} style={[pill, { width: 40, borderWidth: 1, borderColor: t.line2 }]}><MoreHorizontal size={17} color={t.fg} /></Pressable>
        </View>
        <GlassTabs equal height={42} size={15} value={mode} onChange={setMode} items={MODES.map((m) => { const I = m.icon; return { id: m.id, label: m.label, icon: (c: string) => <I size={17} color={c} /> }; })} style={{ marginTop: 16 }} />
        <Text style={{ color: t.muted, fontSize: 13, marginTop: 12, marginHorizontal: 4 }}>{active.start}</Text>
        <Ai t={t}><Text style={{ color: t.fg, fontSize: 17, lineHeight: 24 }}>{active.greeting}</Text>
          {active.media ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 }}>{MEDIA.map((x) => { const I = x.icon; return <Pressable key={x.label} onPress={() => setPickRole(x.label)} style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 32, paddingHorizontal: 14, borderWidth: 1, borderColor: t.line2, borderRadius: 999, backgroundColor: t.input }}><I size={14} color={t.fg2} /><Text style={{ color: t.fg2, fontSize: 13, fontWeight: "500" }}>{x.label}</Text></Pressable>; })}</View> : null}
        </Ai>
        {msgs.map((m) => m.role === "user" ? (
          <View key={m.id} style={{ alignSelf: "flex-end", maxWidth: "86%", marginTop: 18, backgroundColor: t.card, borderRadius: 22, paddingVertical: 14, paddingHorizontal: 16 }}><Text style={{ color: t.fg, fontSize: 17, lineHeight: 24 }} selectable>{m.text}</Text>{m.pics?.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 }}>{m.pics.map((p, k) => <Pressable key={p.id + k} accessibilityLabel={`Open ${p.label}`} onPress={() => void openPic({ ...p, role: "" })}><Image source={pictureSource(p.url ?? `${API_URL}/api/${p.type === "upload" ? "uploads" : "generations"}/${p.id}/thumb`, authHeaders)} style={{ width: 52, height: 52, borderRadius: 10 }} /></Pressable>)}</View> : null}{m.docs?.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 }}>{m.docs.map((d, k) => <Pressable key={d.name + k} accessibilityLabel={`Open ${d.name}`} onPress={() => openDoc(d)} style={{ height: 30, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: t.line2, justifyContent: "center" }}><Text style={{ color: t.fg2, fontSize: 13 }} numberOfLines={1}>{d.name}</Text></Pressable>)}</View> : null}</View>
        ) : (
          <Ai key={m.id} t={t}><Text style={{ color: m.error ? t.danger : t.fg, fontSize: 17, lineHeight: 24 }} selectable>{m.text}</Text>{m.error ? null : <ReportLink kind="reply" targetId={`treatment:${m.id}`} note={m.text} box={28} />}</Ai>
        ))}
        {busy ? <Ai t={t}><View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><ActivityIndicator size="small" color={t.muted} /><Text style={{ color: t.muted, fontSize: 15 }}>Thinking…</Text></View></Ai> : null}
        {hasPlan(plan) ? (
          <View style={{ marginTop: 22, padding: 18, gap: 8, borderWidth: 1, borderColor: t.line2, borderRadius: 22, backgroundColor: t.card }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={{ color: t.fg, fontSize: 17, fontWeight: "700", flex: 1 }}>{plan.title || "Your treatment"}</Text>
              <Pressable accessibilityLabel="Copy the treatment" onPress={() => Clipboard.setStringAsync(treatmentText(plan))} hitSlop={8} style={{ padding: 6 }}><Copy size={15} color={t.muted} /></Pressable>
              <Pressable accessibilityLabel="Start a new treatment" onPress={newPlan} hitSlop={8} style={{ padding: 6 }}><Trash2 size={15} color={t.muted} /></Pressable>
            </View>
            {([["Idea", plan.logline], ["Audience", plan.audience], ["Goal", plan.goal], ["Tone", plan.tone], ["Look", plan.look], ["Notes", plan.notes]] as const).filter(([, v]) => v).map(([k, v]) => <Text key={k} style={{ color: t.fg2, fontSize: 14, lineHeight: 21 }}><Text style={{ color: t.muted2, fontWeight: "600" }}>{k}  </Text>{v}</Text>)}
            {plan.structure.map((b, i) => <Text key={i} style={{ color: t.fg2, fontSize: 14, lineHeight: 21 }}>{i + 1}. {b}</Text>)}
          </View>
        ) : null}
      </ScrollView>
      <VideoRefsSheet open={!!pickRole} onClose={() => setPickRole(null)} title="Choose ingredients" note={pickRole ? `Pictures of the ${pickRole.toLowerCase()} for the planner to look at.` : undefined} pictureTabsOnly projectId={current?.id}
        pics={pics.filter((p) => p.role === pickRole).map((p) => ({ type: p.type as "upload" | "render", id: p.id, label: p.label, url: p.url ?? "" }))}
        onPics={(next) => setPics((cur) => [...cur.filter((p) => p.role !== pickRole), ...next.map((n) => ({ type: n.type, id: n.id, role: pickRole ?? "", label: n.label, url: n.url }))].slice(0, MAX_ATTACH))}
        picMax={Math.max(1, MAX_ATTACH - pics.filter((p) => p.role !== pickRole).length)} clips={[]} onClips={() => {}} clipMax={0} sounds={[]} onSounds={() => {}} soundMax={0} />
      <Sheet open={more} onClose={() => setMore(false)} title="More options">
        <Row label="Copy the treatment" onPress={() => { if (hasPlan(plan)) Clipboard.setStringAsync(treatmentText(plan)); setMore(false); }} left={<Copy size={18} color={t.fg} />} />
        <Row label="Download as a text file" onPress={() => { if (hasPlan(plan)) { const f = new FsFile(Paths.cache, "treatment.txt"); f.create({ overwrite: true }); f.write(treatmentText(plan)); void save(api, { uri: f.uri, name: `${(plan.title || "treatment").replace(/[^\w -]+/g, "").trim() || "treatment"}.txt` }); } setMore(false); }} left={<FileText size={18} color={t.fg} />} />
        <Row label="Start a new treatment" onPress={() => { newPlan(); setMore(false); }} left={<Trash2 size={18} color={t.fg} />} />
      </Sheet>
      <AtlasPanel open={atlasOpen} onClose={() => setAtlasOpen(false)} />
    <AttachmentViewer item={viewing} onClose={() => setViewing(null)} />
    </Page>
  );
}

function Ai({ t, children }: { t: ReturnType<typeof useTheme>; children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10, marginTop: 18 }}>
      <View style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: t.line2, backgroundColor: t.input, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.muted, fontSize: 11, fontWeight: "600" }}>AI</Text></View>
      <View style={{ flex: 1, minWidth: 0, paddingTop: 6 }}>{children}</View>
    </View>
  );
}
