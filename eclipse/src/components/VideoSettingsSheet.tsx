import { Clapperboard, Sprout, X } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { Sheet } from "@/components/kit";
import { Bar } from "@/components/tools/kit";
import { useTheme } from "@/theme";

// Seed, leave out, multi-shot and prompt strength (website VideoSettingsMenu). Anything the chosen model cannot use is greyed with a line saying so, never hidden.
export function VideoSettingsSheet({ open, onClose, label, seed, seedLocked, onSeedLocked, seedText, onSeedText, seedBad, negMax, negative, onNegative, cfg, creative, onCreative, multiShot, shotsOn, onShots }: {
  open: boolean; onClose: () => void; label: string;
  seed: { min: number; max: number } | null; seedLocked: boolean; onSeedLocked: (v: boolean) => void; seedText: string; onSeedText: (v: string) => void; seedBad: boolean;
  negMax: number | null; negative: string; onNegative: (v: string) => void; cfg: boolean; creative: number | null; onCreative: (v: number) => void;
  multiShot: boolean; shotsOn: boolean; onShots: (on: boolean) => void;
}) {
  const t = useTheme();
  const sw = (on: boolean, off: boolean, set: () => void) => <Pressable disabled={off} onPress={set} style={{ width: 34, height: 20, borderRadius: 10, backgroundColor: on && !off ? t.accent : t.line2, padding: 2, alignItems: on && !off ? "flex-end" : "flex-start", opacity: off ? 0.5 : 1 }}><View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: "#fff" }} /></Pressable>;
  const head = (icon: React.ReactNode, title: string, right?: React.ReactNode) => <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>{icon}<Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>{title}</Text></View>{right}</View>;
  const note = (s: string) => <Text style={{ color: t.muted, fontSize: 13 }}>{s}</Text>;
  return (
    <Sheet open={open} onClose={onClose}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ color: t.fg, fontSize: 18, fontWeight: "700" }}>Settings</Text>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}><X size={18} color={t.fg} /></Pressable>
      </View>
      <View style={{ gap: 6, opacity: seed ? 1 : 0.6 }}>
        {head(<Sprout size={14} color={t.fg} />, "Fixed seed", sw(seedLocked, !seed, () => onSeedLocked(!seedLocked)))}
        {seed && seedLocked ? <TextInput value={seedText} onChangeText={(v) => onSeedText(v.replace(/[^0-9]/g, "").slice(0, 10))} keyboardType="number-pad" placeholder="random" placeholderTextColor={t.placeholder} style={{ color: t.fg, fontSize: 16, borderWidth: 1, borderColor: seedBad ? t.danger : t.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 }} /> : null}
        {note(seed ? "Fix the seed to get a similar result again." : `${label} has no seed.`)}
      </View>
      <View style={{ gap: 6, opacity: negMax != null ? 1 : 0.6 }}>
        {head(null, "Leave out")}
        <TextInput editable={negMax != null} value={negative} onChangeText={onNegative} maxLength={negMax ?? undefined} multiline placeholder="What the video should not show…" placeholderTextColor={t.placeholder} style={{ color: t.fg, fontSize: 16, minHeight: 56, borderWidth: 1, borderColor: t.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, textAlignVertical: "top" }} />
        {negMax == null ? note(`${label} has no negative prompt.`) : null}
      </View>
      <View style={{ gap: 6, opacity: multiShot ? 1 : 0.6 }}>
        {head(<Clapperboard size={14} color={t.fg} />, "Multi-shot", sw(shotsOn, !multiShot, () => onShots(!shotsOn)))}
        {note(multiShot ? "Up to 6 shots in one clip, each with its own description and length." : `${label} has no multi-shot mode.`)}
      </View>
      <View style={{ gap: 6, opacity: cfg ? 1 : 0.6 }}>
        {cfg ? <Bar label="Prompt strength" min={0} max={1} value={creative ?? 0.5} text={creative == null ? "default" : creative.toFixed(2)} onChange={(v) => onCreative(Math.round(v * 20) / 20)} /> : <>{head(null, "Prompt strength")}{note(`${label} has no prompt strength setting.`)}</>}
      </View>
    </Sheet>
  );
}
