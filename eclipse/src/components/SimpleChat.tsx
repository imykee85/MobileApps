import * as Clipboard from "expo-clipboard";
import { ArrowUp } from "lucide-react-native";
import { useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { Muted } from "@/components/kit";
import { errText } from "@/lib/api";
import { useTheme } from "@/theme";

export type Msg = { role: "user" | "assistant"; text: string };

// A plain message list with a docked box. `ask` returns the answer for the whole conversation so far.
export function useSimpleChat(ask: (history: Msg[]) => Promise<string>) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const send = async (text: string) => {
    if (busy || !text.trim()) return;
    const next = [...msgs, { role: "user" as const, text: text.trim() }];
    setMsgs(next); setBusy(true); setError("");
    try { const a = await ask(next); setMsgs([...next, { role: "assistant", text: a }]); } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  };
  return { msgs, busy, error, send, reset: () => { setMsgs([]); setError(""); } };
}

export function ChatBody({ msgs, busy, empty }: { msgs: Msg[]; busy: boolean; empty?: ReactNode }) {
  const t = useTheme();
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  return (
    <ScrollView ref={ref} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 16, flexGrow: 1 }} onContentSizeChange={() => ref.current?.scrollToEnd({ animated: true })} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      {!msgs.length ? empty : msgs.map((m, i) => m.role === "user" ? (
        <View key={i} style={{ alignSelf: "flex-end", maxWidth: "86%", backgroundColor: t.card, borderRadius: 18, padding: 12, borderWidth: 1, borderColor: t.line }}><Text style={{ color: t.fg, fontSize: 16 }} selectable>{m.text}</Text></View>
      ) : (
        <View key={i} style={{ gap: 8 }}><Text style={{ color: t.fg, fontSize: 16, lineHeight: 23 }} selectable>{m.text}</Text><Pressable onPress={() => Clipboard.setStringAsync(m.text)}><Text style={{ color: t.muted2, fontSize: 13 }}>Copy</Text></Pressable></View>
      ))}
      {busy ? <ActivityIndicator color={t.accent} style={{ alignSelf: "flex-start" }} /> : null}
    </ScrollView>
  );
}

export function ChatBox({ onSend, busy, placeholder, error, top }: { onSend: (t: string) => void; busy: boolean; placeholder: string; error?: string; top?: ReactNode }) {
  const t = useTheme();
  const [text, setText] = useState("");
  const go = () => { const m = text.trim(); if (m) { setText(""); onSend(m); } };
  return (
    <View style={{ padding: 12, gap: 8, borderTopWidth: 1, borderTopColor: t.line, backgroundColor: t.bg }}>
      {error ? <Text style={{ color: t.danger, fontSize: 14 }}>{error}</Text> : null}
      {top}
      <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 22, backgroundColor: t.input, padding: 10, flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
        <TextInput value={text} onChangeText={setText} multiline placeholder={placeholder} placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 16, maxHeight: 110, minHeight: 36 }} />
        <Pressable onPress={go} disabled={busy || !text.trim()} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", opacity: busy || !text.trim() ? 0.5 : 1 }}><ArrowUp size={20} color={t.onAccent} /></Pressable>
      </View>
    </View>
  );
}
