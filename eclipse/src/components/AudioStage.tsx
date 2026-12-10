import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, View } from "react-native";
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from "react-native-svg";
import { useTheme } from "@/theme";

// The stage, copied from the website (Stage.tsx + look.ts + voice.css): the voice's orb in the middle of a ring of bars. Idle the orb breathes (5 s) and the bars ripple; while a take is being made
// the orb pulses (1.3 s) and a red wave runs round the ring; while a take plays the orb turns (9 s), the bars move in red and a red ring shows how far it has played.
const N = 72;
export function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function bars(seed: string, n = 56): number[] {
  let x = hash(seed) || 1;
  const rnd = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 1000) / 1000; };
  const raw = Array.from({ length: n }, (_, i) => 0.35 + 0.65 * Math.abs(Math.sin(i * 0.42 + rnd() * 0.8)) * (0.55 + rnd() * 0.45));
  return raw.map((v, i) => Math.max(0.15, Math.min(1, (v + (raw[i - 1] ?? v) + (raw[i + 1] ?? v)) / 3)));
}
const rgb = (hex: string): [number, number, number] => { const h = hex.replace("#", ""); const f = h.length === 3 ? h.split("").map((c) => c + c).join("") : h; return [parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16)]; };
const mix = (a: string, b: string, k: number) => { const x = rgb(a), y = rgb(b); return `rgb(${Math.round(x[0] * k + y[0] * (1 - k))},${Math.round(x[1] * k + y[1] * (1 - k))},${Math.round(x[2] * k + y[2] * (1 - k))})`; };

// RN has no conic gradient: the orb's colours (the web's conic-gradient from the voice's spin angle) are drawn as thin wedges.
function hsl(h: number, s: number, l: number) { return `hsl(${((h % 360) + 360) % 360}, ${s}%, ${l}%)`; }
function wedges(hue: number, shift: number) {
  const stops: [number, number, number][] = [[hue, 78, 52], [hue + shift, 80, 46], [hue - shift, 70, 34], [hue, 78, 52]];
  const W = 72, out: { d: string; c: string }[] = [];
  for (let i = 0; i < W; i++) {
    const p = (i + 0.5) / W * 3, k = Math.min(2, Math.floor(p)), f = p - k;
    const a = stops[k], b = stops[k + 1];
    const c = hsl(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f);
    const a0 = (i / W) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1.2) / W) * Math.PI * 2 - Math.PI / 2;
    out.push({ c, d: `M0 0L${(Math.cos(a0) * 100).toFixed(2)} ${(Math.sin(a0) * 100).toFixed(2)}L${(Math.cos(a1) * 100).toFixed(2)} ${(Math.sin(a1) * 100).toFixed(2)}Z` });
  }
  return out;
}

export function AudioStage({ seed, mode, progress, size = 245 }: { seed: string; mode: "idle" | "making" | "playing"; progress: number; size?: number }) {
  const t = useTheme();
  const base = useMemo(() => bars(seed, N), [seed]);
  const [tick, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick((x) => x + 1), 50); return () => clearInterval(id); }, []);
  const time = tick * 50;
  const h = seed === "eclipse" ? 0 : hash(seed);
  const hue = seed === "eclipse" ? 356 : (325 + (h % 75)) % 360, spin = (h >> 9) % 360, shift = 14 + ((h >> 17) % 22);
  const wd = useMemo(() => wedges(hue, shift), [hue, shift]);

  // the web's CSS animations: vc-breathe (idle), vc-pulse (making), vc-turn (playing)
  const scale = useRef(new Animated.Value(1)).current;
  const turn = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    scale.setValue(1);
    let a: Animated.CompositeAnimation | null = null;
    if (mode === "idle") a = Animated.loop(Animated.sequence([Animated.timing(scale, { toValue: 1.03, duration: 2500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }), Animated.timing(scale, { toValue: 1, duration: 2500, easing: Easing.inOut(Easing.ease), useNativeDriver: true })]));
    else if (mode === "making") a = Animated.loop(Animated.sequence([Animated.timing(scale, { toValue: 0.94, duration: 650, easing: Easing.inOut(Easing.ease), useNativeDriver: true }), Animated.timing(scale, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.ease), useNativeDriver: true })]));
    a?.start();
    return () => a?.stop();
  }, [mode, scale]);
  useEffect(() => {
    if (mode !== "playing") return;
    turn.setValue(0);
    const a = Animated.loop(Animated.timing(turn, { toValue: 1, duration: 9000, easing: Easing.linear, useNativeDriver: true }));
    a.start();
    return () => a.stop();
  }, [mode, turn]);

  const barColor = mode === "playing" ? mix(t.accent, t.fg, 0.75) : mode === "making" ? `rgba(${rgb(t.accent).join(",")},0.64)` : t.mode === "dark" ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)";
  let d = "";
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 - Math.PI / 2, b = base[i];
    let len: number;
    if (mode === "playing") len = 4 + b * 22 * (0.45 + 0.55 * Math.abs(Math.sin(time / 170 + i * 0.9) * Math.cos(time / 410 + i * 0.37)));
    else if (mode === "making") len = 3 + 16 * Math.max(0, Math.sin(time / 260 - i * 0.35)) ** 3;
    else len = 3 + 2.5 * (1 + Math.sin(time / 900 + i * 0.5)) * b;
    const r0 = 104, r1 = r0 + len;
    d += `M${(130 + Math.cos(a) * r0).toFixed(1)} ${(130 + Math.sin(a) * r0).toFixed(1)}L${(130 + Math.cos(a) * r1).toFixed(1)} ${(130 + Math.sin(a) * r1).toFixed(1)}`;
  }
  const C = 2 * Math.PI * 127;
  const orb = size * 0.56;
  const rot = turn.interpolate({ inputRange: [0, 1], outputRange: [`${spin}deg`, `${spin + 360}deg`] });
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 260 260" style={{ position: "absolute" }}>
        <Circle cx="130" cy="130" r="127" fill="none" stroke={t.line} strokeWidth={1.2} />
        {mode === "playing" ? <Circle cx="130" cy="130" r="127" fill="none" stroke={t.accent} strokeWidth={2.4} strokeLinecap="round" strokeDasharray={`${C}`} strokeDashoffset={C * (1 - progress)} transform="rotate(-90 130 130)" /> : null}
        <Path d={d} stroke={barColor} strokeWidth={2.6} strokeLinecap="round" />
      </Svg>
      <Animated.View style={{ position: "absolute", left: size * 0.22, top: size * 0.22, width: orb, height: orb, borderRadius: orb / 2, overflow: "hidden", transform: [{ scale }, { rotate: mode === "playing" ? rot : `${spin}deg` }], shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 26, shadowOffset: { width: 0, height: 14 } }}>
        <Svg width={orb} height={orb} viewBox="-100 -100 200 200">
          {wd.map((w, i) => <Path key={i} d={w.d} fill={w.c} stroke={w.c} strokeWidth={0.6} />)}
          <Defs>
            <RadialGradient id={`hi-${h}`} cx="-36" cy="-44" r="198" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={`hsl(${hue}, 95%, 82%)`} stopOpacity={0.95} /><Stop offset="0.42" stopColor={`hsl(${hue}, 95%, 82%)`} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id={`sh-${h}`} cx="0" cy="-30" r="150" gradientUnits="userSpaceOnUse">
              <Stop offset="0.55" stopColor="#000" stopOpacity={0} /><Stop offset="1" stopColor="#000" stopOpacity={0.32} />
            </RadialGradient>
          </Defs>
          <Circle cx="0" cy="0" r="100" fill={`url(#sh-${h})`} />
          <Circle cx="0" cy="0" r="100" fill={`url(#hi-${h})`} />
        </Svg>
      </Animated.View>
    </View>
  );
}
