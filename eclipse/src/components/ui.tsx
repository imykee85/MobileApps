import { pt } from "@/lib/scale";
import { createContext, useContext, type ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View, type TextInputProps } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { useTheme } from "@/theme";

/** True inside the sign-in card (AuthShell): fields, buttons and small text then take the website's login sizes (app/landing.css, .auth-card). */
export const AuthLook = createContext(false);
export const useAuthLook = () => useContext(AuthLook);
const FONTS = { 400: "Inter_400Regular", 500: "Inter_500Medium", 600: "Inter_600SemiBold", 700: "Inter_700Bold" } as const;
/** A website text size exactly. Naming the font keeps AppText from snapping it to an Apple size. */
export const web = (size: number, weight: keyof typeof FONTS = 400, line = Math.round(size * 1.4)) => ({ fontFamily: FONTS[weight], fontSize: size, lineHeight: line });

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
  const auth = useAuthLook();
  return <Text style={[s.body, auth && web(13), auth && { textAlign: "center" as const }, { color: danger ? t.danger : muted ? t.muted : t.fg2 }]}>{children}</Text>;
}
export function Button({ label, onPress, busy, disabled, secondary }: { label: string; onPress: () => void; busy?: boolean; disabled?: boolean; secondary?: boolean }) {
  const t = useTheme();
  const off = disabled || busy;
  const auth = useAuthLook();
  return (
    <Pressable onPress={onPress} disabled={off} style={[s.btn, auth && { minHeight: 46 }, secondary ? { backgroundColor: t.card, borderWidth: 1, borderColor: t.line2 } : { backgroundColor: t.accent }, off && { opacity: 0.5 }]}>
      {busy ? <ActivityIndicator color={secondary ? t.fg : t.onAccent} /> : <Text style={[s.btnText, auth && web(15, 500), { color: secondary ? t.fg : t.onAccent }]}>{label}</Text>}
    </Pressable>
  );
}
// 16 px or bigger, so iOS does not zoom when a text box is tapped.
export function Field(props: TextInputProps) {
  const t = useTheme();
  const auth = useAuthLook();
  return <TextInput placeholderTextColor={t.placeholder} autoCapitalize="none" {...props} style={[s.field, auth && { minHeight: 48, borderRadius: 12, fontSize: 15 }, { backgroundColor: t.input, borderColor: t.line2, color: t.fg }, props.style]} />;
}

const s = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingTop: 64, gap: 14 },
  title: { fontSize: 28, fontWeight: "700", letterSpacing: -0.4 },
  body: { fontSize: pt(13), lineHeight: pt(18) },
  btn: { minHeight: 50, borderRadius: 999, alignItems: "center", justifyContent: "center", paddingHorizontal: 18 },
  btnText: { fontSize: pt(13), fontWeight: "600" },
  field: { minHeight: 50, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontSize: pt(13) },
});
