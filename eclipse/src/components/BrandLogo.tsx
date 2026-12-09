import { siInstagram, siSlack, siTelegram, siTiktok, siYoutube, type SimpleIcon } from "simple-icons";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";

// The brand tiles of the web's Core home (src/components/connect/brands.tsx): the real mark on the brand colour, from the open Simple Icons set.
const white = "#ffffff";
type Brand = { icon: SimpleIcon; bg: string | [string, string] | [string, string, string]; fg: string };
const BRANDS: Record<string, Brand> = {
  telegram: { icon: siTelegram, bg: ["#37aee2", "#1e96c8"], fg: white },
  slack: { icon: siSlack, bg: white, fg: "#4a154b" },
  youtube: { icon: siYoutube, bg: "#ff0000", fg: white },
  tiktok: { icon: siTiktok, bg: "#000000", fg: white },
  instagram: { icon: siInstagram, bg: ["#f9a03c", "#e1306c", "#7b3fc4"], fg: white },
};

export function BrandLogo({ brand, size = 48 }: { brand: string; size?: number }) {
  const b = BRANDS[brand];
  if (!b) return null;
  const glyph = size * 0.5, off = (size - glyph) / 2;
  const grad = Array.isArray(b.bg);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {grad ? <Defs><LinearGradient id={`g-${brand}`} x1="0" y1={brand === "instagram" ? "1" : "0"} x2={brand === "instagram" ? "1" : "0"} y2={brand === "instagram" ? "0" : "1"}>{(b.bg as string[]).map((c, i, a) => <Stop key={i} offset={i / (a.length - 1)} stopColor={c} />)}</LinearGradient></Defs> : null}
      <Rect width={size} height={size} rx={size * 0.29} fill={grad ? `url(#g-${brand})` : (b.bg as string)} />
      <Rect x={0.5} y={0.5} width={size - 1} height={size - 1} rx={size * 0.29} fill="none" stroke="rgba(128,128,128,0.18)" strokeWidth={1} />
      <Path d={b.icon.path} fill={b.fg} transform={`translate(${off} ${off}) scale(${glyph / 24})`} />
    </Svg>
  );
}
