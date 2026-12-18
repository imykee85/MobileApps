import { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, RadialGradient, Stop } from "react-native-svg";
import { useTheme } from "@/theme";
import { lastTouchAt, onTouchPoint } from "@/lib/atlas/look";

// Atlas, the 3D ball of the web (AgentWidget + create.css .aw-*): a round body with a soft highlight (light ball in the dark app, dark ball in the light app), two upright pill eyes set
// slightly round the front, a ground shadow, floating (3.4 s), blinking (5 s), glancing around; he sways while he works, nods on Apply and spins when you tap him.
// Sizes follow the web's 64 px box (ball 56, eyes 8 x 17 after the half-scale), scaled to `size`.
export function AtlasBot({ size = 32, thinking = false, nod = 0, spinOnTap = true }: { size?: number; thinking?: boolean; nod?: number; spinOnTap?: boolean }) {
  const t = useTheme();
  const k = size / 64;
  const float = useRef(new Animated.Value(0)).current;
  const blink = useRef(new Animated.Value(1)).current;
  const gx = useRef(new Animated.Value(0)).current;
  const gy = useRef(new Animated.Value(0)).current;
  const sway = useRef(new Animated.Value(0)).current;
  const box = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const dip = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const f = Animated.loop(Animated.sequence([Animated.timing(float, { toValue: 1, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }), Animated.timing(float, { toValue: 0, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: true })]));
    f.start();
    let alive = true;
    const loop = () => {
      if (!alive) return;
      setTimeout(() => {
        if (!alive) return;
        Animated.sequence([Animated.timing(blink, { toValue: 0.08, duration: 90, useNativeDriver: true }), Animated.timing(blink, { toValue: 1, duration: 120, useNativeDriver: true })]).start();
        if (Date.now() - lastTouchAt > 2500) Animated.parallel([Animated.timing(gx, { toValue: (Math.random() - 0.5) * 2, duration: 300, useNativeDriver: true }), Animated.timing(gy, { toValue: (Math.random() - 0.5) * 1.2, duration: 300, useNativeDriver: true })]).start();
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
  const doSpin = () => { spin.setValue(0); Animated.timing(spin, { toValue: 1, duration: 1000, easing: Easing.bezier(0.3, 0.1, 0.2, 1), useNativeDriver: true }).start(); };

  // the eyes follow the finger: turn towards wherever the screen was last touched
  useEffect(() => onTouchPoint((px, py) => {
    box.current?.measureInWindow((x: number, y: number, w: number, h: number) => {
      if (!w) return;
      const dx = px - (x + w / 2), dy = py - (y + h / 2);
      const nx = Math.max(-1, Math.min(1, dx / 160)), ny = Math.max(-1, Math.min(1, dy / 160));
      Animated.parallel([Animated.timing(gx, { toValue: nx, duration: 120, useNativeDriver: true }), Animated.timing(gy, { toValue: ny * 0.6, duration: 120, useNativeDriver: true })]).start();
    });
  }), [gx, gy]);
  const dark = t.mode === "dark"; // dark app: light ball; light app: dark ball (as the web)
  const stops = dark ? [["0", "#ffffff"], ["0.38", "#e9e9e9"], ["0.78", "#b9b9b9"], ["1", "#8e8e8e"]] : [["0", "#5a5a5e"], ["0.4", "#2b2b2e"], ["0.8", "#131315"], ["1", "#060607"]];
  const eye = dark ? "#0d0d0e" : "#f6f3ee";
  const ew = 8 * k, eh = 17 * k;
  return (
    <Pressable ref={box} onPress={spinOnTap ? doSpin : undefined} accessibilityLabel="Atlas" style={{ width: size, height: size }}>
      {/* a soft ground shadow that narrows and fades as he floats up (the web's .aw-ground) */}
      <Animated.View style={{ position: "absolute", left: 6 * k, right: 6 * k, bottom: -13 * k, height: 18 * k, opacity: float.interpolate({ inputRange: [0, 1], outputRange: [0.95, 0.55] }), transform: [{ scaleX: float.interpolate({ inputRange: [0, 1], outputRange: [1, 0.78] }) }] }}>
        <Svg width="100%" height="100%" viewBox="0 0 52 18" preserveAspectRatio="none">
          <Defs><RadialGradient id="aground" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#000" stopOpacity={dark ? 0.55 : 0.4} /><Stop offset="0.6" stopColor="#000" stopOpacity={dark ? 0.22 : 0.16} /><Stop offset="1" stopColor="#000" stopOpacity={0} /></RadialGradient></Defs>
          <Ellipse cx="26" cy="9" rx="26" ry="9" fill="url(#aground)" />
        </Svg>
      </Animated.View>
      <Animated.View style={{ width: size, height: size, transform: [{ perspective: 360 }, { translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -5 * k] }) }, { translateY: dip.interpolate({ inputRange: [0, 1], outputRange: [0, size * 0.12] }) }, { rotate: sway.interpolate({ inputRange: [-1, 1], outputRange: ["-10deg", "10deg"] }) }, { rotateY: spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }}>
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs><RadialGradient id="aball" cx="34%" cy="28%" r="75%">{stops.map(([o, c]) => <Stop key={o} offset={o} stopColor={c} />)}</RadialGradient></Defs>
          <Defs>
            <RadialGradient id="ashade" cx="34%" cy="28%" r="80%"><Stop offset="0" stopColor="#000" stopOpacity={0} /><Stop offset="0.5" stopColor="#000" stopOpacity={0} /><Stop offset="0.82" stopColor="#000" stopOpacity={dark ? 0.22 : 0.4} /><Stop offset="1" stopColor="#000" stopOpacity={dark ? 0.42 : 0.62} /></RadialGradient>
            <RadialGradient id="aspec" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#fff" stopOpacity={dark ? 0.9 : 0.35} /><Stop offset="1" stopColor="#fff" stopOpacity={0} /></RadialGradient>
            <RadialGradient id="arim" cx="72%" cy="80%" r="45%"><Stop offset="0" stopColor="#fff" stopOpacity={dark ? 0.18 : 0.16} /><Stop offset="1" stopColor="#fff" stopOpacity={0} /></RadialGradient>
          </Defs>
          <Circle cx="32" cy="32" r="28" fill="url(#aball)" />
          <Circle cx="32" cy="32" r="28" fill="url(#ashade)" />
          <Circle cx="32" cy="32" r="28" fill="url(#arim)" />
          <Ellipse cx="21" cy="17" rx="8.5" ry="5.2" fill="url(#aspec)" transform="rotate(-32 21 17)" />
          <Circle cx="32" cy="32" r="27.6" fill="none" stroke="rgba(0,0,0,.2)" strokeWidth={0.8} />
        </Svg>
        {/* the eyes sit ON the sphere (the web puts them 28 px out and turns the sphere towards the finger): each moves along the curve and narrows as it turns away */}
        <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: size / 2 - eh / 2, height: eh, transform: [{ translateY: gy.interpolate({ inputRange: [-1, 1], outputRange: [-5 * k, 5 * k] }) }, { scaleY: blink }] }}>
          {[-1, 1].map((side) => {
            const at = (yaw: number) => ((side * 17 + 10 + yaw) * Math.PI) / 180; // the web's resting look is 10 degrees to the right
            const ins = [-1, -0.5, 0, 0.5, 1];
            const x = gx.interpolate({ inputRange: ins, outputRange: ins.map((i) => 28 * k * Math.sin(at(i * 26))) });
            const sx = gx.interpolate({ inputRange: ins, outputRange: ins.map((i) => Math.max(0.3, Math.cos(at(i * 26)))) });
            return <Animated.View key={side} style={{ position: "absolute", left: size / 2 - ew / 2, width: ew, height: eh, borderRadius: ew / 2 + 1, backgroundColor: eye, opacity: gx.interpolate({ inputRange: ins, outputRange: ins.map((i) => (Math.cos(at(i * 26)) > 0.25 ? 1 : 0.2)) }), transform: [{ translateX: x }, { scaleX: sx }] }} />;
          })}
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}
