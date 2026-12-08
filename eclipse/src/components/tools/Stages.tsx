import { useRef, useState } from "react";
import { PanResponder, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, Image as SvgImage, Line, RadialGradient, Rect, Stop } from "react-native-svg";

// The 3D stage of Relight and Change Camera. The web draws it with three.js; here the same scene (picture standing on a floor grid, lamps or cameras on a
// ring round it) is projected by hand and drawn with SVG, so it needs no extra native code. Drag a lamp or camera to move it round the picture.
const W = 300, H = 240, R = 2.2, CY = 0.8, EYE = 7.4, F = 470, CX = W / 2, CYS = H * 0.46;
const rad = (d: number) => (d * Math.PI) / 180;
type P3 = [number, number, number];
const place = (rotate: number, elevation: number): P3 => [-R * Math.sin(rad(rotate)) * Math.cos(rad(elevation)), CY + R * Math.sin(rad(elevation)), R * Math.cos(rad(rotate)) * Math.cos(rad(elevation))];
const proj = ([x, y, z]: P3): [number, number, number] => { const d = EYE - z; const s = F / d; return [CX + x * s, CYS - (y - CY) * s, s]; };

export type StageItem = { rotate: number; elevation: number; color: string };

export function Stage({ uri, items, sel, kind, onSelect, onMove, bg = "#0d0d10" }: { uri: string; items: StageItem[]; sel: number; kind: "light" | "camera"; onSelect: (i: number) => void; onMove: (i: number, rotate: number, elevation: number) => void; bg?: string }) {
  const [box, setBox] = useState({ w: W, h: H });
  const live = useRef({ items, sel, onSelect, onMove, box });
  live.current = { items, sel, onSelect, onMove, box };
  const start = useRef({ rotate: 0, elevation: 0, i: 0 });
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      const c = live.current;
      const tx = e.nativeEvent.locationX, ty = (e.nativeEvent.locationY * H) / c.box.h;
      let best = c.sel, bd = 1e9;
      c.items.forEach((it, i) => { const [px, py] = proj(place(it.rotate, it.elevation)); const d = Math.hypot((tx * W) / c.box.w - px, ty - py); if (d < bd) { bd = d; best = i; } });
      if (bd < 40 && best !== c.sel) c.onSelect(best);
      const it = c.items[bd < 40 ? best : c.sel];
      start.current = { rotate: it.rotate, elevation: it.elevation, i: bd < 40 ? best : c.sel };
    },
    onPanResponderMove: (_e, g) => {
      const s = start.current;
      live.current.onMove(s.i, s.rotate - g.dx * 0.8, Math.max(-90, Math.min(90, s.elevation - g.dy * 0.6)));
    },
  })).current;

  // the floor grid
  const lines: { a: [number, number]; b: [number, number] }[] = [];
  for (let i = -6; i <= 6; i += 0.5) {
    const a1 = proj([i, 0, -6]), b1 = proj([i, 0, 5]), a2 = proj([-6, 0, i]), b2 = proj([6, 0, i]);
    lines.push({ a: [a1[0], a1[1]], b: [b1[0], b1[1]] }, { a: [a2[0], a2[1]], b: [b2[0], b2[1]] });
  }
  const tl = proj([-0.55, 1.45, 0]), br = proj([0.55, 0.15, 0]);
  const ring = proj([0, 0, 0]);
  const ordered = items.map((it, i) => ({ it, i, p: place(it.rotate, it.elevation) }));
  const back = ordered.filter((o) => o.p[2] < 0), front = ordered.filter((o) => o.p[2] >= 0);
  const target = proj([0, CY, 0]);

  const lamp = ({ it, i, p }: (typeof ordered)[number]) => {
    const [x, y, s] = proj(p);
    const on = i === sel;
    const r = (on ? 9 : 7) * Math.min(1.4, s / 120);
    if (kind === "light") {
      return (
        <G key={i}>
          <Line x1={x} y1={y} x2={target[0]} y2={target[1]} stroke={it.color} strokeOpacity={on ? 0.55 : 0.3} strokeWidth={on ? 3 : 2} />
          <Circle cx={x} cy={y} r={r * 2.6} fill="url(#glow)" opacity={0.6} />
          <Circle cx={x} cy={y} r={r} fill={it.color} stroke="#fff" strokeWidth={on ? 2 : 1} />
        </G>
      );
    }
    return (
      <G key={i}>
        <Line x1={x} y1={y} x2={target[0]} y2={target[1]} stroke="#4f6bff" strokeOpacity={on ? 0.7 : 0.35} strokeWidth={2} strokeDasharray="5 4" />
        <Rect x={x - r * 1.5} y={y - r} width={r * 3} height={r * 2} rx={3} fill={on ? "#4f6bff" : "#2f3f9e"} stroke="#fff" strokeWidth={on ? 2 : 1} />
        <Circle cx={x} cy={y} r={r * 0.6} fill="#0d0d10" stroke="#fff" strokeWidth={1} />
      </G>
    );
  };

  return (
    <View onLayout={(e) => setBox({ w: e.nativeEvent.layout.width || W, h: e.nativeEvent.layout.height || H })} {...pan.panHandlers} style={{ width: "100%", aspectRatio: W / H, borderRadius: 16, overflow: "hidden", backgroundColor: bg }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} pointerEvents="none">
        <Defs>
          <RadialGradient id="glow" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#fff" stopOpacity="0.9" /><Stop offset="1" stopColor="#fff" stopOpacity="0" /></RadialGradient>
        </Defs>
        {lines.map((l, i) => <Line key={i} x1={l.a[0]} y1={l.a[1]} x2={l.b[0]} y2={l.b[1]} stroke="#4a5080" strokeOpacity={0.35} strokeWidth={1} />)}
        {kind === "camera" ? <Ellipse cx={ring[0]} cy={ring[1]} rx={R * ring[2]} ry={R * ring[2] * 0.22} fill="none" stroke="#4f6bff" strokeWidth={3} opacity={0.8} /> : null}
        <Ellipse cx={ring[0]} cy={ring[1] + 2} rx={0.6 * ring[2]} ry={0.12 * ring[2]} fill="#000" opacity={0.5} />
        {back.map(lamp)}
        <SvgImage href={{ uri }} x={tl[0]} y={tl[1]} width={br[0] - tl[0]} height={br[1] - tl[1]} preserveAspectRatio="xMidYMid slice" />
        {front.map(lamp)}
      </Svg>
    </View>
  );
}
