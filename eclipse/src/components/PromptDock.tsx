import { ArrowUp, Send } from "lucide-react-native";
import { type ReactNode } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { useTheme } from "@/theme";

/** A round 40 px button inside a prompt box (the web's plus, link, microphone and ingredients buttons). */
export function RoundBtn({ label, onPress, children, on }: { label: string; onPress?: () => void; children: ReactNode; on?: boolean }) {
  const t = useTheme();
  return <Pressable accessibilityLabel={label} onPress={onPress} style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: on ? t.accent : t.line2, alignItems: "center", justifyContent: "center" }}>{children}</Pressable>;
}

/** The "Atlas" chip and its on/off switch, the same pair every prompt box carries. */
export function AtlasPair({ on, onChip, onSwitch }: { on: boolean; onChip: () => void; onSwitch: () => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Pressable onPress={onChip} style={{ height: 38, borderRadius: 19, borderWidth: 1, borderColor: t.line2, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 7 }}>
        <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: t.fg }} /><Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>Atlas</Text>
      </Pressable>
      <Pressable accessibilityLabel="Atlas on or off" onPress={onSwitch} style={{ width: 38, height: 22, borderRadius: 11, backgroundColor: on ? t.accent : t.line2, padding: 2, alignItems: on ? "flex-end" : "flex-start" }}><View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: "#fff" }} /></Pressable>
    </View>
  );
}

/** The docked prompt box of Treatment, Prompts and Core, laid out like the web's: a text area on top, round tool buttons under it on the left, the send circle on the right. */
export function PromptDock({ text, onText, placeholder, onSend, busy, error, tools, above, plane }: { text: string; onText: (v: string) => void; placeholder: string; onSend: () => void; busy?: boolean; error?: string; tools?: ReactNode; above?: ReactNode; plane?: boolean }) {
  const t = useTheme();
  const can = !busy && !!text.trim();
  return (
    <View style={{ paddingHorizontal: 18, paddingTop: 4, paddingBottom: 10, backgroundColor: t.bg, gap: 8 }}>
      {error ? <Text style={{ color: t.danger, fontSize: 14 }}>{error}</Text> : null}
      {above}
      <View style={{ gap: 8, paddingTop: 14, paddingRight: 14, paddingBottom: 12, paddingLeft: 18, borderWidth: 1, borderColor: t.line2, borderRadius: 24, backgroundColor: t.input }}>
        <TextInput value={text} onChangeText={onText} multiline placeholder={placeholder} placeholderTextColor={t.placeholder} style={{ color: t.fg, fontSize: 15, lineHeight: 22, paddingVertical: 4, minHeight: 34, maxHeight: 120 }} />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }}>{tools}</View>
          <Pressable accessibilityLabel="Send" onPress={onSend} disabled={!can} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: can ? t.accent : t.disabled, alignItems: "center", justifyContent: "center" }}>
            {busy ? <ActivityIndicator color={t.onAccent} /> : plane ? <Send size={18} color={can ? t.onAccent : t.muted2} /> : <ArrowUp size={20} color={can ? t.onAccent : t.muted2} />}
          </Pressable>
        </View>
      </View>
    </View>
  );
}
