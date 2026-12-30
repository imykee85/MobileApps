import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { startTransition, useEffect, useRef, useState, type ReactNode } from "react";
import { Platform, Pressable, ScrollView, View, type StyleProp, type ViewStyle } from "react-native";
import { GestureDetector, GestureHandlerRootView, usePanGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from "react-native-reanimated";
import { Text } from "@/components/AppText";
import { nearestSlot, slotAt, type Slot } from "@/lib/glass-tabs";
import { useTheme } from "@/theme";

// The app's one bar of choices (Projects and Bin, the Library's row, the Settings row...). The grey pill slides to the new choice; while it moves it turns into the phone's clear glass,
// lifts out of the bar and makes the words under it a little bigger. A finger can also drag it along the bar. On iPhones without the glass (before iOS 26) the pill only slides.
const glass = Platform.OS === "ios" && isLiquidGlassAvailable();
const LIFT = 5; // how far the glass stands out of the bar, above and below
const SPRING = { damping: 20, stiffness: 210, mass: 0.9 };

export type GlassItem<T extends string> = { id: T; label?: string; icon?: (color: string) => ReactNode; name?: string };
type Props<T extends string> = {
  items: readonly GlassItem<T>[]; value: T; onChange: (id: T) => void;
  /** Share the bar's width equally; without it each choice is as wide as its words, and grows when there is room (`grow`). */
  equal?: boolean; grow?: boolean;
  height?: number; padX?: number; size?: number; style?: StyleProp<ViewStyle>;
};

function Item({ children, slot, x, w, lift }: { children: ReactNode; slot?: Slot; x: SharedValue<number>; w: SharedValue<number>; lift: SharedValue<number> }) {
  const mid = slot ? slot.x + slot.w / 2 : -999, wide = slot?.w ?? 1;
  const zoom = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.13 * lift.value * Math.max(0, 1 - Math.abs(x.value + w.value / 2 - mid) / wide) }] }));
  return <Animated.View style={[{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 }, glass ? zoom : null]}>{children}</Animated.View>;
}

export function GlassTabs<T extends string>({ items, value, onChange, equal = false, grow = false, height = 38, padX = 16, size = 14, style }: Props<T>) {
  const t = useTheme();
  const still = useReducedMotion();
  const [slots, setSlots] = useState<Record<string, Slot>>({});
  const [box, setBox] = useState(0);
  const [row, setRow] = useState(0);
  const [up, setUp] = useState(false); // the glass is out
  const x = useSharedValue(0), w = useSharedValue(0), lift = useSharedValue(0), pull = useSharedValue(0);
  const aim = useRef<T | null>(null); // the choice the pill sits on, or is on its way to
  const down = useRef<ReturnType<typeof setTimeout> | null>(null);
  const drag = useRef<number | null>(null);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => () => { if (down.current) clearTimeout(down.current); }, []);

  const list = items.map((i) => slots[i.id]);
  const ready = list.length > 0 && list.every(Boolean);
  const over = row > box + 1; // more choices than fit: the bar scrolls, and a finger moves the bar, not the glass

  const raise = () => { if (down.current) clearTimeout(down.current); down.current = null; if (glass && !still) { setUp(true); lift.set(withTiming(1, { duration: 130 })); } };
  const lower = (after: number) => { if (down.current) clearTimeout(down.current); down.current = setTimeout(() => { setUp(false); lift.set(withTiming(0, { duration: 220 })); }, after); };
  const go = (id: T) => {
    const s = slots[id];
    if (!s) return;
    aim.current = id;
    if (still) { x.set(s.x); w.set(s.w); return; }
    raise();
    x.set(withSpring(s.x, SPRING)); w.set(withSpring(s.w, SPRING));
    pull.set(withSequence(withTiming(1, { duration: 110 }), withDelay(60, withSpring(0, { damping: 11, stiffness: 190 }))));
    lower(330);
  };
  const pick = (id: T) => { go(id); if (id !== value) startTransition(() => onChange(id)); };

  // The choice changed from elsewhere (Atlas, a link), or the words changed width.
  const key = ready ? items.map((i) => `${i.id}:${Math.round(slots[i.id].x)}:${Math.round(slots[i.id].w)}`).join() : "";
  const placed = useRef("");
  useEffect(() => {
    if (!key || drag.current !== null) return;
    const s = slots[value];
    if (!s) return;
    if (placed.current !== key) { placed.current = key; aim.current = value; x.set(s.x); w.set(s.w); }
    else if (aim.current !== value) go(value);
    if (over) scroller.current?.scrollTo({ x: Math.max(0, s.x + s.w / 2 - box / 2), animated: true });
  }, [key, value, over]); // eslint-disable-line react-hooks/exhaustive-deps

  const pan = usePanGesture({
    enabled: ready && !over && items.length > 1, runOnJS: true, disableReanimated: true,
    activeOffsetX: [-6, 6], failOffsetY: [-12, 12],
    onActivate: (e) => { drag.current = e.x; raise(); },
    onUpdate: (e) => { if (drag.current === null) return; const s = slotAt(list as Slot[], e.x); x.set(withTiming(s.x, { duration: 60 })); w.set(withTiming(s.w, { duration: 60 })); },
    onDeactivate: (e) => {
      if (drag.current === null) return;
      drag.current = null;
      const i = e.canceled ? -1 : nearestSlot(list, e.x);
      if (i >= 0) pick(items[i].id); else go(value);
    },
    onFinalize: () => { if (drag.current !== null) { drag.current = null; go(value); } }, // the phone took the touch away
  });

  const pill = useAnimatedStyle(() => ({ left: x.value, width: w.value, opacity: glass ? 1 - lift.value : 1 }));
  const lens = useAnimatedStyle(() => { const wide = LIFT * lift.value + 7 * pull.value; return { left: x.value - wide, width: w.value + wide * 2, top: 4 - LIFT * lift.value + 2 * pull.value, bottom: 4 - LIFT * lift.value + 2 * pull.value }; });

  return (
    <GestureHandlerRootView style={[{ borderWidth: 1, borderColor: t.line2, borderRadius: 999, backgroundColor: t.input, overflow: over ? "hidden" : "visible" }, equal || grow ? null : { alignSelf: "flex-start" }, style]}>
      <GestureDetector gesture={pan}>
        <View collapsable={false} onLayout={(e) => setBox(e.nativeEvent.layout.width)}>
          <ScrollView ref={scroller} horizontal scrollEnabled={over} showsHorizontalScrollIndicator={false} style={{ overflow: over ? "hidden" : "visible", flexGrow: 0 }} contentContainerStyle={equal || grow ? { flexGrow: 1 } : null}>
            <View accessibilityRole="tablist" onLayout={(e) => setRow(e.nativeEvent.layout.width)} style={{ flexDirection: "row", padding: 4, gap: 2, flexGrow: 1 }}>
              {ready ? <Animated.View pointerEvents="none" style={[{ position: "absolute", top: 4, bottom: 4, borderRadius: 999, backgroundColor: t.active }, pill]} /> : null}
              {/* The glass lies under the words. Over them it blurred them away and looked like a grey patch (seen on the owner's phone, build 45). */}
              {glass && ready ? (
                <Animated.View pointerEvents="none" style={[{ position: "absolute" }, lens]}>
                  <GlassView colorScheme={t.mode} glassEffectStyle={{ style: up ? "clear" : "none", animate: true, animationDuration: up ? 0.12 : 0.25 }} style={{ flex: 1, borderRadius: height / 2 + LIFT }} />
                </Animated.View>
              ) : null}
              {items.map((i) => {
                const on = i.id === value;
                const color = on ? t.fg : t.muted;
                return (
                  <Pressable key={i.id} accessibilityRole="tab" accessibilityLabel={i.name ?? i.label} accessibilityState={{ selected: on }} hitSlop={{ top: 5, bottom: 5 }} onPress={() => pick(i.id)}
                    onLayout={(e) => { const l = e.nativeEvent.layout; setSlots((c) => (c[i.id]?.x === l.x && c[i.id]?.w === l.width ? c : { ...c, [i.id]: { x: l.x, w: l.width } })); }}
                    style={[{ height, paddingHorizontal: padX, alignItems: "center", justifyContent: "center" }, equal ? { flex: 1 } : grow ? { flexGrow: 1 } : null]}>
                    <Item slot={slots[i.id]} x={x} w={w} lift={lift}>
                      {i.icon?.(color)}
                      {i.label ? <Text numberOfLines={1} style={{ color, fontSize: size, fontWeight: "500" }}>{i.label}</Text> : null}
                    </Item>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}
