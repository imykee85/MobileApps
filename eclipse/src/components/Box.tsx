// The prompt box the four studios share (the website's src/components/box/BoxRow.tsx, owner 2026-12-29): one row (+, the model, a few round icons, the settings icon, Atlas) and
// everything else in the menu that grows out of the settings icon. Lists open the phone's own list; what the chosen model cannot do stays in the menu, greyed.
// Every size is the one of Core's message box (PromptDock.tsx).
import { ArrowUp, ChevronDown, ChevronRight, ChevronsUpDown, Minus, MoreHorizontal, Plus } from "lucide-react-native";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Animated, Keyboard, Modal, Platform, Pressable, ScrollView, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import { AgentMenu } from "@/components/AgentMenu";
import { Text, TextInput } from "@/components/AppText";
import { MenuPick } from "@/components/MenuPick";
import { AgentBall } from "@/components/NavIcons";
import { PlusMenu } from "@/components/PlusMenu";
import { ScaleView, useKeyboard } from "@/components/ScaleView";
import type { Source } from "@/lib/device-pick";
import { SCALE, vh, vw } from "@/lib/scale";
import { useTheme } from "@/theme";

const H = 40, ICON = 18;
type Ic = React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

/** The box around the words and the row. */
export function BoxCard({ children }: { children: ReactNode }) {
  const t = useTheme();
  return <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 26, backgroundColor: t.box, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 12, gap: 12 }}>{children}</View>;
}

/** How the words in a box look. */
export const useFieldStyle = () => { const t = useTheme(); return { color: t.fg, fontSize: 15, lineHeight: 22, minHeight: 30, maxHeight: 120, paddingHorizontal: 4, paddingVertical: 4 } as const; };

export const BoxRow = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>{children}</View>;

function useChip(): ViewStyle {
  const t = useTheme();
  return { height: H, borderRadius: H / 2, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, flexDirection: "row", alignItems: "center" };
}

export function SettingsIcon({ color, size = ICON }: { color: string; size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round"><Path d="M3 6h9.5M17.5 6H21M3 12h3.5M11.5 12H21M3 18h9.5M17.5 18H21" /><Circle cx={15} cy={6} r={2.4} /><Circle cx={9} cy={12} r={2.4} /><Circle cx={15} cy={18} r={2.4} /></Svg>;
}

function Face({ icon: Icon, busy, count, dot, red, off, children }: { icon?: Ic; busy?: boolean; count?: number; dot?: boolean; red?: boolean; off?: boolean; children?: ReactNode }) {
  const t = useTheme(), chip = useChip();
  return (
    <View style={[chip, { width: H, justifyContent: "center", opacity: off ? 0.4 : 1 }]}>
      {busy ? <ActivityIndicator size="small" color={t.fg} /> : Icon ? <Icon size={ICON} color={red ? t.danger : t.fg} strokeWidth={1.8} /> : children}
      {dot ? <View style={{ position: "absolute", top: 7, right: 7, width: 7, height: 7, borderRadius: 4, backgroundColor: t.accent }} /> : null}
      {count ? <View style={{ position: "absolute", top: -6, right: -5, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: t.fg, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.bg, fontSize: 11, fontWeight: "600" }}>{count}</Text></View> : null}
    </View>
  );
}

export function BoxIcon({ label, icon, onPress, disabled, ...face }: { label: string; icon: Ic; onPress?: () => void; disabled?: boolean; busy?: boolean; count?: number; dot?: boolean; red?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} hitSlop={2} disabled={disabled} onPress={onPress}><Face icon={icon} off={disabled} {...face} /></Pressable>;
}

/** The + of a box: the phone's photos, camera or files. */
export function BoxPlus({ label, busy, text, disabled, onSelect }: { label: string; busy?: boolean; /** How far the upload is. */ text?: string; disabled?: boolean; onSelect: (s: Source) => void }) {
  const t = useTheme();
  return <PlusMenu onSelect={onSelect} disabled={disabled}><View accessibilityLabel={label}>{busy && text ? <Face off={disabled}><Text style={{ color: t.fg, fontSize: 11, fontWeight: "600" }}>{text}</Text></Face> : <Face icon={Plus} busy={busy} off={disabled} />}</View></PlusMenu>;
}

function Name({ name, icon: Icon, list }: { name: string; icon?: Ic; list?: boolean }) {
  const t = useTheme(), chip = useChip();
  return (
    <View style={[chip, { paddingLeft: 14, paddingRight: 12, gap: 6 }]}>
      {Icon ? <Icon size={16} color={t.fg} strokeWidth={1.8} /> : null}
      <Text numberOfLines={1} style={{ flex: 1, color: t.fg, fontSize: 14, fontWeight: "500" }}>{name}</Text>
      {list === false ? null : <ChevronDown size={15} color={t.muted} />}
    </View>
  );
}

/** The model (or whatever a studio starts from): takes the room that is left, so it never changes size with its name. */
export function BoxModel({ label, name, icon, plain, onPress }: { label: string; name: string; icon?: Ic; plain?: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${name}`} onPress={onPress} style={{ flex: 1, minWidth: 0 }}><Name name={name} icon={icon} list={!plain} /></Pressable>;
}

/** The same place, for a short choice: the phone's own list. */
export function BoxChoice({ label, value, options, onChange }: { label: string; value: string; options: { id: string; label: string }[]; onChange: (v: string) => void }) {
  return <View accessibilityLabel={label} style={{ flex: 1, minWidth: 0 }}><MenuPick options={options} value={value} onChange={onChange}><Name name={options.find((o) => o.id === value)?.label ?? label} /></MenuPick></View>;
}

/** Fills the row when there is nothing to name, so Atlas stays at the end. */
export const BoxGap = () => <View style={{ flex: 1 }} />;

export type CloseMenu = (then?: () => void) => void;
/** An icon whose menu grows out of it. `close(then)` runs `then` once the menu is gone, because the phone cannot open one window while another is closing. */
export function BoxMenu({ label, icon, dot, disabled, children }: { label: string; icon?: Ic; dot?: boolean; disabled?: boolean; children: (close: CloseMenu) => ReactNode }) {
  const t = useTheme(), insets = useSafeAreaInsets(), keyboard = useKeyboard();
  const btn = useRef<React.ComponentRef<typeof View>>(null);
  const [at, setAt] = useState<{ left: number; width: number; bottom: number; mid: number } | null>(null);
  const [grow] = useState(() => new Animated.Value(0));
  const show = () => {
    const place = () => btn.current?.measureInWindow((x, y, w) => {
      const width = Math.min(320, vw() - 16), mid = (x + w / 2) / SCALE;
      const left = Math.max(8, Math.min(mid - width * 0.62, vw() - width - 14));
      setAt({ left, width, bottom: vh() - y / SCALE + 8, mid: mid - left });
    });
    if (Platform.OS !== "web" && Keyboard.isVisible()) { Keyboard.dismiss(); setTimeout(place, 300); } else place(); // the box moves down with the keyboard first
  };
  useEffect(() => { if (at) { grow.setValue(0); Animated.spring(grow, { toValue: 1, useNativeDriver: Platform.OS !== "web", damping: 19, stiffness: 260, mass: 0.8 }).start(); } }, [at, grow]);
  const close: CloseMenu = (then) => { setAt(null); if (then) setTimeout(then, 320); };
  const bottom = at ? Math.max(at.bottom, keyboard ? keyboard + 8 : 0) : 0;
  return (
    <>
      <View ref={btn} collapsable={false}>
        <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: !!at, disabled: !!disabled }} hitSlop={2} disabled={disabled} onPress={show}><Face icon={icon} dot={dot} off={disabled}><SettingsIcon color={t.fg} /></Face></Pressable>
      </View>
      <Modal visible={!!at} transparent animationType="none" onRequestClose={() => close()}>
        <ScaleView>
          <Pressable accessibilityLabel="Close the menu" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }} onPress={() => close()} />
          {at ? (
            <Animated.View accessibilityViewIsModal style={{ position: "absolute", left: at.left, width: at.width, bottom, maxHeight: Math.max(180, vh() - bottom - insets.top / SCALE - 16), borderRadius: 24, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, shadowColor: "#000", shadowOpacity: t.mode === "dark" ? 0.6 : 0.2, shadowRadius: 25, shadowOffset: { width: 0, height: 18 }, opacity: grow.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }), transform: [{ scale: grow.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }], transformOrigin: [at.mid, "100%", 0] }}>
              <ScrollView bounces={false} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingVertical: 6 }}>{children(close)}</ScrollView>
            </Animated.View>
          ) : null}
        </ScaleView>
      </Modal>
    </>
  );
}

type Line = { icon?: Ic; name: string; disabled?: boolean };
const line: ViewStyle = { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 46, paddingHorizontal: 16 };
function Lead({ icon: Icon, name }: Line) {
  const t = useTheme();
  return <>{Icon ? <Icon size={ICON} color={t.muted} strokeWidth={1.8} /> : null}<Text numberOfLines={2} style={{ flex: 1, color: t.fg, fontSize: 15 }}>{name}</Text></>;
}
const press = (t: { active: string }) => ({ pressed }: { pressed: boolean }): StyleProp<ViewStyle> => [line, pressed ? { backgroundColor: t.active } : null];

export function MenuList({ icon, name, disabled, value, options, onChange }: Line & { value: string; options: { id: string; label: string }[]; onChange: (v: string) => void }) {
  const t = useTheme();
  const body = <View style={[line, disabled ? { opacity: 0.38 } : null]}><Lead icon={icon} name={name} /><Text numberOfLines={1} style={{ maxWidth: "55%", color: t.muted, fontSize: 15 }}>{options.find((o) => o.id === value)?.label ?? ""}</Text><ChevronsUpDown size={14} color={t.muted} /></View>;
  return disabled ? body : <View accessibilityLabel={name} style={{ zIndex: 1 }}><MenuPick options={options} value={value} onChange={onChange}>{body}</MenuPick></View>;
}

export function Knob({ on }: { on: boolean }) {
  const t = useTheme();
  return <View style={{ width: 36, height: 22, borderRadius: 11, padding: 2, backgroundColor: on ? t.accent : t.line2, alignItems: on ? "flex-end" : "flex-start" }}><View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: "#fff" }} /></View>;
}

export function MenuSwitch({ icon, name, disabled, on, onChange }: Line & { on: boolean; onChange: (v: boolean) => void }) {
  const t = useTheme();
  return <Pressable accessibilityRole="switch" accessibilityLabel={name} accessibilityState={{ checked: on, disabled: !!disabled }} disabled={disabled} onPress={() => onChange(!on)} style={press(t)}><View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12, opacity: disabled ? 0.38 : 1 }}><Lead icon={icon} name={name} /><Knob on={on} /></View></Pressable>;
}

export function MenuStep({ icon, name, disabled, text, less, more, onLess, onMore }: Line & { text: string; /** Names of the two buttons, and whether each can still be used. */ less: [string, boolean]; more: [string, boolean]; onLess: () => void; onMore: () => void }) {
  const t = useTheme();
  const side = ([label, can]: [string, boolean], Icon: Ic, go: () => void) => <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} disabled={disabled || !can} onPress={go} style={{ width: 34, height: 32, alignItems: "center", justifyContent: "center", opacity: can ? 1 : 0.3 }}><Icon size={14} color={t.fg} /></Pressable>;
  return <View style={[line, disabled ? { opacity: 0.38 } : null]}><Lead icon={icon} name={name} /><View style={{ flexDirection: "row", alignItems: "center", height: 34, borderRadius: 17, borderWidth: 1, borderColor: t.line2 }}>{side(less, Minus, onLess)}<Text style={{ minWidth: 20, textAlign: "center", color: t.fg, fontSize: 15 }}>{text}</Text>{side(more, Plus, onMore)}</View></View>;
}

export function MenuAct({ icon, name, disabled, value, text, arrow, onPress }: Line & { value?: string; /** A line of small words under the name. */ text?: string; arrow?: boolean; onPress?: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={press(t)}>
      <View style={{ flex: 1, paddingVertical: text ? 10 : 0, opacity: disabled ? 0.38 : 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}><Lead icon={icon} name={name} />{value ? <Text numberOfLines={1} style={{ maxWidth: "55%", color: t.muted, fontSize: 15 }}>{value}</Text> : null}{arrow ? <ChevronRight size={15} color={t.muted} /> : null}</View>
        {text ? <Text style={{ color: t.muted, fontSize: 13, marginTop: 2, marginLeft: icon ? ICON + 12 : 0 }}>{text}</Text> : null}
      </View>
    </Pressable>
  );
}

/** What few people need, folded away. */
export function MenuMore({ children }: { children: ReactNode }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  return <><Pressable accessibilityRole="button" accessibilityLabel="Advanced" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={press(t)}><Lead icon={MoreHorizontal} name="Advanced" /><View style={{ transform: [{ rotate: open ? "90deg" : "0deg" }] }}><ChevronRight size={15} color={t.muted} /></View></Pressable>{open ? children : null}</>;
}

export function MenuLine() { const t = useTheme(); return <View style={{ height: 1, marginVertical: 6, marginHorizontal: 16, backgroundColor: t.line }} />; }
export function MenuHead({ children }: { children: string }) { const t = useTheme(); return <Text style={{ color: t.muted, fontSize: 13, paddingHorizontal: 16, paddingTop: 9, paddingBottom: 3 }}>{children}</Text>; }
export const MenuPad = ({ off, children }: { off?: boolean; children: ReactNode }) => <View pointerEvents={off ? "none" : "auto"} style={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 10, opacity: off ? 0.38 : 1 }}>{children}</View>;
/** Small words to put into the text. */
export function MenuWords({ words, onPick }: { words: string[]; onPick: (w: string) => void }) {
  const t = useTheme();
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 10 }}>{words.map((w) => <Pressable key={w} accessibilityRole="button" accessibilityLabel={w} onPress={() => onPick(w)} style={{ minHeight: 36, paddingHorizontal: 13, borderRadius: 18, borderWidth: 1, borderColor: t.line2, justifyContent: "center" }}><Text style={{ color: t.fg, fontSize: 14 }}>{w}</Text></Pressable>)}</View>;
}
export function MenuField({ label, value, onChange, placeholder, bad, number, lines, max, right }: { label: string; value: string; onChange: (v: string) => void; placeholder: string; bad?: boolean; number?: boolean; lines?: boolean; max?: number; right?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingTop: 2, paddingBottom: 10 }}>
      <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={t.placeholder} keyboardType={number ? "number-pad" : "default"} multiline={lines} maxLength={max} style={{ flex: 1, minWidth: 0, minHeight: lines ? 60 : 42, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 21, borderWidth: 1, borderColor: bad ? t.danger : t.line2, color: t.fg, fontSize: 15, textAlignVertical: lines ? "top" : "center" }} />
      {right}
    </View>
  );
}

/** Atlas: his ball chooses who helps, his switch turns the help on and off. */
export function BoxAtlas({ on, onSwitch }: { on: boolean; onSwitch: () => void }) {
  const t = useTheme(), chip = useChip();
  const [open, setOpen] = useState(false);
  return (
    <View style={[chip, { marginLeft: "auto" }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Choose your agent" onPress={() => setOpen(true)} style={{ height: "100%", justifyContent: "center", paddingLeft: 11, paddingRight: 5 }}><AgentBall size={17} color={t.fg} /></Pressable>
      <Pressable accessibilityRole="switch" accessibilityLabel="Agent help on or off" accessibilityState={{ checked: on }} onPress={onSwitch} style={{ height: "100%", justifyContent: "center", paddingLeft: 3, paddingRight: 9 }}><View style={{ width: 34, height: 20, borderRadius: 10, padding: 2, backgroundColor: on ? t.accent : t.line2, alignItems: on ? "flex-end" : "flex-start" }}><View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: "#fff" }} /></View></Pressable>
      <AgentMenu open={open} onClose={() => setOpen(false)} />
    </View>
  );
}

/** Generate, on its own row. `ready` colours it; `disabled` stops the press. */
export function BoxGo({ label, price, ready, busy, disabled, onPress }: { label: string; price?: string | null; ready: boolean; busy?: boolean; disabled?: boolean; onPress: () => void }) {
  const t = useTheme(), ink = ready ? t.onAccent : t.muted;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled || busy} onPress={onPress} style={{ height: 42, borderRadius: 21, backgroundColor: ready ? t.accent : t.line2, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 7 }}>
      {busy ? <ActivityIndicator color={t.onAccent} /> : <><Text style={{ color: ink, fontSize: 15, fontWeight: "600" }}>{label}</Text>{price ? <Text style={{ color: ink, fontSize: 14, fontWeight: "600" }}>◎ {price}</Text> : <ArrowUp size={16} color={ink} />}</>}
    </Pressable>
  );
}
