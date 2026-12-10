import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { Check, Pause, Play, Plus, Search, X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { Text, TextInput } from "@/components/AppText";
import { Sheet } from "@/components/kit";
import { useTheme } from "@/theme";

// The voice sheet and the little orb every voice has, copied from the website: a search box and a list of voice cards (orb, name, a line of facts, a play button that
// plays the voice's own sample), the chosen one with a check. The orb's colour comes from the voice's id, so a voice always looks the same, in Eclipse's warm colours.
export type VoiceOpt = { voiceId: string; name: string; accent?: string; gender?: string; age?: string; descriptive?: string; previewUrl?: string; own?: boolean };
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export const factsOf = (v: VoiceOpt) => [v.accent, v.gender, v.age, v.descriptive].filter(Boolean).join(" · ");

export function VoiceOrb({ id, size = 40, ring }: { id: string; size?: number; ring?: boolean }) {
  const t = useTheme();
  const h = hash(id), hue = (325 + (h % 75)) % 360, shift = 14 + ((h >> 17) % 22);
  const gid = `vo-${h}`;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: ring ? 2 : 0, borderColor: t.accent, padding: ring ? 2 : 0 }}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id={gid} cx="32%" cy="28%" r="80%">
            <Stop offset="0" stopColor={`hsl(${hue}, 95%, 80%)`} /><Stop offset="0.45" stopColor={`hsl(${hue}, 78%, 52%)`} /><Stop offset="1" stopColor={`hsl(${(hue + shift) % 360}, 80%, 34%)`} />
          </RadialGradient>
        </Defs>
        <Circle cx="50" cy="50" r="50" fill={`url(#${gid})`} />
      </Svg>
    </View>
  );
}

export function VoiceSheet({ open, onClose, voices, selected, onPick, onNew }: { open: boolean; onClose: () => void; voices: VoiceOpt[]; selected?: string; onPick: (v: VoiceOpt) => void; onNew?: () => void }) {
  const t = useTheme();
  const [q, setQ] = useState("");
  const [playing, setPlaying] = useState<string | null>(null);
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  useEffect(() => { if (playing && !status.playing && status.didJustFinish) setPlaying(null); }, [status.playing, status.didJustFinish, playing]);
  useEffect(() => { if (!open) { player.pause(); setPlaying(null); } }, [open, player]);
  const term = q.trim().toLowerCase();
  const list = useMemo(() => (term ? voices.filter((v) => `${v.name} ${factsOf(v)}`.toLowerCase().includes(term)) : voices), [voices, term]);
  function preview(v: VoiceOpt) {
    if (!v.previewUrl) return;
    if (playing === v.voiceId) { player.pause(); setPlaying(null); return; }
    player.replace({ uri: v.previewUrl });
    player.play();
    setPlaying(v.voiceId);
  }
  return (
    <Sheet open={open} onClose={onClose} tall>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ color: t.fg, fontSize: 18, fontWeight: "700" }}>Voices</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {onNew ? <Pressable onPress={onNew} style={{ flexDirection: "row", alignItems: "center", gap: 4, height: 32, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}><Plus size={15} color={t.fg} /><Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>New voice</Text></Pressable> : null}
          <Pressable accessibilityLabel="Close" onPress={onClose} style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}><X size={18} color={t.fg} /></Pressable>
        </View>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 42, paddingHorizontal: 12, borderRadius: 21, borderWidth: 1, borderColor: t.line, backgroundColor: t.input }}>
        <Search size={16} color={t.muted} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search by name, accent or style" placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 16 }} />
      </View>
      {!voices.length ? <Text style={{ color: t.muted, fontSize: 15 }}>No voices found.</Text> : null}
      {list.map((v) => {
        const on = selected === v.voiceId;
        return (
          <View key={v.voiceId} style={{ flexDirection: "row", alignItems: "center", gap: 10, borderWidth: on ? 2 : 1, borderColor: on ? t.accent : t.line, borderRadius: 16, padding: 10 }}>
            <Pressable onPress={() => { player.pause(); setPlaying(null); onPick(v); onClose(); }} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12 }}>
              <VoiceOrb id={v.voiceId} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.fg, fontSize: 16, fontWeight: "600" }} numberOfLines={1}>{v.name}</Text>
                {factsOf(v) ? <Text style={{ color: t.muted, fontSize: 13 }} numberOfLines={2}>{factsOf(v)}</Text> : null}
              </View>
              {on ? <Check size={16} color={t.accent} /> : null}
            </Pressable>
            <Pressable accessibilityLabel={playing === v.voiceId ? `Stop ${v.name}` : `Hear ${v.name}`} disabled={!v.previewUrl} onPress={() => preview(v)} style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center", opacity: v.previewUrl ? 1 : 0.35 }}>
              {playing === v.voiceId ? <Pause size={14} color={t.fg} /> : <Play size={14} color={t.fg} />}
            </Pressable>
          </View>
        );
      })}
    </Sheet>
  );
}
