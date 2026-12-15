import * as Clipboard from "expo-clipboard";
import { Check, ChevronLeft, ChevronRight, Copy, ExternalLink } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Linking, Modal, Pressable, ScrollView, TextInput, View } from "react-native";
import { Text } from "@/components/AppText";
import { BrandLogo } from "@/components/BrandLogo";
import { LogoMark } from "@/components/LogoMark";
import { ScaleView } from "@/components/ScaleView";
import { CnBtn } from "@/components/connect/kit";
import { errText, useApi } from "@/lib/api";
import { useTheme } from "@/theme";

// Bring memory over from another assistant (the web's ImportMemoryDialog): pick the source, then one screen with a drawing of that assistant's message box, the prompt to
// copy (step 1) and a box to paste its answer (step 2). Lines that start with a label (Projects:, Products:, Characters:, Style:, Tastes:) are filed under that topic by the
// server; the rest go under the topic chosen here.
type Source = { id: string; brand: string; name: string; url?: string; accent: string };
const SOURCES: Source[] = [
  { id: "claude", accent: "#d97757", brand: "claude", name: "Claude", url: "https://claude.ai/new" },
  { id: "chatgpt", accent: "#10a37f", brand: "openai", name: "ChatGPT", url: "https://chatgpt.com/" },
  { id: "gemini", accent: "#8e75b2", brand: "gemini", name: "Gemini", url: "https://gemini.google.com/app" },
  { id: "perplexity", accent: "#20b8cd", brand: "perplexity", name: "Perplexity", url: "https://www.perplexity.ai/" },
  { id: "meta", accent: "#0467df", brand: "meta", name: "Meta AI", url: "https://www.meta.ai/" },
  { id: "notes", accent: "#8a8a8e", brand: "notes", name: "Your own notes" },
];
const PROMPT = `List everything you remember about me from our conversations and your saved memory. Write one short fact per line as plain text, with no headings and no numbering. Start each line with one of these labels followed by a colon: Projects, Products, Characters, Style or Tastes. Include my projects, products, characters, visual style and taste, and anything I told you to always or never do. If you are not sure about something, leave it out.`;
const TOPICS: [string, string][] = [["projects", "Projects"], ["products", "Products"], ["characters", "Characters"], ["style", "Style"], ["tastes", "Tastes"]];

function TypedPrompt({ source }: { source: Source }) {
  const t = useTheme();
  const [n, setN] = useState(0);
  useEffect(() => { const id = setInterval(() => setN((v) => (v >= PROMPT.length ? v : v + 3)), 16); return () => clearInterval(id); }, []);
  return (
    <View style={{ borderRadius: 20, padding: 14, backgroundColor: `${source.accent}22`, borderWidth: 1, borderColor: `${source.accent}55`, gap: 10, marginBottom: 14 }}>
      <Text style={{ color: t.muted, fontSize: 14, textAlign: "center" }}>What is on your mind?</Text>
      <View style={{ borderRadius: 16, padding: 12, backgroundColor: t.bg, borderWidth: 1, borderColor: t.line2, minHeight: 96 }}>
        <Text style={{ color: t.fg, fontSize: 13, lineHeight: 18 }}>{PROMPT.slice(0, n)}<Text style={{ color: source.accent }}>|</Text></Text>
      </View>
    </View>
  );
}

export function ImportMemory({ open, onClose, onImported }: { open: boolean; onClose: () => void; onImported: (added: number, skipped: number) => void }) {
  const t = useTheme();
  const api = useApi();
  const [source, setSource] = useState<Source | null>(null);
  const [text, setText] = useState("");
  const [topic, setTopic] = useState("tastes");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { if (!open) { setSource(null); setText(""); setError(""); } }, [open]);
  const copy = async () => { await Clipboard.setStringAsync(PROMPT); setCopied(true); setTimeout(() => setCopied(false), 1800); };
  async function run() {
    if (!text.trim() || busy) return;
    setBusy(true); setError("");
    try {
      const d = await api.post<{ added: number; skipped?: number }>("/api/memory/import", { topic, text });
      onImported(d.added, d.skipped ?? 0); onClose();
    } catch (e) { setError(errText(e, "Could not import.")); } finally { setBusy(false); }
  }
  const isNotes = source?.id === "notes";
  const round = (label: string, icon: React.ReactNode, onPress: () => void) => <Pressable accessibilityLabel={label} onPress={onPress} disabled={busy} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}>{icon}</Pressable>;
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => { if (!busy) onClose(); }}>
      <ScaleView>
        <Pressable style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "rgba(0,0,0,0.6)" }} onPress={() => { if (!busy) onClose(); }} />
        <View pointerEvents="box-none" style={{ flex: 1, justifyContent: "center", padding: 18 }}>
          <View style={{ maxHeight: "92%", borderWidth: 1, borderColor: t.line2, borderRadius: 26, backgroundColor: t.card }}>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                {source ? round("Back", <ChevronLeft size={18} color={t.fg} />, () => { setSource(null); setError(""); }) : <Text style={{ flex: 1, color: t.fg, fontSize: 22, fontWeight: "700" }}>Import memory</Text>}
                {source ? <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 6 }}><Text style={{ color: t.muted, fontSize: 14 }}>Import memory</Text><ChevronRight size={14} color={t.muted} /><Text style={{ color: t.fg, fontSize: 14, fontWeight: "700" }}>{source.name}</Text></View> : null}
                {round("Close", <Text style={{ color: t.fg, fontSize: 18 }}>×</Text>, onClose)}
              </View>
              {!source ? (
                <>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <View style={{ flexDirection: "row" }}>{["claude", "openai", "gemini", "perplexity", "meta"].map((b, i) => <View key={b} style={{ marginLeft: i ? -12 : 0, borderRadius: 21, borderWidth: 2, borderColor: t.card }}><BrandLogo brand={b} size={42} /></View>)}</View>
                    <Text style={{ color: t.muted, fontSize: 13 }}>About 3 min</Text>
                  </View>
                  <Text style={{ color: t.fg, fontSize: 22, fontWeight: "700" }}>Bring your memory to Eclipse</Text>
                  <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22 }}>Move what other assistants already know about you into your Eclipse memory.</Text>
                  <Text style={{ color: t.muted, fontSize: 13, fontWeight: "600", letterSpacing: 1 }}>IMPORT FROM</Text>
                  {SOURCES.map((s) => (
                    <Pressable key={s.id} onPress={() => { setSource(s); setError(""); }} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: t.line, backgroundColor: t.hover }}>
                      <BrandLogo brand={s.brand} size={38} /><Text style={{ flex: 1, color: t.fg, fontSize: 17, fontWeight: "600" }}>{s.name}</Text><ChevronRight size={16} color={t.muted} />
                    </Pressable>
                  ))}
                </>
              ) : (
                <>
                  {!isNotes ? <TypedPrompt source={source} /> : null}
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12 }}>
                    <BrandLogo brand={source.brand} size={46} />
                    <View style={{ width: 54, borderTopWidth: 2, borderStyle: "dashed", borderColor: t.line2 }} />
                    <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: t.bg, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><LogoMark size={30} /></View>
                  </View>
                  <Text style={{ color: t.fg, fontSize: 21, fontWeight: "700", textAlign: "center" }}>{isNotes ? "Paste your notes" : `Import your ${source.name} memory`}</Text>
                  <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22, textAlign: "center" }}>{isNotes ? "One fact per line. Start a line with Style:, Products: and so on to file it under that topic." : `Send the prompt below in ${source.name}, then paste its answer here.`}</Text>
                  {!isNotes ? (
                    <View style={{ gap: 8, borderWidth: 1, borderColor: t.line, borderRadius: 18, padding: 12 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.onAccent, fontSize: 13, fontWeight: "700" }}>1</Text></View>
                        <Text style={{ flex: 1, color: t.fg, fontSize: 15, fontWeight: "600" }}>Copy and paste the prompt in {source.name}</Text>
                        <Pressable onPress={() => void copy()} style={{ flexDirection: "row", alignItems: "center", gap: 5, minHeight: 44, paddingHorizontal: 10 }}>{copied ? <Check size={14} color={t.fg} /> : <Copy size={14} color={t.fg} />}<Text style={{ color: t.fg, fontSize: 14 }}>{copied ? "Copied" : "Copy"}</Text></Pressable>
                      </View>
                      <View style={{ borderRadius: 12, padding: 10, backgroundColor: t.input }}><Text style={{ color: t.muted, fontSize: 13, lineHeight: 19 }}>{PROMPT}</Text></View>
                      {source.url ? <Pressable onPress={() => { void copy(); void Linking.openURL(source.url!); }} style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 }}><Text style={{ color: t.accent, fontSize: 15, fontWeight: "600" }}>Open {source.name}</Text><ExternalLink size={13} color={t.accent} /></Pressable> : null}
                    </View>
                  ) : null}
                  <View style={{ gap: 8, borderWidth: 1, borderColor: t.line, borderRadius: 18, padding: 12 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.onAccent, fontSize: 13, fontWeight: "700" }}>{isNotes ? "1" : "2"}</Text></View>
                      <Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>{isNotes ? "Your notes" : "Paste the answer here"}</Text>
                    </View>
                    <TextInput value={text} onChangeText={setText} multiline accessibilityLabel={isNotes ? "Your notes" : `${source.name}'s answer`} placeholder={"Style: Deep red and charcoal, high contrast\nProducts: Matte blue bottle with a silver cap\nTastes: Never show the product on a white background"} placeholderTextColor={t.placeholder} style={{ minHeight: 120, maxHeight: 220, color: t.fg, fontSize: 16, padding: 12, borderWidth: 1, borderColor: t.line2, borderRadius: 14, backgroundColor: t.input, textAlignVertical: "top" }} />
                    <Text style={{ color: t.muted, fontSize: 14 }}>Lines without a label go under</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                      {TOPICS.map(([id, label]) => <Pressable key={id} onPress={() => setTopic(id)} style={{ paddingHorizontal: 14, height: 40, borderRadius: 999, borderWidth: 1, borderColor: topic === id ? t.accent : t.line2, backgroundColor: t.input, justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 14 }}>{label}</Text></Pressable>)}
                    </ScrollView>
                  </View>
                  {error ? <Text style={{ color: t.danger, fontSize: 14 }}>{error}</Text> : null}
                  <View style={{ alignItems: "flex-end" }}><CnBtn red label={busy ? "Importing…" : "Start import"} disabled={!text.trim() || busy} onPress={() => void run()} /></View>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </ScaleView>
    </Modal>
  );
}
