import { useEffect, useMemo, useState } from "react";
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from "react-native-svg";
import { useTheme } from "@/theme";

// The stage, copied from the website (Stage.tsx + look.ts): the voice's orb in the middle of a ring of bars. Idle it breathes, while a take is being made a wave runs round it, and
// while a take plays the bars move and a red ring shows how far it has played.
const N = 72;
export function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function bars(seed: string, n = 56): number[] {
  let x = hash(seed) || 1;
  const rnd = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 1000) / 1000; };
  const raw = Array.from({ length: n }, (_, i) => 0.35 + 0.65 * Math.abs(Math.sin(i * 0.42 + rnd() * 0.8)) * (0.55 + rnd() * 0.45));
  return raw.map((v, i) => Math.max(0.15, Math.min(1, (v + (raw[i - 1] ?? v) + (raw[i + 1] ?? v)) / 3)));
}

export function AudioStage({ seed, mode, progress, size = 245 }: { seed: string; mode: "idle" | "making" | "playing"; progress: number; size?: number }) {
  const t = useTheme();
  const base = useMemo(() => bars(seed, N), [seed]);
  const [tick, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick((x) => x + 1), 50); return () => clearInterval(id); }, []);
  const time = tick * 50;
  const h = seed === "eclipse" ? 0 : hash(seed);
  const hue = seed === "eclipse" ? 356 : (325 + (h % 75)) % 360, shift = 14 + ((h >> 17) % 22);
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
  return (
    <Svg width={size} height={size} viewBox="0 0 260 260">
      <Defs>
        <RadialGradient id={`so-${h}`} cx="32%" cy="28%" r="80%">
          <Stop offset="0" stopColor={`hsl(${hue}, 95%, 82%)`} /><Stop offset="0.42" stopColor={`hsl(${hue}, 78%, 52%)`} /><Stop offset="1" stopColor={`hsl(${(hue + shift) % 360}, 80%, 30%)`} />
        </RadialGradient>
      </Defs>
      <Circle cx="130" cy="130" r="127" fill="none" stroke={t.line2} strokeWidth={1} />
      {mode === "playing" ? <Circle cx="130" cy="130" r="127" fill="none" stroke={t.accent} strokeWidth={2} strokeDasharray={`${C}`} strokeDashoffset={C * (1 - progress)} transform="rotate(-90 130 130)" /> : null}
      <Path d={d} stroke={t.line2} strokeWidth={2} strokeLinecap="round" />
      <Circle cx="130" cy="130" r="72" fill={`url(#so-${h})`} />
    </Svg>
  );
}
