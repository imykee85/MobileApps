import { Box, Megaphone, ScanFace, Shuffle, Video, Zap, type LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { View } from "react-native";
import Svg, { G, Path, Rect, Circle, Text as SvgText } from "react-native-svg";
import { siGoogle, siOpenai } from "simple-icons";
import { useTheme } from "@/theme";

// The model logos, copied from the website (create/ModelPicker.tsx `ModelIcon`): the real marks where the website has them, plain one-colour drawings for the rest. All marks belong to their owners.
const LUCIDE: Record<string, LucideIcon> = { Auto: Shuffle, "Eclipse DOP V1": Video, Soul: ScanFace, "Marketing Studio": Megaphone, Luma: Box, Classic: Zap };
const Stroke = ({ c, children }: { c: string; children: ReactNode }) => <G fill="none" stroke={c} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">{children}</G>;
const Letter = ({ c, ch, y = 18, size = 18 }: { c: string; ch: string; y?: number; size?: number }) => <SvgText x={12} y={y} textAnchor="middle" fontSize={size} fontWeight="800" fill={c}>{ch}</SvgText>;
const bars = (c: string) => <G fill={c}><Rect x="3" y="10" width="3" height="8" rx="1.2" /><Rect x="8" y="5" width="3" height="14" rx="1.2" /><Rect x="13" y="8" width="3" height="11" rx="1.2" /><Rect x="18" y="12" width="3" height="6" rx="1.2" /></G>;
const flux = (c: string) => <Stroke c={c}><Path d="M2.5 19L9 6l6.5 13M9.5 19l4-8 4 8" /></Stroke>;
const slash = (c: string) => <Stroke c={c}><Circle cx="12" cy="12" r="8" /><Path d="M7 17.5L17.5 7" /></Stroke>;
const DRAWN: Record<string, (c: string) => ReactNode> = {
  Google: (c) => <Path fill={c} d={siGoogle.path} />,
  GPT: (c) => <Path fill={c} d={siOpenai.path} />,
  Seedream: bars, Bytedance: bars, Flux: flux, "Black Forest Labs": flux, Grok: slash, xAI: slash,
  Mystic: (c) => <Stroke c={c}><Path d="M12 4L21 19H3z" /></Stroke>,
  Ideogram: (c) => <Stroke c={c}><Path d="M3.5 8c3-3 5 3 8.5 0s5 3 8.5 0M3.5 15c3-3 5 3 8.5 0s5 3 8.5 0" /></Stroke>,
  Runway: (c) => <><Stroke c={c}><Rect x="3" y="3" width="18" height="18" rx="5" /></Stroke><Letter c={c} ch="R" y={16.5} size={12} /></>,
  "Z-Image": (c) => <Letter c={c} ch="Z" />, Recraft: (c) => <Letter c={c} ch="R" />, Krea: (c) => <Letter c={c} ch="K" />, Kling: (c) => <Letter c={c} ch="K" />,
  "Happy Horse": (c) => <Letter c={c} ch="H" />, "Cinema Studio": (c) => <Letter c={c} ch="C" />, Genjutsu: (c) => <Letter c={c} ch="G" />,
  MiniMax: (c) => <Letter c={c} ch="M" />, Wan: (c) => <Letter c={c} ch="W" />, Lightricks: (c) => <Letter c={c} ch="L" />,
  Qwen: (c) => <Stroke c={c}><Path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z" /><Path d="M12 8.2l3.9 2.2v4.4L12 17l-3.9-2.2v-4.4z" /></Stroke>,
  PixVerse: (c) => <Stroke c={c}><Path d="M12 3l8 5v8l-8 5-8-5V8z" /></Stroke>,
  Microsoft: (c) => <G fill={c}><Rect x="3.5" y="3.5" width="8" height="8" rx="1" /><Rect x="12.5" y="3.5" width="8" height="8" rx="1" /><Rect x="3.5" y="12.5" width="8" height="8" rx="1" /><Rect x="12.5" y="12.5" width="8" height="8" rx="1" /></G>,
};

export function ModelIcon({ name }: { name: string }) {
  const t = useTheme();
  const L = LUCIDE[name];
  const draw = DRAWN[name];
  return (
    <View style={{ width: 28, height: 28, alignItems: "center", justifyContent: "center" }}>
      {L ? <L size={20} strokeWidth={1.8} color={t.fg} /> : (
        <Svg viewBox="0 0 24 24" width={20} height={20}>{draw ? draw(t.fg) : <Stroke c={t.fg}><Circle cx="12" cy="12" r="8" /></Stroke>}</Svg>
      )}
    </View>
  );
}
