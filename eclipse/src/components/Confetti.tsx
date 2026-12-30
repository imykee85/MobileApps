import { useEffect, useState } from "react";
import { Animated, Easing, useWindowDimensions } from "react-native";
import { SCALE } from "@/lib/scale";

// Confetti that rains over the whole screen (the web's launchConfetti): pieces are released from above over about a second and fall with a sway and a turn. Silent.
const COLORS = ["#c00707", "#ff4d4d", "#ffffff", "#ffd166", "#ff8fab", "#f4f1ed"];
const SWAY = Array.from({ length: 13 }, (_, i) => i / 12);

type P = { x: number; y0: number; drift: number; speed: number; s: number; c: string; round: boolean; sway: number; phase: number; born: number; spin: number };

function makePieces(W: number, H: number): P[] {
  const total = Math.round(Math.min(220, Math.max(120, W / 3)));
  return Array.from({ length: total }, () => ({ x: Math.random() * W, y0: 20 + Math.random() * H * 0.4, drift: (Math.random() - 0.5) * 2.2 * 60, speed: 1.8 + Math.random() * 2.6, s: 6 + Math.random() * 7, c: COLORS[Math.floor(Math.random() * COLORS.length)], round: Math.random() < 0.25, sway: 0.6 + Math.random() * 1.4, phase: Math.random() * 6.28, born: Math.random() * 1100, spin: (Math.random() - 0.5) * 18 }));
}

export function Confetti({ onDone, fadeOut }: { onDone?: () => void; fadeOut?: boolean }) {
  const win = useWindowDimensions();
  const W = win.width / SCALE, H = win.height / SCALE; // drawn inside ScaleView
  const [pieces] = useState(() => makePieces(W, H));
  const [vals] = useState(() => pieces.map(() => new Animated.Value(0)));
  const [fade] = useState(() => new Animated.Value(1));
  useEffect(() => {
    const anims = pieces.map((p, i) => Animated.timing(vals[i], { toValue: 1, duration: ((H + p.y0 + 24) / (p.speed * 75)) * 1000, delay: p.born, easing: Easing.linear, useNativeDriver: true }));
    const all = Animated.parallel(anims);
    all.start(({ finished }) => { if (finished) onDone?.(); });
    return () => all.stop();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (fadeOut) Animated.timing(fade, { toValue: 0, duration: 1200, useNativeDriver: true }).start(() => onDone?.()); }, [fadeOut]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Animated.View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: fade }}>
      {pieces.map((p, i) => {
        const v = vals[i];
        return (
          <Animated.View key={i} style={{
            position: "absolute", left: p.x, top: -p.y0 - 24, width: p.s, height: p.round ? p.s : p.s / 2, borderRadius: p.round ? p.s / 2 : 1, backgroundColor: p.c,
            opacity: v.interpolate({ inputRange: [0, 0.82, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, H + p.y0 + 48] }) },
              { translateX: v.interpolate({ inputRange: SWAY, outputRange: SWAY.map((u) => p.drift * u + Math.sin(u * 14 * p.sway + p.phase) * 14) }) },
              { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${p.spin * 360}deg`] }) },
            ],
          }} />
        );
      })}
    </Animated.View>
  );
}
