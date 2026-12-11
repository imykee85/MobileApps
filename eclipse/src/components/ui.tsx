import { pt } from "@/lib/scale";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View, type TextInputProps } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { useTheme } from "@/theme";

export function Screen({ children }: { children: ReactNode }) {
  const t = useTheme();
  return <View style={[s.screen, { backgroundColor: t.bg }]}>{children}</View>;
}
export function Title({ children }: { children: ReactNode }) {
  const t = useTheme();
  return <Text style={[s.title, { color: t.fg }]}>{children}</Text>;
}
export function Body({ children, muted, danger }: { children: ReactNode; muted?: boolean; danger?: boolean }) {
  const t = useTheme();
  return <Text style={[s.body, { color: danger ? t.danger : muted ? t.muted : t.fg2 }]}>{children}</Text>;
}
export function Button({ label, onPress, busy, disabled, secondary }: { label: string; onPress: () => void; busy?: boolean; disabled?: boolean; secondary?: boolean }) {
  const t = useTheme();
  const off = disabled || busy;
  return (
    <Pressable onPress={onPress} disabled={off} style={[s.btn, secondary ? { backgroundColor: t.card, borderWidth: 1, borderColor: t.line2 } : { backgroundColor: t.accent }, off && { opacity: 0.5 }]}>
      {busy ? <ActivityIndicator color={secondary ? t.fg : t.onAccent} /> : <Text style={[s.btnText, { color: secondary ? t.fg : t.onAccent }]}>{label}</Text>}
    </Pressable>
  );
}
// 16 px or bigger, so iOS does not zoom when a text box is tapped.
export function Field(props: TextInputProps) {
  const t = useTheme();
  return <TextInput placeholderTextColor={t.placeholder} autoCapitalize="none" {...props} style={[s.field, { backgroundColor: t.input, borderColor: t.line2, color: t.fg }, props.style]} />;
}

const s = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingTop: 64, gap: 14 },
  title: { fontSize: 28, fontWeight: "700", letterSpacing: -0.4 },
  body: { fontSize: pt(17), lineHeight: pt(22) },
  btn: { minHeight: 50, borderRadius: 999, alignItems: "center", justifyContent: "center", paddingHorizontal: 18 },
  btnText: { fontSize: pt(17), fontWeight: "600" },
  field: { minHeight: 50, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontSize: pt(17) },
});
