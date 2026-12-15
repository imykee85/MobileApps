import { Alert } from "@/components/AppAlert";
import { useLocalSearchParams } from "expo-router";
import * as SecureStore from "expo-secure-store";
import * as DocumentPicker from "expo-document-picker";
import { File as FsFile } from "expo-file-system";
import { BookOpen, ChevronDown, FileText, Plus, Trash2 } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { AgentBall } from "@/components/NavIcons";
import { Page } from "@/components/Shell";
import { Row, Sheet, Spinner } from "@/components/kit";
import { errText, useApi } from "@/lib/api";
import { setAgentChoice } from "@/lib/atlas/store";
import { useTheme } from "@/theme";

type Agent = { id: string; name: string; role: string };
// The levels and their blurbs are the web's (src/lib/agent-effort-shared.ts).
const EFFORTS = [
  { id: "lite", name: "Lite", blurb: "Quick creative notes: a prompt tweak, a fresh angle or a small edit. Uses very few credits" },
  { id: "pro", name: "Pro", blurb: "Everyday creative direction: briefs, prompts and shot ideas with balanced quality. Standard credit use" },
  { id: "max", name: "Max", blurb: "Deep creative direction for big concepts, storyboards and campaigns. Uses more credits (about 2x Pro)" },
  { id: "ultra", name: "Ultra Max", blurb: "Atlas's sharpest creative direction for your most ambitious films, campaigns and fine detail. Uses the most credits (about 4x Pro)" },
];
const ATLAS_BLURB = "Your creative partner: it brainstorms ideas, writes detailed prompts and checks your plans.";

// Copied from the web's AgentPicker: a card per agent (Atlas, then your own), a dashed "Create your own" card, and the create dialog.
export default function Agents() {
  const t = useTheme();
  const api = useApi();
  const { new: openNew } = useLocalSearchParams<{ new?: string }>();
  const [mine, setMine] = useState<Agent[] | null>(null);
  const [picked, setPicked] = useState("Atlas");
  const [effort, setEffort] = useState("pro");
  const [effortOpen, setEffortOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(""), [role, setRole] = useState(""), [instructions, setInstructions] = useState("");
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const [know, setKnow] = useState<{ id: string; name: string } | null>(null);
  const [items, setItems] = useState<{ id: string; kind: string; name: string; chars: number }[] | null>(null);
  const [form, setForm] = useState<"" | "note" | "skill">("");
  const [kName, setKName] = useState(""), [kText, setKText] = useState(""), [kErr, setKErr] = useState(""), [kBusy, setKBusy] = useState(false);
  const loadKnow = useCallback((id: string) => api.get<{ items?: { id: string; kind: string; name: string; chars: number }[] }>(`/api/user-agents/${id}/knowledge`).then((r) => setItems(r.items ?? [])).catch(() => setItems([])), [api]);
  useEffect(() => { if (know) { setItems(null); setForm(""); setKErr(""); void loadKnow(know.id); } }, [know]); // eslint-disable-line react-hooks/exhaustive-deps
  async function addKnow(body: object) {
    if (!know) return;
    setKBusy(true); setKErr("");
    try { await api.post(`/api/user-agents/${know.id}/knowledge`, body); setForm(""); setKName(""); setKText(""); await loadKnow(know.id); } catch (e) { setKErr(errText(e)); } finally { setKBusy(false); }
  }
  async function addFile() {
    setKErr("");
    const r = await DocumentPicker.getDocumentAsync({ type: "*/*", copyToCacheDirectory: true }).catch(() => null);
    if (!r || r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    try {
      if (/\.pdf$/i.test(a.name)) { if ((a.size ?? 0) > 3 * 1048576) { setKErr("PDFs up to 3 MB can be read."); return; } await addKnow({ kind: "file", name: a.name.slice(0, 60), pdf: new FsFile(a.uri).base64Sync() }); }
      else if (/\.(txt|md|csv|json|html?|xml|js|ts|py)$/i.test(a.name)) await addKnow({ kind: "file", name: a.name.slice(0, 60), text: new FsFile(a.uri).textSync().slice(0, 40000) });
      else setKErr("Text, markdown, CSV, JSON, code and PDF files can be added here.");
    } catch { setKErr("Could not read that file."); }
  }
  const load = useCallback(() => api.get<{ items?: Agent[]; agents?: Agent[] }>("/api/user-agents").then((r) => setMine(r.items ?? r.agents ?? [])).catch(() => setMine([])), [api]);
  useEffect(() => {
    load();
    SecureStore.getItemAsync("eclipse-agent-effort").then((v) => v && setEffort(v)).catch(() => {});
    SecureStore.getItemAsync("eclipse-agent").then((v) => v && setPicked(v === "atlas" ? "Atlas" : v)).catch(() => {});
  }, [load]);
  useEffect(() => { if (openNew === "1") setOpen(true); }, [openNew]);
  const choose = (n: string) => { setPicked(n); setAgentChoice({ agent: n === "Atlas" ? "atlas" : n }); };
  async function save() {
    setBusy(true); setErr("");
    try {
      await api.post("/api/user-agents", { name, role, instructions });
      choose(name.replace(/\s+/g, " ").trim());
      setOpen(false); setName(""); setRole(""); setInstructions(""); load();
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  }
  const remove = (a: Agent) => Alert.alert(`Delete the agent ${a.name}?`, undefined, [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: async () => { await api.del(`/api/user-agents/${a.id}`).catch(() => {}); if (picked === a.name) choose("Atlas"); load(); } }]);
  const cards = [{ name: "Atlas", blurb: ATLAS_BLURB, id: "" }, ...(mine ?? []).map((a) => ({ name: a.name, blurb: a.role || "Your own agent.", id: a.id }))];
  const box = { alignItems: "center" as const, gap: 8, minHeight: 250, paddingTop: 28, paddingHorizontal: 20, paddingBottom: 24, borderWidth: 1, borderRadius: 28 };
  const icon = { width: 52, height: 52, borderRadius: 14, borderWidth: 1, borderColor: t.line2, backgroundColor: t.input, alignItems: "center" as const, justifyContent: "center" as const, marginBottom: 8 };
  const field = { color: t.fg, fontSize: 16, paddingVertical: 11, paddingHorizontal: 14, borderWidth: 1, borderColor: t.line2, borderRadius: 14, backgroundColor: t.input };
  return (
    <Page title="Agents">
      <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24, marginTop: -4 }}>Pick the agent you want to work with. Your choice is remembered on this device.</Text>
      {mine === null ? <Spinner /> : (
        <View style={{ gap: 18, marginTop: 4 }}>
          {cards.map((c) => {
            const on = picked === c.name;
            return (
              <View key={c.name}>
                <Pressable onPress={() => choose(c.name)} style={[box, { borderColor: on ? t.accent : t.line2, backgroundColor: on ? (t.mode === "dark" ? "#1d0e0e" : "#fdecec") : t.card }]}>
                  <View style={icon}><AgentBall size={20} color={t.fg} /></View>
                  <Text style={{ color: t.fg, fontSize: 22, fontWeight: "700", letterSpacing: -0.4 }}>{c.name}</Text>
                  <Text style={{ color: t.muted, fontSize: 14, lineHeight: 21, textAlign: "center", maxWidth: 260 }}>{c.blurb}</Text>
                  {on ? (
                    <Pressable onPress={() => setEffortOpen(true)} style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8, paddingVertical: 4, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}>
                      <Text style={{ color: t.mode === "dark" ? "#ff5a5a" : t.accent, fontSize: 14, fontWeight: "500" }}>{EFFORTS.find((e) => e.id === effort)?.name ?? "Pro"}</Text><ChevronDown size={14} color={t.mode === "dark" ? "#ff5a5a" : t.accent} />
                    </Pressable>
                  ) : <Text style={{ color: t.muted, fontSize: 14, fontWeight: "500", marginTop: 8 }}>Select</Text>}
                </Pressable>
                {c.id ? <Pressable accessibilityLabel={`Knowledge and skills for ${c.name}`} onPress={() => setKnow({ id: c.id, name: c.name })} style={{ position: "absolute", top: 12, right: 52, width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: t.line2, backgroundColor: t.bg, alignItems: "center", justifyContent: "center" }}><BookOpen size={15} color={t.muted} /></Pressable> : null}
                {c.id ? <Pressable accessibilityLabel={`Delete ${c.name}`} onPress={() => remove({ id: c.id, name: c.name, role: "" })} style={{ position: "absolute", top: 12, right: 12, width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: t.line2, backgroundColor: t.bg, alignItems: "center", justifyContent: "center" }}><Trash2 size={15} color={t.muted} /></Pressable> : null}
              </View>
            );
          })}
          <Pressable onPress={() => setOpen(true)} style={[box, { borderStyle: "dashed", borderColor: t.line2, backgroundColor: t.card }]}>
            <View style={icon}><Plus size={20} color={t.fg} /></View>
            <Text style={{ color: t.fg, fontSize: 22, fontWeight: "700", letterSpacing: -0.4 }}>Create your own</Text>
            <Text style={{ color: t.muted, fontSize: 14, lineHeight: 21, textAlign: "center", maxWidth: 260 }}>Name an agent, say what it is good at and how it should behave.</Text>
            <Text style={{ color: t.muted, fontSize: 14, fontWeight: "500", marginTop: 8 }}>New agent</Text>
          </Pressable>
        </View>
      )}
      <Sheet open={effortOpen} onClose={() => setEffortOpen(false)} title="How hard your agent thinks">
        {EFFORTS.map((e) => <Row key={e.id} label={e.name} sub={e.blurb} selected={e.id === effort} onPress={() => { setEffort(e.id); setAgentChoice({ effort: e.id }); setEffortOpen(false); }} />)}
      </Sheet>
      <Sheet open={!!know} onClose={() => setKnow(null)} title={know ? `${know.name}: knowledge and skills` : ""} tall>
        <Text style={{ color: t.muted, fontSize: 13, lineHeight: 19 }}>Files, notes and skills your agent carries into every reply. They sit inside Eclipse's rules, which always win. More knowledge means more credits per reply.</Text>
        {items === null ? <Spinner /> : items.map((i) => (
          <View key={i.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderWidth: 1, borderColor: t.line2, borderRadius: 12 }}>
            <FileText size={16} color={t.muted} /><View style={{ flex: 1 }}><Text numberOfLines={1} style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>{i.name}</Text><Text style={{ color: t.muted2, fontSize: 12 }}>{i.kind} · {(i.chars ?? 0).toLocaleString("en-US")} characters</Text></View>
            <Pressable accessibilityLabel={`Remove ${i.name}`} onPress={async () => { if (know) { await api.del(`/api/user-agents/${know.id}/knowledge/${i.id}`).catch(() => {}); loadKnow(know.id); } }} hitSlop={8}><Trash2 size={15} color={t.muted} /></Pressable>
          </View>
        ))}
        {form ? (
          <View style={{ gap: 8 }}>
            <TextInput value={kName} onChangeText={setKName} maxLength={60} placeholder={form === "skill" ? "Skill name" : "Note title"} placeholderTextColor={t.placeholder} style={field} />
            <TextInput value={kText} onChangeText={setKText} multiline placeholder={form === "skill" ? "The steps this skill follows…" : "What the agent should know…"} placeholderTextColor={t.placeholder} style={[field, { minHeight: 120, textAlignVertical: "top" }]} />
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Pressable onPress={() => setForm("")} style={{ flex: 1, height: 42, borderRadius: 999, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.fg }}>Cancel</Text></Pressable>
              <Pressable onPress={() => addKnow({ kind: form, name: kName.trim(), text: kText.trim() })} disabled={kBusy || !kName.trim() || !kText.trim()} style={{ flex: 1, height: 42, borderRadius: 999, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", opacity: kBusy || !kName.trim() || !kText.trim() ? 0.5 : 1 }}><Text style={{ color: t.onAccent, fontWeight: "600" }}>{kBusy ? "Adding…" : "Add"}</Text></Pressable>
            </View>
          </View>
        ) : (
          <View style={{ flexDirection: "row", gap: 8 }}>
            {[["Add a file", () => addFile()], ["Add a note", () => setForm("note")], ["Add a skill", () => setForm("skill")]].map(([l, f]) => <Pressable key={l as string} onPress={f as () => void} style={{ flex: 1, height: 42, borderRadius: 999, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 13, fontWeight: "500" }}>{l as string}</Text></Pressable>)}
          </View>
        )}
        {kErr ? <Text style={{ color: t.danger, fontSize: 13.5 }}>{kErr}</Text> : null}
      </Sheet>
      <Sheet open={open} onClose={() => setOpen(false)} title="Create your own agent" tall>
        <View style={{ gap: 6 }}><Text style={{ color: t.muted, fontSize: 13 }}>Name</Text><TextInput value={name} onChangeText={setName} maxLength={24} placeholder="For example Nova" placeholderTextColor={t.placeholder} style={field} /></View>
        <View style={{ gap: 6 }}><Text style={{ color: t.muted, fontSize: 13 }}>What is it good at?</Text><TextInput value={role} onChangeText={setRole} maxLength={80} placeholder="For example fashion lookbooks" placeholderTextColor={t.placeholder} style={field} /></View>
        <View style={{ gap: 6 }}><Text style={{ color: t.muted, fontSize: 13 }}>How should it behave?</Text><TextInput value={instructions} onChangeText={setInstructions} maxLength={1500} multiline placeholder="Tone, focus, what to ask first, what to avoid…" placeholderTextColor={t.placeholder} style={[field, { minHeight: 120, textAlignVertical: "top" }]} /></View>
        <Text style={{ color: t.muted, fontSize: 12.5, lineHeight: 18 }}>Your agent follows these notes inside Eclipse's rules: it can only propose, and nothing is made or charged until you press a button. You can have up to 5.</Text>
        {err ? <Text style={{ color: t.danger, fontSize: 13.5 }}>{err}</Text> : null}
        <Pressable onPress={save} disabled={busy || name.trim().length < 2 || instructions.trim().length < 10} style={{ height: 44, borderRadius: 999, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", opacity: busy || name.trim().length < 2 || instructions.trim().length < 10 ? 0.5 : 1 }}><Text style={{ color: t.onAccent, fontSize: 15, fontWeight: "500" }}>{busy ? "Saving…" : "Save agent"}</Text></Pressable>
      </Sheet>
    </Page>
  );
}
