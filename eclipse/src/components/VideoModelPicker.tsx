import { Check, ChevronDown, Search } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Icon } from "@/components/ModelPicker";
import { Sheet } from "@/components/kit";
import { VIDEO_MODELS, type VideoModel } from "@/lib/video-models";
import { useTheme } from "@/theme";

// The video model sheet, the same design as Image Studio's: a search box, Popular, then All models by maker (each maker folds open to its models).
const POPULAR = ["kling_4_0", "seedance_2_5", "seedance_2_5_draft", "kling_3_pro", "pixverse_v6"];
const makerOf = (m: VideoModel) => (m.label.startsWith("Seedance") ? "Bytedance" : m.label.startsWith("Kling") ? "Kling" : m.label.startsWith("Happy Horse") ? "Happy Horse" : m.label.startsWith("PixVerse") ? "PixVerse" : m.label.split(" ")[0]);
const range = (m: VideoModel) => `${m.min} to ${m.max} s${m.qualities.length ? ` · ${m.qualities[0]} to ${m.qualities[m.qualities.length - 1]}` : ""}${m.sound ? " · sound" : ""}`;

export function VideoModelPicker({ open, onClose, value, onPick }: { open: boolean; onClose: () => void; value: string; onPick: (m: VideoModel) => void }) {
  const t = useTheme();
  const [q, setQ] = useState("");
  const [fold, setFold] = useState<string | null>(null);
  const makers = useMemo(() => [...new Set(VIDEO_MODELS.map(makerOf))], []);
  const popular = POPULAR.map((id) => VIDEO_MODELS.find((m) => m.id === id)).filter((m): m is VideoModel => !!m);
  const term = q.trim().toLowerCase();
  const found = term ? VIDEO_MODELS.filter((m) => `${m.label} ${makerOf(m)} ${m.blurb}`.toLowerCase().includes(term)) : [];
  const row = (m: VideoModel) => (
    <Pressable key={m.id} onPress={() => { onPick(m); onClose(); }} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 }}>
      <Icon name={makerOf(m)} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.fg, fontSize: 16, fontWeight: "500" }} numberOfLines={1}>{m.label}</Text>
        <Text style={{ color: t.muted, fontSize: 13 }} numberOfLines={2}>{m.blurb} {range(m)}</Text>
      </View>
      {value === m.id ? <Check size={16} color={t.fg} /> : null}
    </Pressable>
  );
  return (
    <Sheet open={open} onClose={onClose} title="Model" tall>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 42, paddingHorizontal: 12, borderRadius: 21, borderWidth: 1, borderColor: t.line, backgroundColor: t.input }}>
        <Search size={16} color={t.muted} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search" placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 16 }} />
      </View>
      {term ? (
        <View>{found.map(row)}{!found.length ? <Text style={{ color: t.muted, fontSize: 15 }}>No model matches “{q}”.</Text> : null}</View>
      ) : (
        <View>
          <Text style={{ color: t.muted, fontSize: 13, fontWeight: "700", letterSpacing: 1, marginTop: 6 }}>POPULAR</Text>
          {popular.map(row)}
          <Text style={{ color: t.muted, fontSize: 13, fontWeight: "700", letterSpacing: 1, marginTop: 14 }}>ALL MODELS</Text>
          {makers.map((mk) => {
            const list = VIDEO_MODELS.filter((m) => makerOf(m) === mk);
            return (
              <View key={mk} style={{ borderTopWidth: 1, borderTopColor: t.line }}>
                <Pressable onPress={() => setFold(fold === mk ? null : mk)} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 }}>
                  <Icon name={mk} /><Text style={{ color: t.fg, fontSize: 16, fontWeight: "500", flex: 1 }}>{mk}</Text>
                  <Text style={{ color: t.muted, fontSize: 14 }}>{list.length} {list.length === 1 ? "model" : "models"}</Text>
                  <ChevronDown size={16} color={t.muted} style={{ transform: [{ rotate: fold === mk ? "180deg" : "0deg" }] }} />
                </Pressable>
                {fold === mk ? <View style={{ paddingLeft: 12 }}>{list.map(row)}</View> : null}
              </View>
            );
          })}
        </View>
      )}
    </Sheet>
  );
}
