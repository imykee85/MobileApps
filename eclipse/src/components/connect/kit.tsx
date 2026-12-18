import { useRouter } from "expo-router";
import { Brain, ChevronLeft, MessageSquare, Puzzle, Search, Wrench, X } from "lucide-react-native";
import { type ReactNode } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { BrandLogo } from "@/components/BrandLogo";
import { ScaleView, useKeyboard } from "@/components/ScaleView";
import { useTheme } from "@/theme";

// The shared pieces of the web's Core pages (src/components/connect/connect.css): the header with a back arrow, the row of links between the Core pages, the underline tabs,
// the search row with its two square buttons, the red-on-black section heading, pill buttons and the centred dialog.
export function ConnectHeader({ title, line, back = "/core", badge }: { title: string; line: string; back?: string; badge?: React.ReactNode }) {
  const t = useTheme();
  const router = useRouter();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 6 }}>
      <Pressable accessibilityLabel="Back to Core" onPress={() => router.navigate(back as never)} style={{ width: 40, height: 40, marginLeft: -10, marginTop: -2, alignItems: "center", justifyContent: "center" }}><ChevronLeft size={22} color={t.fg} /></Pressable>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" }}><Text style={{ color: t.fg, fontSize: 26, fontWeight: "700", letterSpacing: -0.8, marginTop: 2 }}>{title}</Text>{badge}</View>
        <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22, marginTop: 8 }}>{line}</Text>
      </View>
    </View>
  );
}

export function SoonTag() {
  const t = useTheme();
  return <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}><Text style={{ color: t.muted, fontSize: 10, fontWeight: "600", letterSpacing: 0.6 }}>SOON</Text></View>;
}

const NAV = [
  { href: "/core", label: "Chat", icon: (c: string) => <MessageSquare size={15} color={c} /> },
  { href: "/skills", label: "Skills", icon: (c: string) => <Puzzle size={15} color={c} /> },
  { href: "/tools", label: "Tools", icon: (c: string) => <Wrench size={15} color={c} /> },
  { href: "/memory", label: "Memory", icon: (c: string) => <Brain size={15} color={c} /> },
  { href: "/connectors", label: "Connectors", icon: () => <View style={{ flexDirection: "row" }}>{["telegram", "slack"].map((b, i) => <View key={b} style={{ marginLeft: i ? -6 : 0, borderRadius: 7 }}><BrandLogo brand={b} size={18} /></View>)}</View> },
] as const;

export function ConnectNav({ current }: { current: string }) {
  const t = useTheme();
  const router = useRouter();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginTop: 18, flexGrow: 0 }}>
      {NAV.map((i) => (
        <Pressable key={i.href} onPress={() => router.navigate(i.href as never)} style={{ flexDirection: "row", alignItems: "center", gap: 7, height: 36, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: i.href === current ? t.line2 : t.line2, backgroundColor: i.href === current ? t.active : "transparent" }}>
          {i.icon(t.fg)}
          <Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>{i.label}</Text>
          {i.href === "/connectors" ? <SoonTag /> : null}
        </Pressable>
      ))}
    </ScrollView>
  );
}

export function UTabs({ tabs, value, onChange }: { tabs: readonly (readonly [string, string])[]; value: string; onChange: (v: string) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: 6, borderBottomWidth: 1, borderBottomColor: t.line }}>
      {tabs.map(([id, label]) => (
        <Pressable key={id} onPress={() => onChange(id)} style={{ paddingVertical: 12, paddingHorizontal: 12 }}>
          <Text style={{ color: value === id ? t.fg : t.muted, fontSize: 16, fontWeight: "500" }}>{label}</Text>
          {value === id ? <View style={{ position: "absolute", left: 0, right: 0, bottom: -1, height: 2, backgroundColor: t.fg }} /> : null}
        </Pressable>
      ))}
    </View>
  );
}

export function FindRow({ value, onChange, buttons }: { value: string; onChange: (v: string) => void; buttons?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
      <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10, height: 48, paddingHorizontal: 16, borderWidth: 1, borderColor: t.line, borderRadius: 999, backgroundColor: t.input }}>
        <Search size={16} color={t.muted2} />
        <TextInput value={value} onChangeText={onChange} placeholder="Search" placeholderTextColor={t.placeholder} style={{ flex: 1, minWidth: 0, color: t.fg, fontSize: 16 }} />
      </View>
      {buttons}
    </View>
  );
}

export function SquareBtn({ children, onPress, label }: { children: ReactNode; onPress: () => void; label: string }) {
  const t = useTheme();
  return <Pressable accessibilityLabel={label} onPress={onPress} style={{ width: 48, height: 48, borderWidth: 1, borderColor: t.line2, borderRadius: 999, alignItems: "center", justifyContent: "center" }}>{children}</Pressable>;
}

export function H2({ icon, children }: { icon?: ReactNode; children: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 34, marginBottom: 16 }}>
      {icon}
      <Text style={{ color: t.fg, fontSize: 22, fontWeight: "700", letterSpacing: -1, textTransform: "uppercase", flexShrink: 1 }}>{children}</Text>
    </View>
  );
}

export function CnBtn({ label, icon, onPress, red, disabled }: { label: string; icon?: ReactNode; onPress: () => void; red?: boolean; disabled?: boolean }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 42, paddingHorizontal: 20, borderRadius: 999, borderWidth: red ? 0 : 1, borderColor: t.line2, backgroundColor: red ? t.accent : "transparent", opacity: disabled ? 0.55 : 1 }}>
      {icon}
      <Text style={{ color: red ? t.onAccent : t.fg, fontSize: 15, fontWeight: "500" }}>{label}</Text>
    </Pressable>
  );
}

export function EmptyCard({ icon, title, body }: { icon: ReactNode; title: string; body: string }) {
  const t = useTheme();
  return (
    <View style={{ alignItems: "center", gap: 10, marginTop: 22, paddingVertical: 64, paddingHorizontal: 24, borderWidth: 1, borderColor: t.line2, borderRadius: 28, backgroundColor: t.card }}>
      {icon}
      <Text style={{ color: t.fg, fontSize: 20, fontWeight: "600", marginTop: 10, textAlign: "center" }}>{title}</Text>
      <Text style={{ color: t.muted, fontSize: 15, textAlign: "center" }}>{body}</Text>
    </View>
  );
}

// The centred dialog (.cn-modal): scrim, a 26-radius card, a heading and one line, then the fields. Rises above the keyboard.
export function CnModal({ open, onClose, title, line, children }: { open: boolean; onClose: () => void; title: string; line?: string; children: ReactNode }) {
  const t = useTheme();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <ScaleView>
        <ModalBody onClose={onClose} title={title} line={line}>{children}</ModalBody>
      </ScaleView>
    </Modal>
  );
  void t;
}
function ModalBody({ onClose, title, line, children }: { onClose: () => void; title: string; line?: string; children: ReactNode }) {
  const t = useTheme();
  const kb = useKeyboard();
  return (
    <>
      <Pressable style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "rgba(0,0,0,0.6)" }} onPress={onClose} />
      <View pointerEvents="box-none" style={{ flex: 1, justifyContent: "center", padding: 18, paddingBottom: 18 + kb }}>
        <View style={{ maxHeight: "90%", borderWidth: 1, borderColor: t.line2, borderRadius: 28, backgroundColor: t.card }}>
          <Pressable accessibilityLabel="Close" onPress={onClose} hitSlop={8} style={{ position: "absolute", top: 16, right: 16, zIndex: 3, width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: t.hover, borderWidth: 1, borderColor: t.line2 }}><X size={17} color={t.fg} /></Pressable>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24 }}>
            <Text style={{ color: t.fg, fontSize: 22, fontWeight: "700", marginBottom: 6, paddingRight: 44 }}>{title}</Text>
            {line ? <Text style={{ color: t.muted, fontSize: 14, lineHeight: 21, marginBottom: 14 }}>{line}</Text> : null}
            {children}
          </ScrollView>
        </View>
      </View>
    </>
  );
}

export function Field({ label, value, onChange, placeholder, multiline, maxLength }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; multiline?: boolean; maxLength?: number }) {
  const t = useTheme();
  return (
    <View style={{ gap: 6, marginBottom: 12 }}>
      <Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={t.placeholder} multiline={multiline} maxLength={maxLength} style={{ paddingVertical: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: t.line2, borderRadius: 14, backgroundColor: t.input, color: t.fg, fontSize: 15, minHeight: multiline ? 150 : undefined, textAlignVertical: multiline ? "top" : "center" }} />
    </View>
  );
}
