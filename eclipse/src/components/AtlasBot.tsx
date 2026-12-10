import { useEffect, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import { useTheme } from "@/theme";

// Atlas as a little character, like the web's 3D ball: a round body with two eyes that glance around and blink, floating gently. While he works he sways;
// when you press Apply he nods. Drawn with plain views and the Animated API (no images).
export function AtlasBot({ size = 32, thinking = false, nod = 0 }: { size?: number; thinking?: boolean; nod?: number }) {
  const t = useTheme();
  const float = useRef(new Animated.Value(0)).current;
  const blink = useRef(new Animated.Value(1)).current;
  const gx = useRef(new Animated.Value(0)).current;
  const gy = useRef(new Animated.Value(0)).current;
  const sway = useRef(new Animated.Value(0)).current;
  const dip = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const f = Animated.loop(Animated.sequence([Animated.timing(float, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }), Animated.timing(float, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true })]));
    f.start();
    let alive = true;
    const loop = () => {
      if (!alive) return;
      setTimeout(() => {
        if (!alive) return;
        Animated.sequence([Animated.timing(blink, { toValue: 0.1, duration: 90, useNativeDriver: true }), Animated.timing(blink, { toValue: 1, duration: 120, useNativeDriver: true })]).start();
        Animated.parallel([Animated.timing(gx, { toValue: (Math.random() - 0.5) * 2, duration: 300, useNativeDriver: true }), Animated.timing(gy, { toValue: (Math.random() - 0.5) * 1.2, duration: 300, useNativeDriver: true })]).start();
        loop();
      }, 1800 + Math.random() * 2200);
    };
    loop();
    return () => { alive = false; f.stop(); };
  }, [float, blink, gx, gy]);
  useEffect(() => {
    if (!thinking) { sway.setValue(0); return; }
    const l = Animated.loop(Animated.sequence([Animated.timing(sway, { toValue: 1, duration: 500, useNativeDriver: true }), Animated.timing(sway, { toValue: -1, duration: 1000, useNativeDriver: true }), Animated.timing(sway, { toValue: 0, duration: 500, useNativeDriver: true })]));
    l.start();
    return () => l.stop();
  }, [thinking, sway]);
  useEffect(() => { if (!nod) return; Animated.sequence([Animated.timing(dip, { toValue: 1, duration: 160, useNativeDriver: true }), Animated.timing(dip, { toValue: 0, duration: 260, useNativeDriver: true })]).start(); }, [nod, dip]);
  const ey = size * 0.3, ew = size * 0.13;
  return (
    <Animated.View style={{ width: size, height: size, transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.07] }) }, { translateY: dip.interpolate({ inputRange: [0, 1], outputRange: [0, size * 0.12] }) }, { rotate: sway.interpolate({ inputRange: [-1, 1], outputRange: ["-10deg", "10deg"] }) }] }}>
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.fg, overflow: "hidden" }}>
        <View style={{ position: "absolute", left: size * 0.12, top: size * 0.08, width: size * 0.34, height: size * 0.22, borderRadius: size, backgroundColor: "rgba(255,255,255,0.35)" }} />
      </View>
      <Animated.View style={{ position: "absolute", left: 0, right: 0, top: size * 0.34, flexDirection: "row", justifyContent: "center", gap: size * 0.2, transform: [{ translateX: gx.interpolate({ inputRange: [-1, 1], outputRange: [-size * 0.07, size * 0.07] }) }, { translateY: gy.interpolate({ inputRange: [-1, 1], outputRange: [-size * 0.04, size * 0.04] }) }, { scaleY: blink }] }}>
        <View style={{ width: ew, height: ey, borderRadius: ew / 2, backgroundColor: t.bg }} />
        <View style={{ width: ew, height: ey, borderRadius: ew / 2, backgroundColor: t.bg }} />
      </Animated.View>
    </Animated.View>
  );
}
