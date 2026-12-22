import CoinIcon from "@/components/CoinIcon";
import { ArrowUp, Check, ChevronDown, X } from "lucide-react-native";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Animated, Modal, PanResponder, Pressable, ScrollView, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { Image } from "expo-image";
import { router } from "expo-router";
import { MenuPick } from "@/components/MenuPick";
import { ScaleView } from "@/components/ScaleView";
import { creditsText } from "@/lib/image-start";
import { useTheme } from "@/theme";

// The pieces every picture-tool panel is built from, copied from the web's .cr-var dialog: a bottom sheet with a head (thumbnail, title, subtitle, close),
// small capital labels, pill grids, filled slider bars, select chips, a note field and the wide Generate button.

// A picture inside a sheet (the Relight and Change Camera 3D views) asks the sheet to stop scrolling while a finger drags it, so the drag moves the light or camera.
export const ScrollLock = createContext<(on: boolean) => void>(() => {});

// Relight and Change Camera use the website's smaller controls (.cr-light in create.css): lower bars, chips and pills with tighter gaps.
const Tight = createContext(false);

export function ToolSheet({ open, onClose, title, subtitle, thumb, tight = false, manual, children }: { tight?: boolean; manual?: string; open: boolean; onClose: () => void; title: string; subtitle?: string; thumb?: string; children: ReactNode }) {
  const t = useTheme();
  const [y] = useState(() => new Animated.Value(40));
  const [locked, setLocked] = useState(false);
  useEffect(() => { if (open) { y.setValue(40); Animated.timing(y, { toValue: 0, duration: 180, useNativeDriver: true }).start(); } }, [open, y]);
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <ScaleView>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)" }} onPress={onClose} />
        <Animated.View style={{ position: "absolute", left: 0, right: 0, bottom: 0, maxHeight: "92%", backgroundColor: t.card, borderTopLeftRadius: 22, borderTopRightRadius: 22, transform: [{ translateY: y }] }}>
          <Tight.Provider value={tight}><ScrollLock.Provider value={setLocked}>
          <ScrollView scrollEnabled={!locked} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 34, gap: tight ? 8 : 10 }} showsVerticalScrollIndicator={false}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              {thumb ? <Image source={{ uri: thumb }} style={{ width: 48, height: 48, borderRadius: 10 }} contentFit="cover" /> : null}
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.fg, fontSize: 17, fontWeight: "600" }}>{title}</Text>
                {subtitle ? <Text style={{ color: t.muted, fontSize: 13, marginTop: 2 }}>{subtitle}</Text> : null}
              </View>
              {manual ? <Pressable accessibilityLabel="Open the manual for this screen" hitSlop={8} onPress={() => { onClose(); router.push({ pathname: "/manual", params: { id: manual } }); }} style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center", opacity: 0.8, marginRight: 8 }}><Text style={{ color: t.fg, fontSize: 13, fontWeight: "600" }}>?</Text></Pressable> : null}
              <Pressable accessibilityLabel="Close" onPress={onClose} style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: t.line, alignItems: "center", justifyContent: "center" }}><X size={18} color={t.fg} /></Pressable>
            </View>
            {children}
          </ScrollView>
          </ScrollLock.Provider></Tight.Provider>
        </Animated.View>
      </ScaleView>
    </Modal>
  );
}

export function Label({ children }: { children: string }) {
  const t = useTheme(), tight = useContext(Tight);
  return <Text style={{ color: t.muted, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", marginTop: tight ? 0 : 4 }}>{children}</Text>;
}

/** A grid of pills (Quick select, Version): `cols` per row, the chosen one has the accent outline. */
export function Pills({ items, cols = 3, isOn, onPick }: { items: { id: string; label: string }[]; cols?: number; isOn: (id: string) => boolean; onPick: (id: string) => void }) {
  const t = useTheme(), tight = useContext(Tight);
  const [w, setW] = useState(0);
  // the website's grid: equal columns, and a short last row keeps their width
  const cell = tight && w ? { width: Math.floor((w - 6 * (cols - 1)) / cols), paddingVertical: 5 } : null;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: "row", flexWrap: "wrap", gap: tight ? 6 : 8 }}>
      {items.map((it) => {
        const on = isOn(it.id);
        return (
          <Pressable key={it.id} onPress={() => onPick(it.id)} style={{ width: `${100 / cols - 2.2}%`, flexGrow: 1, paddingVertical: 11, borderRadius: 999, borderWidth: 1, borderColor: on ? t.accent : t.line, backgroundColor: t.input, alignItems: "center", ...(on ? { borderWidth: 2 } : {}), ...(cell ? { ...cell, flexGrow: 0, ...(on ? { paddingVertical: 4 } : {}) } : {}) }}>
            <Text style={{ color: t.fg, fontSize: tight ? 12 : 15 }} numberOfLines={1}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A slider drawn as a filled bar: its name on the left, its value on the right, a red line at the value. Drag across it. */
export function Bar({ label, min, max, value, text, unit = "", onChange }: { label: string; min: number; max: number; value: number; text?: string; unit?: string; onChange: (v: number) => void }) {
  const t = useTheme(), tight = useContext(Tight);
  const w = useRef(1);
  const cur = useRef({ min, max, onChange });
  cur.current = { min, max, onChange };
  const at = (x: number) => { const c = cur.current; const f = Math.max(0, Math.min(1, x / w.current)); c.onChange(Math.round(c.min + f * (c.max - c.min))); };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => at(e.nativeEvent.locationX), onPanResponderMove: (e) => at(e.nativeEvent.locationX),
  })).current;
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <View onLayout={(e) => { w.current = e.nativeEvent.layout.width || 1; }} {...pan.panHandlers} style={{ height: tight ? 28 : 46, borderRadius: tight ? 8 : 999, backgroundColor: t.input, overflow: "hidden", flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: tight ? 10 : 14 }}>
      <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${pct}%`, backgroundColor: t.accent, opacity: 0.22 }} />
      <View pointerEvents="none" style={{ position: "absolute", top: 0, bottom: 0, left: `${pct}%`, width: 2, marginLeft: -1, backgroundColor: t.accent }} />
      <Text pointerEvents="none" style={{ color: t.fg, fontSize: tight ? 12 : 15, fontWeight: "500" }}>{label}</Text>
      <Text pointerEvents="none" style={{ color: t.fg, fontSize: tight ? 12 : 15, opacity: 0.75 }}>{text ?? `${value}${unit && ` ${unit}`}`}</Text>
    </View>
  );
}

/** The select chip (icon, value, chevron): tap to choose from a short list. */
export function SelectChip({ icon, value, options, onChange, label, flex = true }: { icon: ReactNode; value: string; options: { id: string; label: string }[]; onChange: (id: string) => void; label: string; flex?: boolean }) {
  const t = useTheme(), tight = useContext(Tight);
  const [open, setOpen] = useState(false);
  const cur = options.find((o) => o.id === value);
  // the website's <select>: a tap opens the phone's own list
  if (tight) return (
    <MenuPick options={options} value={value} onChange={onChange} style={{ flex: flex ? 1 : undefined, minWidth: flex ? undefined : 96 }}>
      <View accessible accessibilityRole="button" accessibilityLabel={label} style={{ height: 32, borderRadius: 8, backgroundColor: t.input, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 10 }}>{icon}<Text style={{ color: t.fg, fontSize: 13, fontWeight: "500" }}>{cur?.label ?? value}</Text></View>
    </MenuPick>
  );
  return (
    <View style={{ flex: flex ? 1 : undefined, minWidth: flex ? undefined : 96 }}>
      <Pressable accessibilityLabel={label} onPress={() => setOpen((v) => !v)} style={{ height: 46, borderRadius: 999, backgroundColor: t.input, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12 }}>
        {icon}
        <Text style={{ color: t.fg, fontSize: 15, fontWeight: "500", flex: 1 }}>{cur?.label ?? value}</Text>
        <ChevronDown size={14} color={t.muted} />
      </Pressable>
      {open ? (
        <View style={{ marginTop: 4, borderRadius: 12, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, overflow: "hidden" }}>
          {options.map((o) => (
            <Pressable key={o.id} onPress={() => { onChange(o.id); setOpen(false); }} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingVertical: 11 }}>
              <Text style={{ color: t.fg, fontSize: 15 }}>{o.label}</Text>
              {o.id === value ? <Check size={14} color={t.accent} /> : null}
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function NoteField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const t = useTheme();
  return <TextInput value={value} onChangeText={onChange} multiline placeholder={placeholder} placeholderTextColor={t.placeholder} style={{ backgroundColor: t.input, color: t.fg, borderWidth: 1, borderColor: t.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, minHeight: 44 }} />;
}

export function ErrText({ children }: { children: string }) {
  const t = useTheme();
  return children ? <Text style={{ color: t.danger, fontSize: 14 }}>{children}</Text> : null;
}

/** The wide red Generate pill with the price (or Free, or an arrow). */
export function GenBtn({ label = "Generate", busyLabel = "Generating", price, free, busy, disabled, onPress }: { label?: string; busyLabel?: string; price?: number | null; free?: boolean; busy?: boolean; disabled?: boolean; onPress: () => void }) {
  const t = useTheme(), tight = useContext(Tight);
  const cost = tight ? { paddingLeft: 10, borderLeftWidth: 1, borderLeftColor: "rgba(255,255,255,0.4)" } : null;
  const off = busy || disabled;
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityLabel={busy ? busyLabel : label} style={{ height: tight ? 44 : 48, borderRadius: 999, backgroundColor: t.accent, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, opacity: off ? 0.6 : 1 }}>
      {busy ? <><ActivityIndicator color={t.onAccent} /><Text style={{ color: t.onAccent, fontSize: 16, fontWeight: "500" }}>{busyLabel}</Text></> : (
        <>
          <Text style={{ color: t.onAccent, fontSize: 16, fontWeight: "500" }}>{label}</Text>
          {free ? <View style={cost}><Text style={{ color: t.onAccent, fontSize: 15 }}>Free</Text></View>
            : price != null ? <View style={{ flexDirection: "row", alignItems: "center", gap: 4, ...cost }}><CoinIcon size={14} color={t.onAccent} /><Text style={{ color: t.onAccent, fontSize: 15, fontWeight: tight ? "600" : "400" }}>{creditsText(price)}</Text></View>
            : <ArrowUp size={16} color={t.onAccent} />}
        </>
      )}
    </Pressable>
  );
}
