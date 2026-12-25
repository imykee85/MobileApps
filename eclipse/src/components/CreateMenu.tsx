import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { cloneElement, useEffect, useState, type ReactElement } from "react";
import { Animated, Pressable, useWindowDimensions, type GestureResponderEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/AppText";
import { menuGroups } from "@/components/Shell";
import { createHold, menuBox, PAD, ROW, rowAt, useHoldState } from "@/lib/create-hold";
import { useTheme } from "@/theme";

export const hold = createHold({
  open: () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}); },
  tick: () => { Haptics.selectionAsync().catch(() => {}); },
});
/** Where the finger is on the screen (a browser keeps it in the list of touches). */
export const finger = (e: GestureResponderEvent): [number, number] => { const n = e.nativeEvent.pageX === undefined ? e.nativeEvent.touches[0] : e.nativeEvent; return [n.pageX, n.pageY]; };
/** The finger on the Create tab, for the view that receives it. It keeps following the finger over the menu. */
export const holdTouches = {
  onTouchMove: (e: GestureResponderEvent) => hold.move(...finger(e)),
  onTouchEnd: () => hold.up(),
  onTouchCancel: () => hold.lost(),
};

/** The list of studios that a hold on Create opens. Drawn once, over the whole app. It is not a Modal: a Modal is a separate window, and the finger that opened it could not slide onto it. */
export function CreateMenu() {
  const t = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { open, hot } = useHoldState(hold);
  const items = menuGroups("").find((g) => g.title === "Create")?.items ?? [];
  const n = items.length;
  const box = menuBox({ width, height }, insets.bottom, n);
  const [grow] = useState(() => new Animated.Value(0));
  const go = (i: number) => { hold.close(); if (items[i]) router.navigate(items[i].href as never); };
  useEffect(() => { hold.menu((x, y) => rowAt(box, x, y, n), go); });
  useEffect(() => {
    if (!open) { grow.setValue(0); return; }
    Animated.spring(grow, { toValue: 1, useNativeDriver: true, damping: 17, stiffness: 260, mass: 0.8 }).start();
  }, [open, grow]);
  if (!open) return null;
  return (
    <Animated.View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, opacity: grow.interpolate({ inputRange: [0, 0.6], outputRange: [0, 1], extrapolate: "clamp" }) }}>
      <Pressable accessibilityLabel="Close" onPress={() => hold.close()} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)" }} />
      <Animated.View accessibilityRole="menu" style={{ position: "absolute", ...box, padding: PAD - 1, borderRadius: 28, backgroundColor: t.card, borderWidth: 1, borderColor: t.line2, transformOrigin: `${width * 0.375 - box.left}px ${box.height}px`, transform: [{ scale: grow.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }) }] }}>
        {items.map((it, i) => (
          <Pressable key={String(it.href)} accessibilityRole="menuitem" onPress={() => go(i)} style={({ pressed }) => ({ height: ROW, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 14, borderRadius: 20, backgroundColor: pressed || hot === i ? t.active : "transparent" })}>
            {cloneElement(it.icon as ReactElement<{ color?: string }>, { color: t.fg })}
            <Text style={{ color: t.fg, fontSize: 16, fontWeight: "500" }}>{it.label}</Text>
          </Pressable>
        ))}
      </Animated.View>
    </Animated.View>
  );
}
