// "Knowledge and skills" for an agent, copied from the web's AgentKnowledge: files, notes and documents, and skills (steps it follows). Used when making an agent (the items wait here
// until it is saved) and on an existing agent (each item is saved at once). The agent carries all of it into every reply.
import { FileText, Puzzle, StickyNote, X } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { pickDocument } from "@/lib/atlas/attach";
import { useTheme } from "@/theme";

export type KnowledgeKind = "file" | "note" | "skill";
export type KnowledgeDraft = { kind: KnowledgeKind; name: string; text?: string; pdf?: string };
export type KItem = { key: string; kind: KnowledgeKind; name: string; chars: number };
// The web's limits (src/lib/agent-knowledge-shared.ts).
export const KNOWLEDGE = { maxItems: 25, itemChars: 40_000, skillChars: 8_000, totalChars: 100_000, nameMax: 60 };
export const kindLabel = (k: KnowledgeKind) => (k === "file" ? "File" : k === "skill" ? "Skill" : "Note");
const n = (v: number) => v.toLocaleString("en-US");

export function AgentKnowledge({ items, onAdd, onRemove }: {
  items: KItem[];
  onAdd: (d: KnowledgeDraft, chars: number) => Promise<string | null>; // an error to show, or null when it was added
  onRemove: (key: string) => void | Promise<void>;
}) {
  const t = useTheme();
  const [form, setForm] = useState<null | "note" | "skill">(null);
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const used = items.reduce((s, i) => s + i.chars, 0);
  const icon = (k: KnowledgeKind) => (k === "file" ? <FileText size={16} color={t.muted} /> : k === "skill" ? <Puzzle size={16} color={t.muted} /> : <StickyNote size={16} color={t.muted} />);

  async function add(d: KnowledgeDraft, chars: number): Promise<boolean> {
    setBusy(true); setError("");
    const err = await onAdd(d, chars);
    setBusy(false);
    if (err) { setError(err); return false; }
    return true;
  }
  async function pickFile() {
    setError("");
    if (items.length >= KNOWLEDGE.maxItems) { setError(`An agent can hold up to ${KNOWLEDGE.maxItems} items.`); return; }
    setBusy(true);
    const r = await pickDocument().catch(() => null);
    setBusy(false);
    if (r === null) return;
    if (!r.ok) { setError(r.error); return; }
    const title = r.doc.name.slice(0, KNOWLEDGE.nameMax);
    if (r.doc.pdf) { await add({ kind: "file", name: title, pdf: r.doc.pdf }, 0); return; }
    const body = (r.doc.text ?? "").trim();
    if (!body) { setError("There is no text in that file."); return; }
    if (body.length > KNOWLEDGE.itemChars) { setError(`That file is too long (over ${n(KNOWLEDGE.itemChars)} characters). Split it into parts or add the key sections as a note.`); return; }
    await add({ kind: "file", name: title, text: body }, body.length);
  }
  async function saveForm() {
    if (!form) return;
    const body = text.trim();
    if (await add({ kind: form, name: name.trim() || (form === "skill" ? "My skill" : "My note"), text: body }, body.length)) { setForm(null); setName(""); setText(""); }
  }
  const open = (k: "note" | "skill") => { setError(""); setForm(k); setName(""); setText(""); };
  const field = { color: t.fg, fontSize: 17, paddingVertical: 11, paddingHorizontal: 14, borderWidth: 1, borderColor: t.line2, borderRadius: 14, backgroundColor: t.input };
  const btn = { flex: 1, minHeight: 44, borderRadius: 999, borderWidth: 1, borderColor: t.line2, alignItems: "center" as const, justifyContent: "center" as const, flexDirection: "row" as const, gap: 6, paddingHorizontal: 8 };

  return (
    <View style={{ gap: 10, padding: 14, borderWidth: 1, borderColor: t.line2, borderRadius: 18, backgroundColor: t.card }}>
      <View style={{ gap: 2 }}>
        <Text style={{ color: t.fg, fontSize: 17, fontWeight: "600" }}>Knowledge and skills</Text>
        <Text style={{ color: t.muted, fontSize: 13 }}>{items.length}/{KNOWLEDGE.maxItems} items · {n(used)} of {n(KNOWLEDGE.totalChars)} characters</Text>
      </View>
      <Text style={{ color: t.muted, fontSize: 13, lineHeight: 19 }}>Give your agent files, documents, notes or skills it should know and use in every reply. Reading more means each reply uses more credits.</Text>
      {items.map((i) => (
        <View key={i.key} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: t.line2, borderRadius: 12 }}>
          {icon(i.kind)}
          <View style={{ flex: 1 }}><Text numberOfLines={1} style={{ color: t.fg, fontSize: 15, fontWeight: "500" }}>{i.name}</Text><Text style={{ color: t.muted2, fontSize: 13 }}>{kindLabel(i.kind)}{i.chars ? ` · ${n(i.chars)} characters` : " · read when saved"}</Text></View>
          <Pressable accessibilityLabel={`Remove ${i.name}`} onPress={() => void onRemove(i.key)} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><X size={15} color={t.muted} /></Pressable>
        </View>
      ))}
      {form ? (
        <View style={{ gap: 8 }}>
          <View style={{ gap: 6 }}><Text style={{ color: t.muted, fontSize: 13 }}>{form === "skill" ? "Skill name" : "Name"}</Text><TextInput value={name} onChangeText={setName} maxLength={KNOWLEDGE.nameMax} placeholder={form === "skill" ? "For example Brand voice check" : "For example Brand notes"} placeholderTextColor={t.placeholder} style={field} /></View>
          <View style={{ gap: 6 }}><Text style={{ color: t.muted, fontSize: 13 }}>{form === "skill" ? "What it does, step by step" : "Paste your text"}</Text>
            <TextInput value={text} onChangeText={setText} multiline maxLength={form === "skill" ? KNOWLEDGE.skillChars : KNOWLEDGE.itemChars} placeholder={form === "skill" ? "1. Read the brief. 2. Ask about the audience..." : "What the agent should know..."} placeholderTextColor={t.placeholder} style={[field, { minHeight: form === "skill" ? 120 : 140, textAlignVertical: "top" }]} /></View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable disabled={busy} onPress={() => setForm(null)} style={btn}><Text style={{ color: t.fg, fontSize: 15 }}>Cancel</Text></Pressable>
            <Pressable disabled={busy || !text.trim()} onPress={() => void saveForm()} style={[btn, { backgroundColor: t.accent, borderColor: t.accent, opacity: busy || !text.trim() ? 0.5 : 1 }]}><Text style={{ color: t.onAccent, fontSize: 15, fontWeight: "600" }}>{busy ? "Adding…" : "Add"}</Text></Pressable>
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Pressable disabled={busy} onPress={() => void pickFile()} style={btn}><FileText size={15} color={t.fg} /><Text style={{ color: t.fg, fontSize: 14 }}>Add a file</Text></Pressable>
          <Pressable disabled={busy} onPress={() => open("note")} style={btn}><StickyNote size={15} color={t.fg} /><Text style={{ color: t.fg, fontSize: 14 }}>Add a note</Text></Pressable>
          <Pressable disabled={busy} onPress={() => open("skill")} style={btn}><Puzzle size={15} color={t.fg} /><Text style={{ color: t.fg, fontSize: 14 }}>Add a skill</Text></Pressable>
        </View>
      )}
      {busy && !form ? <Text style={{ color: t.muted, fontSize: 13 }}>Reading…</Text> : null}
      {error ? <Text style={{ color: t.danger, fontSize: 14 }}>{error}</Text> : null}
    </View>
  );
}
