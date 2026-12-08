import { ArrowUp, SquarePen, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { ScaleView } from "@/components/ScaleView";
import { errText, useApi } from "@/lib/api";
import { useTheme } from "@/theme";

// Atlas's panel, copied from the web Image Studio panel: a bottom sheet with a chat. Atlas only PROPOSES; the person presses Apply or Apply and generate.
export type AtlasControls = { prompt?: string; model?: string; ratio?: string; count?: number; quality?: string; fixed_seed?: boolean };
export type AtlasContext = { prompt: string; ratio: string; qty: number; model: string; ingredients: number; settings: string[]; options: string[] };
type Proposal = { prompt?: string; before: string; lines: { label: string; from?: string; to: string }[]; controls: AtlasControls; applied?: "apply" | "generate" };
type Msg = { id: number; role: "user" | "agent"; text: string; error?: boolean; note?: boolean; proposal?: Proposal };

const LABEL: Record<string, string> = { model: "Model", ratio: "Aspect ratio", count: "Images", quality: "Quality", fixed_seed: "Fixed seed" };
const LINES = ["Sketching an idea", "Mixing colours", "Framing the shot", "Finding the light", "Choosing the lens", "Setting the light", "Picking the palette", "Composing the frame"];
const CHIPS = ["Improve my prompt", "Help me start", "Make it moodier"];
const CHIP_TEXT: Record<string, string> = { "Improve my prompt": "Improve my prompt.", "Help me start": "Help me start. Ask me a few short questions, one at a time, then write the prompt.", "Make it moodier": "Make my prompt moodier." };

let seq = 1;

export function AtlasPanel({ open, onClose, context, apply, generate }: {
  open: boolean; onClose: () => void; context: () => AtlasContext;
  apply: (c: AtlasControls) => { set: string[]; refused: string[] }; generate: () => void;
}) {
  const t = useTheme();
  const api = useApi();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState(0);
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const stop = useRef(false);

  useEffect(() => { if (!busy) return; const id = setInterval(() => setLine((n) => n + 1), 2200); return () => clearInterval(id); }, [busy]);

  async function ask(history: Msg[]) {
    setBusy(true); stop.current = false;
    try {
      const c = context();
      const body = {
        agent: "atlas", effort: "pro", background: true,
        messages: history.filter((m) => !m.note).map((m) => ({ role: m.role, text: m.text })),
        documents: [],
        context: { page: "studio", prompt: c.prompt, ratio: c.ratio, qty: c.qty, model: c.model, ingredients: c.ingredients, settings: c.settings, pictures: [], videos: [], options: c.options, make: false },
      };
      const start = await api.post<{ runId?: string }>("/api/agent/chat", body);
      if (!start.runId) throw new Error("The agent couldn't answer. Please try again.");
      for (let i = 0; i < 110 && !stop.current; i++) {
        await new Promise((r) => setTimeout(r, i < 10 ? 1500 : 3000));
        const d = await api.get<{ status?: string; result?: { status: number; body: Record<string, unknown> } }>(`/api/agent/runs/${start.runId}`).catch(() => null);
        if (!d) continue;
        if (d.status === "canceled") break;
        if (d.status === "pending" || !d.result) continue;
        show(d.result.status, d.result.body, c);
        api.del(`/api/agent/runs/${start.runId}`).catch(() => {});
        return;
      }
      if (!stop.current) setMsgs((m) => [...m, { id: seq++, role: "agent", text: "That reply took too long and was stopped. Please send your message again.", error: true }]);
    } catch (e) {
      setMsgs((m) => [...m, { id: seq++, role: "agent", text: errText(e), error: true }]);
    } finally { setBusy(false); }
  }

  function show(status: number, body: Record<string, unknown>, c: AtlasContext) {
    if (status !== 200) { setMsgs((m) => [...m, { id: seq++, role: "agent", text: typeof body.error === "string" ? body.error : "The agent couldn't answer. Please try again.", error: true }]); return; }
    const data = body as { text?: string; actions?: { kind: string; prompt?: string; count?: number }[]; controls?: Record<string, unknown> };
    const ctl: AtlasControls = {};
    const lines: Proposal["lines"] = [];
    const was: Record<string, string> = { ratio: c.ratio, model: c.model, count: String(c.qty) };
    for (const [k, v] of Object.entries(data.controls ?? {})) {
      if (k === "prompt" || v === undefined || !LABEL[k]) continue;
      (ctl as Record<string, unknown>)[k] = v;
      const to = k === "fixed_seed" ? (v ? "On" : "Off") : String(v);
      lines.push({ label: LABEL[k], ...(was[k] && was[k] !== to ? { from: was[k] } : {}), to });
    }
    const act = (data.actions ?? []).find((a) => (a.kind === "use_prompt" || a.kind === "generate") && a.prompt);
    const prompt = (typeof data.controls?.prompt === "string" && data.controls.prompt) || act?.prompt || undefined;
    if (prompt) ctl.prompt = prompt;
    const proposal: Proposal | undefined = prompt || lines.length ? { prompt, before: c.prompt, lines, controls: ctl } : undefined;
    setMsgs((m) => [...m, { id: seq++, role: "agent", text: String(data.text ?? ""), ...(proposal ? { proposal } : {}) }]);
  }

  function send(raw: string) {
    const v = raw.trim();
    if (!v || busy) return;
    setText("");
    const next = [...msgs, { id: seq++, role: "user" as const, text: v }];
    setMsgs(next);
    void ask(next);
  }

  function applyProposal(id: number, go: boolean) {
    const m = msgs.find((x) => x.id === id);
    if (!m?.proposal || m.proposal.applied) return;
    const r = apply(m.proposal.controls);
    const notes: Msg[] = [];
    if (r.set.length) notes.push({ id: seq++, role: "agent", text: `Set in your prompt box: ${r.set.join(", ")}.`, note: true });
    if (r.refused.length) notes.push({ id: seq++, role: "agent", text: r.refused.join(" "), note: true, error: true });
    setMsgs((cur) => [...cur.map((x) => (x.id === id && x.proposal ? { ...x, proposal: { ...x.proposal, applied: go ? ("generate" as const) : ("apply" as const) } } : x)), ...notes]);
    if (go) { onClose(); setTimeout(generate, 250); }
  }

  const empty = msgs.length === 0;
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <ScaleView>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }} onPress={onClose} />
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
          <View style={{ height: 600, backgroundColor: t.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 1, borderColor: t.line, paddingTop: 10 }}>
            <View style={{ alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: t.line2 }} />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 10 }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: t.fg, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 4 }}>
                <View style={{ width: 4, height: 8, borderRadius: 2, backgroundColor: t.bg }} /><View style={{ width: 4, height: 8, borderRadius: 2, backgroundColor: t.bg }} />
              </View>
              <Text style={{ color: t.fg, fontSize: 17, fontWeight: "700", flex: 1 }}>Atlas</Text>
              <Pressable accessibilityLabel="New chat" disabled={busy} onPress={() => setMsgs([])} hitSlop={8}><SquarePen size={18} color={t.muted} /></Pressable>
              <Pressable accessibilityLabel="Close" onPress={onClose} hitSlop={8}><X size={20} color={t.muted} /></Pressable>
            </View>
            <ScrollView ref={list} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled" onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}>
              {empty ? <Text style={{ color: t.muted, fontSize: 15 }}>Say hello, or tell me what you want to make.</Text> : null}
              {empty ? (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {CHIPS.map((c) => (<Pressable key={c} disabled={busy} onPress={() => send(CHIP_TEXT[c])} style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 18, paddingHorizontal: 12, height: 34, justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 15 }}>{c}</Text></Pressable>))}
                </View>
              ) : null}
              {msgs.map((m) => m.role === "user" ? (
                <View key={m.id} style={{ alignSelf: "flex-end", maxWidth: "86%", backgroundColor: t.input, borderRadius: 18, padding: 12, borderWidth: 1, borderColor: t.line }}><Text style={{ color: t.fg, fontSize: 16 }} selectable>{m.text}</Text></View>
              ) : (
                <View key={m.id} style={{ gap: 8 }}>
                  {m.text ? <Text style={{ color: m.error ? t.danger : m.note ? t.muted : t.fg, fontSize: m.note ? 13 : 16, lineHeight: 22 }} selectable>{m.text}</Text> : null}
                  {m.proposal ? (
                    <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 14, padding: 12, gap: 10, backgroundColor: t.input }}>
                      {m.proposal.prompt ? (
                        <View style={{ gap: 4 }}>
                          <Text style={{ color: t.muted2, fontSize: 11, fontWeight: "700", letterSpacing: 1 }}>PROMPT</Text>
                          {m.proposal.before.trim() ? <Text style={{ color: t.muted, fontSize: 15, textDecorationLine: "line-through" }}>{m.proposal.before}</Text> : null}
                          <Text style={{ color: t.fg, fontSize: 15 }} selectable>{m.proposal.prompt}</Text>
                        </View>
                      ) : null}
                      {m.proposal.lines.map((l) => (
                        <View key={l.label} style={{ flexDirection: "row", justifyContent: "space-between" }}>
                          <Text style={{ color: t.muted, fontSize: 15 }}>{l.label}</Text>
                          <Text style={{ color: t.fg, fontSize: 15 }}>{l.from ? `${l.from} → ` : ""}{l.to}</Text>
                        </View>
                      ))}
                      <View style={{ flexDirection: "row", gap: 8 }}>
                        <Pressable disabled={!!m.proposal.applied || busy} onPress={() => applyProposal(m.id, false)} style={{ flex: 1, height: 38, borderRadius: 19, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center", opacity: m.proposal.applied ? 0.5 : 1 }}><Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>{m.proposal.applied === "apply" ? "Applied ✓" : "Apply"}</Text></Pressable>
                        <Pressable disabled={!!m.proposal.applied || busy} onPress={() => applyProposal(m.id, true)} style={{ flex: 1.4, height: 38, borderRadius: 19, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", opacity: m.proposal.applied ? 0.5 : 1 }}><Text style={{ color: t.onAccent, fontSize: 15, fontWeight: "600" }}>{m.proposal.applied === "generate" ? "Applied ✓" : "Apply and generate"}</Text></Pressable>
                      </View>
                    </View>
                  ) : null}
                </View>
              ))}
              {busy ? <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><ActivityIndicator size="small" color={t.muted} /><Text style={{ color: t.muted, fontSize: 15 }}>{LINES[line % LINES.length]}…</Text></View> : null}
            </ScrollView>
            <View style={{ padding: 12, paddingBottom: 24, borderTopWidth: 1, borderTopColor: t.line }}>
              <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 22, backgroundColor: t.input, padding: 8, paddingLeft: 14, flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
                <TextInput value={text} onChangeText={setText} multiline placeholder="Message Atlas" placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 16, maxHeight: 100, minHeight: 32 }} />
                <Pressable onPress={() => send(text)} disabled={busy || !text.trim()} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", opacity: busy || !text.trim() ? 0.5 : 1 }}><ArrowUp size={18} color={t.onAccent} /></Pressable>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </ScaleView>
    </Modal>
  );
}
