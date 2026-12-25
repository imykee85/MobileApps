import { Grab, SwipeArea, SwipeRoot, SwipeScroll, useSwipeDown } from "@/components/SwipeDown";
// Small shared pieces the screens are built from, in the web app's look (outlined pills, cards, bottom sheets).
import { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Animated, Modal, Pressable, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { Check, X } from "lucide-react-native";
import { Text } from "@/components/AppText";
import { Image } from "expo-image";
import { ScaleView, useKeyboard } from "@/components/ScaleView";
import { useAuthHeaders } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { useTheme } from "@/theme";

export function Chip({ label, icon, active, onPress, disabled, right, style }: { label?: string; icon?: ReactNode; active?: boolean; onPress?: () => void; disabled?: boolean; right?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled || !onPress} style={[s.chip, { borderColor: active ? t.accent : t.line2, backgroundColor: active ? `${t.accent}1f` : "transparent" }, disabled && { opacity: 0.45 }, style]}>
      {icon}
      {label ? <Text style={[s.chipText, { color: active ? t.fg : t.fg2 }]} numberOfLines={1}>{label}</Text> : null}
      {right}
    </Pressable>
  );
}

export function IconButton({ children, onPress, size = 36, filled, label }: { children: ReactNode; onPress?: () => void; size?: number; filled?: boolean; label?: string }) {
  const t = useTheme();
  return <Pressable accessibilityLabel={label} onPress={onPress} style={[s.icon, { width: size, height: size, borderRadius: size / 2, borderColor: t.line2, backgroundColor: filled ? t.accent : "transparent" }]}>{children}</Pressable>;
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const t = useTheme();
  const body = <View style={[s.card, { backgroundColor: t.card, borderColor: t.line }, style]}>{children}</View>;
  return onPress ? <Pressable onPress={onPress}>{body}</Pressable> : body;
}

export function Heading({ children }: { children: ReactNode }) { const t = useTheme(); return <Text style={[s.heading, { color: t.fg }]}>{children}</Text>; }
export function Muted({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) { const t = useTheme(); return <Text style={[{ color: t.muted, fontSize: 15, lineHeight: 21 }, style]}>{children}</Text>; }
export function Label({ children }: { children: ReactNode }) { const t = useTheme(); return <Text style={[s.label, { color: t.muted2 }]}>{children}</Text>; }

export function Empty({ title, body, icon }: { title: string; body?: string; icon?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={[s.empty, { borderColor: t.line, backgroundColor: t.card }]}>
      {icon}
      <Text style={[{ color: t.fg, fontSize: 18, fontWeight: "600", textAlign: "center" }]}>{title}</Text>
      {body ? <Text style={{ color: t.muted, fontSize: 15, textAlign: "center", lineHeight: 21 }}>{body}</Text> : null}
    </View>
  );
}

export function Spinner({ pad = 24 }: { pad?: number }) { const t = useTheme(); return <View style={{ padding: pad, alignItems: "center" }}><ActivityIndicator color={t.accent} /></View>; }

// A bottom sheet over the page (full width, only the top corners round), the same as the phone pop-ups on the web.
function SheetBody({ onClose, title, children, tall, open, lift, min, tool }: { tool?: boolean; min?: `${number}%`; onClose: () => void; title?: string; children: ReactNode; tall?: boolean; open: boolean; lift?: number }) {
  const t = useTheme();
  const kb = useKeyboard(); // a sheet with a text box rises above the keyboard instead of hiding behind it
  const [y] = useState(() => new Animated.Value(40));
  useEffect(() => { if (open) { y.setValue(40); Animated.timing(y, { toValue: 0, duration: 180, useNativeDriver: true }).start(); } }, [open, y]);
  const swipe = useSwipeDown({ open, onClose, own: y });
  return (
    <>
      <Pressable style={s.scrim} onPress={onClose} />
      <Animated.View style={[s.sheet, { backgroundColor: tool ? t.panel : t.card, borderColor: t.line, bottom: kb, transform: [{ translateY: y }], maxHeight: tall ? "92%" : "75%", minHeight: min }]}>
        <SwipeArea swipe={swipe} style={title ? undefined : { height: 44 }}>
          <Grab />
          {title ? <Text style={{ color: t.fg, fontSize: 18, fontWeight: "700", paddingLeft: 18, paddingRight: 64, paddingBottom: 8 }}>{title}</Text> : null}
        </SwipeArea>
        <Pressable accessibilityLabel="Close" onPress={onClose} hitSlop={10} style={{ position: "absolute", top: 12, right: 14, zIndex: 5, width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: t.hover, borderWidth: 1, borderColor: t.line2 }}><X size={17} color={t.fg} /></Pressable>
        <SwipeScroll swipe={swipe} keyboardShouldPersistTaps="handled" style={min ? { flexGrow: 1 } : undefined} contentContainerStyle={{ padding: 18, paddingTop: title ? 6 : 0, gap: 10, paddingBottom: 18 + (lift ?? 0) }}>{children}</SwipeScroll>
      </Animated.View>
    </>
  );
}

export function Sheet({ open, onClose, title, children, tall, lift, min, tool }: { /** A tool panel: the app's cream behind white options. */ tool?: boolean; /** The least height, for a short list that should sit within reach. */ min?: `${number}%`; open: boolean; onClose: () => void; title?: string; children: ReactNode; tall?: boolean; lift?: number }) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <SwipeRoot><ScaleView><SheetBody open={open} onClose={onClose} title={title} tall={tall} lift={lift} min={min} tool={tool}>{children}</SheetBody></ScaleView></SwipeRoot>
    </Modal>
  );
}

export function Row({ label, sub, onPress, selected, right, left }: { label: string; sub?: string; onPress?: () => void; selected?: boolean; right?: ReactNode; left?: ReactNode }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} style={[s.row, { borderColor: selected ? t.accent : t.line, backgroundColor: t.hover }]}>
      {left}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: t.fg, fontSize: 16, fontWeight: "600" }} numberOfLines={1}>{label}</Text>
        {sub ? <Text style={{ color: t.muted, fontSize: 14 }} numberOfLines={2}>{sub}</Text> : null}
      </View>
      {right}
    </Pressable>
  );
}

// A plain list row for pick lists: no card, just the label, an optional small line and a hairline under it.
export function ListRow({ label, sub, onPress, selected, last }: { label: string; sub?: string; onPress?: () => void; selected?: boolean; last?: boolean }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 13, borderBottomWidth: last ? 0 : 1, borderBottomColor: t.line }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: t.fg, fontSize: 16, fontWeight: "600" }} numberOfLines={1}>{label}</Text>
        {sub ? <Text style={{ color: t.muted, fontSize: 14 }} numberOfLines={1}>{sub}</Text> : null}
      </View>
      {selected ? <Check size={16} color={t.fg} /> : null}
    </Pressable>
  );
}

export function Tile({ uri, size, onPress, badge, children, thumb }: { uri?: string | null; size: number; onPress?: () => void; badge?: ReactNode; children?: ReactNode; thumb?: { type: "render" | "upload"; id: string } }) {
  const t = useTheme();
  const headers = useAuthHeaders();
  const [full, setFull] = useState(false);
  return (
    <Pressable onPress={onPress} style={{ width: size, height: size, borderRadius: 12, overflow: "hidden", backgroundColor: t.card, borderWidth: 1, borderColor: t.line }}>
      {uri ? <Image source={thumb && !full ? { uri: `${API_URL}/api/${thumb.type === "render" ? "generations" : "uploads"}/${thumb.id}/thumb`, headers } : { uri }} onError={() => setFull(true)} recyclingKey={thumb?.id} cachePolicy="disk" style={{ width: "100%", height: "100%" }} contentFit="cover" transition={0} /> : <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>{children}</View>}
      {badge}
    </Pressable>
  );
}

const s = StyleSheet.create({
  chip: { minHeight: 36, borderRadius: 18, borderWidth: 1, paddingHorizontal: 13, flexDirection: "row", alignItems: "center", gap: 6 },
  chipText: { fontSize: 14, fontWeight: "500", maxWidth: 200 },
  icon: { borderWidth: 1, alignItems: "center", justifyContent: "center" },
  card: { borderRadius: 18, borderWidth: 1, padding: 16 },
  heading: { fontSize: 26, fontWeight: "700", letterSpacing: -0.4 },
  label: { fontSize: 12, fontWeight: "600", letterSpacing: 1.1, textTransform: "uppercase" },
  empty: { borderWidth: 1, borderRadius: 20, padding: 26, alignItems: "center", gap: 10 },
  scrim: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)" },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderBottomWidth: 0 },
  row: { borderWidth: 1, borderRadius: 14, padding: 13, flexDirection: "row", alignItems: "center", gap: 12 },
});
