import { useRouter, type Href } from "expo-router";
import { ArrowUpRight } from "lucide-react-native";
import { Image } from "expo-image";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { LoopClip } from "@/components/LoopClip";
import { Page } from "@/components/Shell";
import { API_URL } from "@/lib/config";
import { vw } from "@/lib/scale";
import { useTheme } from "@/theme";

// The default Create screen, copied from the web's /project page at its phone layout (create-pick.css): wide picture cards, one per studio.
const STUDIOS: { n: string; name: string; line: string; href: Href; kind: "photo" | "video" | "voice" | "design" }[] = [
  { n: "01", name: "Image Studio", line: "Campaign-grade stills from a single prompt.", href: "/image", kind: "photo" },
  { n: "02", name: "Video Studio", line: "Cinematic clips with motion, sound and story.", href: "/video", kind: "video" },
  { n: "03", name: "Audio Studio", line: "Voices, music and sound, cloned or designed.", href: "/audio", kind: "voice" },
  { n: "04", name: "Design Studio", line: "3D models and motion graphics", href: "/design", kind: "design" },
];

const PAD = 18, GAP = 14;

function Back({ id, stops, cx, cy, rx, ry }: { id: string; stops: [number, string][]; cx: string; cy: string; rx: string; ry: string }) {
  return (
    <Svg width="100%" height="100%" style={{ position: "absolute", left: 0, top: 0 }}>
      <Defs><RadialGradient id={id} cx={cx} cy={cy} rx={rx} ry={ry} gradientUnits="objectBoundingBox">{stops.map(([o, c]) => <Stop key={o} offset={`${o}`} stopColor={c} />)}</RadialGradient></Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

function Stills({ W, H }: { W: number; H: number }) {
  const w = W * 0.22, h = (w * 4) / 3, top = H * 0.06;
  const base = { position: "absolute" as const, top, width: w, height: h, borderRadius: 16, shadowColor: "#000", shadowOpacity: 0.7, shadowRadius: 20, shadowOffset: { width: 0, height: 14 } };
  return (
    <View style={{ position: "absolute", inset: 0 }}>
      <Back id="st" cx="50%" cy="20%" rx="120%" ry="80%" stops={[[0, "#2a1414"], [0.7, "#0b0b0b"]]} />
      <Image source={{ uri: `${API_URL}/carousel/card-11.jpg` }} style={[base, { left: W / 2 - w, transform: [{ rotate: "-8deg" }, { translateY: h * 0.09 }] }]} contentFit="cover" />
      <Image source={{ uri: `${API_URL}/carousel/card-4-poster.jpg` }} style={[base, { left: W / 2, transform: [{ rotate: "8deg" }, { translateY: h * 0.09 }] }]} contentFit="cover" />
      <Image source={{ uri: `${API_URL}/carousel/card-6-poster.jpg` }} style={[base, { left: W / 2 - w / 2, zIndex: 1 }]} contentFit="cover" />
    </View>
  );
}

function Film({ W }: { W: number }) {
  return (
    <View style={{ position: "absolute", inset: 0 }}>
      <LoopClip src="/carousel/card-2.mp4" poster="/carousel/card-2-poster.jpg" anchorY={0.18} overflowPx={(W * 1920) / 1080 - (W * 11) / 16} style={{ position: "absolute", inset: 0 }} />
      <View style={{ position: "absolute", top: 24, left: 24, zIndex: 3, flexDirection: "row", alignItems: "center", gap: 7, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999, backgroundColor: "rgba(0,0,0,.45)" }}>
        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: "#ff2a2a" }} />
        <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700", letterSpacing: 1.54 }}>REC</Text>
      </View>
      <Text style={{ position: "absolute", top: 62, left: 24, zIndex: 3, color: "rgba(255,255,255,.75)", fontSize: 11, fontWeight: "600", letterSpacing: 0.88 }}>00:00:08:14</Text>
      <View style={{ position: "absolute", left: 26, right: 26, bottom: 12, zIndex: 3, height: 2, borderRadius: 2, backgroundColor: "rgba(255,255,255,.2)", overflow: "hidden" }}><View style={{ width: "55%", height: "100%", backgroundColor: "#c00707" }} /></View>
    </View>
  );
}

// The orb breathes (4.5 s) and each waveform bar swells and shrinks (1.1 s, staggered), like the web's cp-breathe and cp-bar.
function Breathe({ style, children }: { style: object; children: React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { const a = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: 2250, easing: Easing.inOut(Easing.ease), useNativeDriver: true }), Animated.timing(v, { toValue: 0, duration: 2250, easing: Easing.inOut(Easing.ease), useNativeDriver: true })])); a.start(); return () => a.stop(); }, [v]);
  return <Animated.View style={[style, { transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }] }]}>{children}</Animated.View>;
}
function Bar({ delay, h }: { delay: number; h: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { const a = Animated.sequence([Animated.delay(delay), Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.ease), useNativeDriver: true }), Animated.timing(v, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.ease), useNativeDriver: true })]))]); a.start(); return () => a.stop(); }, [v, delay]);
  return <Animated.View style={{ width: 3, height: `${h}%`, borderRadius: 3, backgroundColor: "rgba(255,255,255,.85)", opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }), transform: [{ scaleY: v.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] }) }] }} />;
}

function Voice({ W, H }: { W: number; H: number }) {
  const o = W * 0.26;
  return (
    <View style={{ position: "absolute", inset: 0 }}>
      <Back id="vo" cx="50%" cy="32%" rx="90%" ry="60%" stops={[[0, "#3a0505"], [0.45, "#120404"], [0.8, "#070707"]]} />
      <Breathe style={{ position: "absolute", top: H * 0.1, left: W / 2 - o / 2, width: o, height: o, borderRadius: o / 2, shadowColor: "#c00707", shadowOpacity: 0.55, shadowRadius: 30, shadowOffset: { width: 0, height: 0 } }}>
        <Svg width={o} height={o}>
          <Defs><RadialGradient id="orb" cx="35%" cy="30%" r="75%"><Stop offset="0" stopColor="#ff6a5a" /><Stop offset="0.38" stopColor="#c00707" /><Stop offset="0.72" stopColor="#4a0202" /><Stop offset="1" stopColor="#1a0101" /></RadialGradient></Defs>
          <Circle cx={o / 2} cy={o / 2} r={o / 2} fill="url(#orb)" />
        </Svg>
      </Breathe>
      <View style={{ position: "absolute", left: W * 0.26, right: W * 0.26, top: H * 0.5 - 19, height: 38, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        {Array.from({ length: 28 }, (_, i) => <Bar key={i} delay={(i * 137) % 900} h={30 + ((i * 53) % 70)} />)}
      </View>
    </View>
  );
}

// The web's cube: three crossing squares turning once every 14 s with the camera tipped 24 degrees, drawn here by projecting them each frame.
function SpinCube({ cx, cy }: { cx: number; cy: number }) {
  const [deg, setDeg] = useState(32);
  useEffect(() => {
    let raf = 0; const t0 = Date.now();
    const tick = () => { setDeg(((Date.now() - t0) / 14000) * 360); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const S = 45, tilt = (-24 * Math.PI) / 180, th = (deg * Math.PI) / 180;
  const pt = ([x, y, z]: number[]): [number, number] => {
    const x1 = x * Math.cos(th) + z * Math.sin(th), z1 = -x * Math.sin(th) + z * Math.cos(th); // rotateY
    const y2 = y * Math.cos(tilt) - z1 * Math.sin(tilt), z2 = y * Math.sin(tilt) + z1 * Math.cos(tilt); // rotateX
    const k = 700 / (700 - z2);
    return [cx + x1 * k, cy + y2 * k];
  };
  // the three planes of the web's cube: front (z), right (x) and top (y)
  const faces = [
    [[-S, -S, S], [S, -S, S], [S, S, S], [-S, S, S]],
    [[S, -S, -S], [S, -S, S], [S, S, S], [S, S, -S]],
    [[-S, -S, -S], [S, -S, -S], [S, -S, S], [-S, -S, S]],
  ];
  // a polygon with rounded corners (the web's 6 px radius)
  const round = (P: [number, number][], r = 6) => {
    const n = P.length; let d = "";
    for (let i = 0; i < n; i++) {
      const p0 = P[(i + n - 1) % n], p1 = P[i], p2 = P[(i + 1) % n];
      const l1 = Math.hypot(p0[0] - p1[0], p0[1] - p1[1]) || 1, l2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || 1;
      const r1 = Math.min(r, l1 / 2), r2 = Math.min(r, l2 / 2);
      const a1 = [p1[0] + ((p0[0] - p1[0]) / l1) * r1, p1[1] + ((p0[1] - p1[1]) / l1) * r1], a2 = [p1[0] + ((p2[0] - p1[0]) / l2) * r2, p1[1] + ((p2[1] - p1[1]) / l2) * r2];
      d += `${i ? "L" : "M"}${a1[0]} ${a1[1]} Q${p1[0]} ${p1[1]} ${a2[0]} ${a2[1]} `;
    }
    return d + "Z";
  };
  const paths = faces.map((f) => round(f.map(pt)));
  return (
    <>
      <Defs><LinearGradient id="cubeFill" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#fff" stopOpacity={0.14} /><Stop offset="0.6" stopColor="#fff" stopOpacity={0} /></LinearGradient></Defs>
      {paths.map((d, i) => <Path key={`g${i}`} d={d} stroke="rgba(200,206,218,.10)" strokeWidth={14} strokeLinejoin="round" fill="none" />)}
      {paths.map((d, i) => <Path key={`h${i}`} d={d} stroke="rgba(200,206,218,.18)" strokeWidth={7} strokeLinejoin="round" fill="none" />)}
      {paths.map((d, i) => <Path key={i} d={d} stroke="rgba(226,229,236,.95)" strokeWidth={2} strokeLinejoin="round" fill="url(#cubeFill)" />)}
    </>
  );
}

function Design({ W, H }: { W: number; H: number }) {
  return (
    <View style={{ position: "absolute", inset: 0 }}>
      <Back id="de" cx="50%" cy="32%" rx="90%" ry="60%" stops={[[0, "#26272b"], [0.5, "#101113"], [0.85, "#070707"]]} />
      <Svg width="100%" height="100%" style={{ position: "absolute", left: 0, top: 0 }}><SpinCube cx={W / 2} cy={H * 0.4} /></Svg>
    </View>
  );
}

export default function Create() {
  const t = useTheme();
  const router = useRouter();
  const W = vw() - PAD * 2, H = (W * 11) / 16;
  return (
    <Page title="Eclipse Studio" pad={false}>
      <View style={{ paddingHorizontal: PAD, paddingTop: 16, paddingBottom: 12 }}>
        <Text style={{ color: t.fg, fontSize: 36, fontWeight: "700", letterSpacing: -1.44, lineHeight: 37, marginTop: 12 }}>What are we creating?</Text>
        <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24, marginTop: 14 }}>Choose a studio. Everything you make is saved to your gallery.</Text>
        <View style={{ marginTop: 30, gap: GAP }}>
          {STUDIOS.map((c) => (
            <Pressable key={c.n} onPress={() => router.push(c.href)} style={{ width: W, height: H, borderRadius: 24, overflow: "hidden", backgroundColor: "#0b0b0b" }}>
              {c.kind === "photo" ? <Stills W={W} H={H} /> : c.kind === "video" ? <Film W={W} /> : c.kind === "voice" ? <Voice W={W} H={H} /> : <Design W={W} H={H} />}
              <Svg width="100%" height="100%" style={{ position: "absolute", left: 0, top: 0, zIndex: 2 }}>
                <Defs><LinearGradient id={`sh${c.n}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0.38" stopColor="#000" stopOpacity={0} /><Stop offset="0.66" stopColor="#000" stopOpacity={0.55} /><Stop offset="1" stopColor="#000" stopOpacity={0.92} /></LinearGradient></Defs>
                <Rect width="100%" height="100%" fill={`url(#sh${c.n})`} />
              </Svg>
              <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 3, paddingTop: 20, paddingHorizontal: 22, paddingBottom: 22 }}>
                <Text style={{ color: "rgba(255,255,255,.55)", fontSize: 12, fontWeight: "600", letterSpacing: 1.92 }}>{c.n}</Text>
                <Text style={{ color: "#fff", fontSize: 25, fontWeight: "700", letterSpacing: -0.75, lineHeight: 26, marginTop: 10 }}>{c.name}</Text>
                <Text style={{ color: "rgba(255,255,255,.72)", fontSize: 15, lineHeight: 22, marginTop: 8, maxWidth: 260 }}>{c.line}</Text>
              </View>
              <View style={{ position: "absolute", top: 20, right: 20, zIndex: 3, width: 46, height: 46, borderRadius: 23, backgroundColor: "rgba(255,255,255,.14)", alignItems: "center", justifyContent: "center" }}><ArrowUpRight size={20} color="#fff" /></View>
              <View pointerEvents="none" style={{ position: "absolute", inset: 0, zIndex: 4, borderRadius: 24, borderWidth: 1, borderColor: "rgba(255,255,255,.1)" }} />
            </Pressable>
          ))}
        </View>
      </View>
    </Page>
  );
}
