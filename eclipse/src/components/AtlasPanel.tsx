import * as Clipboard from "expo-clipboard";
import * as Linking from "expo-linking";
import { ArrowUp, Copy, History, Maximize2, Minimize2, Pencil, Plus, RotateCcw, Square, SquarePen, Trash2, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Dimensions, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Image } from "expo-image";
import { AtlasBot } from "@/components/AtlasBot";
import { ScaleView } from "@/components/ScaleView";
import { errText, useApi } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { matchCommands } from "@/lib/atlas/commands";
import { diffWords, thinkingLines, type Proposal } from "@/lib/atlas/proposal";
import { atlas, useAtlas, type Attach, type HostPicture, type Msg } from "@/lib/atlas/store";
import { usePickPicture } from "@/lib/pick-upload";
import { useTheme } from "@/theme";

const MAX_ATTACH = 8;
const CHIPS: { label: string; text: string; needsRef?: boolean }[] = [
  { label: "Improve my prompt", text: "Improve my prompt." },
  { label: "Help me start", text: "Help me start. Ask me a few short questions, one at a time, then write the prompt." },
  { label: "Match my reference", text: "Match the look of the reference picture in my prompt box.", needsRef: true },
  { label: "Make it moodier", text: "Make my prompt moodier." },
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
          <Text style={{ color: t.fg, fontSize: 15 }} selectable>{pieces.map((x, i) => <Text key={i} style={x.added && p.before.trim() ? { backgroundColor: "rgba(192,7,7,0.35)" } : undefined}>{x.text}</Text>)}</Text>
        </View>
      ) : null}
      {p.settings.map((l) => (
        <View key={l.label} style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={{ color: t.muted, fontSize: 15 }}>{l.label}</Text>
          <Text style={{ color: t.fg, fontSize: 15 }}>{l.from ? `${l.from} → ` : ""}{l.to}</Text>
        </View>
      ))}
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable disabled={done || busy} onPress={() => onApply(false)} style={{ flex: 1, height: 38, borderRadius: 19, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center", opacity: done ? 0.5 : 1 }}><Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>{p.applied === "apply" ? "Applied ✓" : "Apply"}</Text></Pressable>
        <Pressable disabled={done || busy} onPress={() => onApply(true)} style={{ flex: 1.4, height: 38, borderRadius: 19, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", opacity: done ? 0.5 : 1 }}><Text style={{ color: t.onAccent, fontSize: 15, fontWeight: "600" }}>{p.applied === "generate" ? "Applied ✓" : "Apply and generate"}</Text></Pressable>
      </View>
    </View>
  );
}

const Round = ({ label, onPress, children, on, off }: { label: string; onPress: () => void; children: React.ReactNode; on?: boolean; off?: boolean }) => {
  const t = useTheme();
  return <Pressable accessibilityLabel={label} disabled={off} onPress={onPress} hitSlop={6} style={{ width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", borderWidth: on ? 1 : 0, borderColor: t.accent, opacity: off ? 0.4 : 1 }}>{children}</Pressable>;
};

export function AtlasPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const api = useApi();
  const pick = usePickPicture();
  const { messages, past, busy, host } = useAtlas(api);
  const [big, setBig] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const [text, setText] = useState("");
  const [atts, setAtts] = useState<Attach[]>([]);
  const [uploading, setUploading] = useState(false);
  const [attErr, setAttErr] = useState("");
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [viewing, setViewing] = useState<Attach | null>(null);
  const [refs, setRefs] = useState<HostPicture[]>([]);
  const [nod, setNod] = useState(0);
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (!open) return;
    const read = () => { const p = host?.context().pictures ?? []; setRefs((cur) => (JSON.stringify(cur) === JSON.stringify(p) ? cur : p.slice(0, MAX_ATTACH))); };
    read();
    const id = setInterval(read, 800);
    return () => clearInterval(id);
  }, [open, host]);
  useEffect(() => { if (!open) { setBig(false); setShowPast(false); } }, [open]);

  async function addPicture() {
    if (busy || atts.length >= MAX_ATTACH) return;
    setAttErr(""); setUploading(true);
    try { const u = await pick(null); if (u) setAtts((a) => [...a, { kind: "picture" as const, id: u.id, name: u.name, url: u.imageUrl }].slice(-MAX_ATTACH)); } catch (e) { setAttErr(errText(e)); } finally { setUploading(false); }
  }
  function submit() {
    const v = text.trim();
    if (!v || busy || uploading) return;
    setText(""); const sent = atts; setAtts([]); setAttErr("");
    atlas.send(v, sent);
  }
  const lastAgent = (() => { for (let i = messages.length - 1; i >= 0; i--) if (messages[i].role === "agent" && !messages[i].note) return i; return -1; })();
  const cmds = matchCommands(text);
  const chips = CHIPS.filter((c) => !c.needsRef || refs.length > 0);
  const height = big ? Dimensions.get("window").height * 0.92 : 600;
  const act = (id: string, icon: React.ReactNode, fn: () => void) => <Pressable key={id} accessibilityLabel={id} onPress={fn} hitSlop={6}>{icon}</Pressable>;
  const thumb = (a: Attach, size = 44) => <Pressable key={a.id} onPress={() => setViewing(a)}>{a.url ? <Image source={{ uri: a.url }} style={{ width: size, height: size, borderRadius: 8 }} contentFit="cover" /> : <View style={{ width: size, height: size, borderRadius: 8, backgroundColor: t.line }} />}</Pressable>;

  return (
    <>
      <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
        <ScaleView>
          <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }} onPress={onClose} />
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
            <View style={{ height, backgroundColor: t.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 1, borderColor: t.line, paddingTop: 10 }}>
              <View style={{ alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: t.line2 }} />
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 10 }}>
                <AtlasBot size={30} thinking={busy} nod={nod} />
                <Text style={{ color: t.fg, fontSize: 17, fontWeight: "700", flex: 1 }}>Atlas</Text>
                <Round label="Open the Atlas manual" onPress={() => Linking.openURL(`${API_URL}/manual/atlas`)}><Text style={{ color: t.muted, fontSize: 15, fontWeight: "700" }}>?</Text></Round>
                <Round label="Chat history" on={showPast} onPress={() => setShowPast((v) => !v)}><History size={16} color={t.muted} /></Round>
                <Round label="New chat" off={busy} onPress={() => { atlas.newChat(); setShowPast(false); }}><SquarePen size={15} color={t.muted} /></Round>
                <Round label={big ? "Make smaller" : "Expand"} onPress={() => setBig((b) => !b)}>{big ? <Minimize2 size={16} color={t.muted} /> : <Maximize2 size={16} color={t.muted} />}</Round>
                <Round label="Close" onPress={onClose}><X size={18} color={t.muted} /></Round>
              </View>

              {showPast ? (
                <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 8 }}>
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
                </ScrollView>
              ) : (
                <>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingBottom: 6 }}>
                    <Text style={{ color: t.muted, fontSize: 12, letterSpacing: 1, textTransform: "uppercase" }}>Using</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, alignItems: "center" }} style={{ flexGrow: 0, flex: 1 }}>
                      {refs.map((r, i) => (
                        <View key={r.id + i}>
                          {r.url ? <Image source={{ uri: r.url }} style={{ width: 36, height: 36, borderRadius: 8 }} contentFit="cover" /> : <View style={{ width: 36, height: 36, borderRadius: 8, backgroundColor: t.line }} />}
                          <View style={{ position: "absolute", left: 2, bottom: 2, minWidth: 14, height: 14, borderRadius: 7, backgroundColor: "rgba(0,0,0,0.7)", alignItems: "center", justifyContent: "center", paddingHorizontal: 3 }}><Text style={{ color: "#fff", fontSize: 10 }}>{i + 1}</Text></View>
                        </View>
                      ))}
                      <Pressable accessibilityLabel="Add a picture" disabled={busy || atts.length >= MAX_ATTACH} onPress={() => void addPicture()} style={{ width: 36, height: 36, borderRadius: 8, borderWidth: 1, borderStyle: "dashed", borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><Plus size={16} color={t.muted} /></Pressable>
                    </ScrollView>
                  </View>
                  <ScrollView ref={list} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled" onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}>
                    {messages.length === 0 ? <Text style={{ color: t.muted, fontSize: 15 }}>Say hello, or tell me what you want to make.</Text> : null}
                    {messages.length === 0 ? (
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                        {chips.map((c) => (<Pressable key={c.label} disabled={busy} onPress={() => atlas.send(c.text)} style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 18, paddingHorizontal: 12, height: 34, justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 15 }}>{c.label}</Text></Pressable>))}
                      </View>
                    ) : null}
                    {messages.map((m: Msg, at) => (
                      <View key={m.id} style={m.role === "user" ? { alignSelf: "flex-end", maxWidth: "86%", gap: 6 } : { gap: 8 }}>
                        {m.attach && m.attach.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>{m.attach.map((a) => thumb(a, 96))}</View> : null}
                        {editing?.id === m.id ? (
                          <View style={{ gap: 8 }}>
                            <TextInput value={editing.text} onChangeText={(v) => setEditing({ id: m.id, text: v })} multiline autoFocus style={{ color: t.fg, fontSize: 16, backgroundColor: t.input, borderWidth: 1, borderColor: t.line2, borderRadius: 14, padding: 10, minHeight: 60 }} />
                            <View style={{ flexDirection: "row", gap: 8, justifyContent: "flex-end" }}>
                              <Pressable onPress={() => setEditing(null)} style={{ paddingHorizontal: 14, height: 34, justifyContent: "center", borderRadius: 17, borderWidth: 1, borderColor: t.line2 }}><Text style={{ color: t.fg, fontSize: 14 }}>Cancel</Text></Pressable>
                              <Pressable disabled={!editing.text.trim()} onPress={() => { const v = editing.text; setEditing(null); atlas.resend(m.id, v); }} style={{ paddingHorizontal: 14, height: 34, justifyContent: "center", borderRadius: 17, backgroundColor: t.accent, opacity: editing.text.trim() ? 1 : 0.5 }}><Text style={{ color: t.onAccent, fontSize: 14 }}>Send</Text></Pressable>
                            </View>
                          </View>
                        ) : m.text ? (
                          m.role === "user"
                            ? <View style={{ backgroundColor: t.input, borderRadius: 18, padding: 12, borderWidth: 1, borderColor: t.line }}><Text style={{ color: t.fg, fontSize: 16 }} selectable>{m.text}</Text></View>
                            : <Text style={{ color: m.error ? t.danger : m.note ? t.muted : t.fg, fontSize: m.note ? 13 : 16, lineHeight: 22 }} selectable>{m.text}</Text>
                        ) : null}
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
                        {m.follow && !busy ? <Pressable onPress={() => atlas.send(m.follow!.text)} style={{ alignSelf: "flex-start", paddingHorizontal: 12, height: 32, justifyContent: "center", borderRadius: 16, borderWidth: 1, borderColor: t.line2 }}><Text style={{ color: t.fg, fontSize: 14 }}>{m.follow.label}</Text></Pressable> : null}
                        {!busy && !editing && !m.note ? (
                          <View style={{ flexDirection: "row", gap: 14, justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
                            {act("Copy", <Copy size={14} color={t.muted} />, () => void Clipboard.setStringAsync(m.text))}
                            {m.role === "user" ? act("Edit and resend", <Pencil size={14} color={t.muted} />, () => setEditing({ id: m.id, text: m.text })) : (m.error || at === lastAgent) ? act("Try again", <RotateCcw size={14} color={t.muted} />, () => atlas.retry(m.id)) : null}
                          </View>
                        ) : null}
                      </View>
                    ))}
                    {busy ? <Thinking page={host?.page} /> : null}
                  </ScrollView>
                </>
              )}

              {atts.length || uploading || attErr ? (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, paddingHorizontal: 16, paddingBottom: 6, alignItems: "center" }}>
                  {atts.map((a) => <View key={a.id}>{thumb(a, 44)}<Pressable accessibilityLabel={`Remove ${a.name}`} onPress={() => setAtts((l) => l.filter((x) => x.id !== a.id))} style={{ position: "absolute", top: -4, right: -4, width: 18, height: 18, borderRadius: 9, backgroundColor: t.card, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><X size={11} color={t.fg} /></Pressable></View>)}
                  {uploading ? <ActivityIndicator size="small" color={t.muted} /> : null}
                  {attErr ? <Text style={{ color: t.danger, fontSize: 13 }}>{attErr}</Text> : null}
                </View>
              ) : null}
              {cmds.length ? (
                <ScrollView style={{ maxHeight: 180, marginHorizontal: 12, marginBottom: 6, borderWidth: 1, borderColor: t.line2, borderRadius: 12, backgroundColor: t.input }} keyboardShouldPersistTaps="handled">
                  {cmds.map((c) => <Pressable key={c.id} onPress={() => setText(`/${c.id} `)} style={{ paddingHorizontal: 12, paddingVertical: 9, flexDirection: "row", gap: 8 }}><Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>/{c.id}</Text><Text style={{ color: t.muted, fontSize: 14, flex: 1 }} numberOfLines={1}>{c.hint}</Text></Pressable>)}
                </ScrollView>
              ) : null}
              <View style={{ padding: 12, paddingBottom: 24, borderTopWidth: 1, borderTopColor: t.line }}>
                <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 22, backgroundColor: t.input, padding: 8, flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
                  <Pressable accessibilityLabel="Add a file" disabled={busy || atts.length >= MAX_ATTACH} onPress={() => void addPicture()} style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", opacity: busy ? 0.5 : 1 }}><Plus size={17} color={t.muted} /></Pressable>
                  <TextInput value={text} onChangeText={setText} multiline placeholder="Message Atlas…" placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 16, maxHeight: 100, minHeight: 32 }} />
                  {busy
                    ? <Pressable accessibilityLabel="Stop" onPress={() => atlas.stop()} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}><Square size={13} color={t.onAccent} /></Pressable>
                    : <Pressable accessibilityLabel="Send" onPress={submit} disabled={!text.trim() || uploading} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", opacity: !text.trim() || uploading ? 0.5 : 1 }}><ArrowUp size={18} color={t.onAccent} /></Pressable>}
                </View>
              </View>
            </View>
          </KeyboardAvoidingView>
        </ScaleView>
      </Modal>
      <Modal visible={!!viewing} transparent animationType="fade" onRequestClose={() => setViewing(null)}>
        <Pressable onPress={() => setViewing(null)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.92)", justifyContent: "center", padding: 16 }}>
          {viewing?.url ? <Image source={{ uri: viewing.url }} style={{ width: "100%", height: "80%" }} contentFit="contain" /> : null}
        </Pressable>
      </Modal>
    </>
  );
}
