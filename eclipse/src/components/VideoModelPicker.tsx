import { Check, ChevronDown, Lock, Search, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { Icon } from "@/components/ModelPicker";
import { Sheet } from "@/components/kit";
import { PLAN_NAME, useAccess } from "@/lib/use-access";
import { videoMinTier } from "@/lib/video-tier";
import { creditsText } from "@/lib/credit-units";
import { PICKER_MODELS as VIDEO_MODELS, isLive, routeIdOf, videoPrice, type VideoModel } from "@/lib/video-models";
import { useTheme } from "@/theme";

// The video model sheet, copied from the website (VideoModelPicker.tsx): a search box, Popular, then All models by maker (each maker folds open to its models). Models not connected yet
// carry a Soon tag; choosing one still selects it.
const POPULAR = ["kling_4_0", "seedance_2_5", "seedance_2_5_draft", "wan3_0", "minimax_h3"];
const range = (m: VideoModel) => `${m.durations[0]} to ${m.durations[m.durations.length - 1]} s${m.qualities.length ? ` · ${m.qualities[0]} to ${m.qualities[m.qualities.length - 1]}` : ""}${m.sound === "toggle" ? " · sound" : ""}`;

// "from 18 credits": a 5 second clip (or the model's shortest) at its cheapest quality, sound off. Null while credits are off or the model is not connected.
function fromPrice(m: VideoModel, direct: string[]): string | null {
  if (!isLive(m)) return null;
  const secs = Math.max(5, m.durations[0] ?? 5);
  const qualities = m.live && m.live.resolution ? m.live.resolution.values : [undefined];
  const prices = qualities.map((q) => videoPrice(m, q, secs, false, direct.includes(routeIdOf(m)) ? "direct" : "higgsfield")).filter((p): p is number => p != null);
  return prices.length ? `from ${creditsText(Math.min(...prices))}` : null;
}

export function VideoModelPicker({ open, onClose, value, onPick, creditsOn = false, direct = [] }: { open: boolean; onClose: () => void; value: string; onPick: (m: VideoModel) => void; creditsOn?: boolean; direct?: string[] }) {
  const t = useTheme();
  const { below } = useAccess();
  const [q, setQ] = useState("");
  const [fold, setFold] = useState<string | null>(null);
  const makers = useMemo(() => [...new Set(VIDEO_MODELS.map((m) => m.maker))], []);
  const popular = POPULAR.map((id) => VIDEO_MODELS.find((m) => m.id === id)).filter((m): m is VideoModel => !!m);
  const term = q.trim().toLowerCase();
  const found = term ? VIDEO_MODELS.filter((m) => `${m.label} ${m.maker} ${m.blurb}`.toLowerCase().includes(term)) : [];
  const close = () => { setQ(""); onClose(); };
  const row = (m: VideoModel) => {
    const from = creditsOn ? fromPrice(m, direct) : null;
    return (
      <Pressable key={m.id} onPress={() => { onPick(m); close(); }} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingHorizontal: 6, borderRadius: 12, backgroundColor: value === m.id ? t.active : "transparent", opacity: isLive(m) ? 1 : 0.7 }}>
        <Icon name={m.maker} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.fg, fontSize: 16, fontWeight: "500" }} numberOfLines={1}>{m.label}</Text>
          <Text style={{ color: t.muted, fontSize: 13 }} numberOfLines={3}>{m.blurb} {range(m)}</Text>
        </View>
        {!isLive(m) ? <View style={{ borderRadius: 999, borderWidth: 1, borderColor: t.line2, paddingHorizontal: 8, height: 20, justifyContent: "center" }}><Text style={{ color: t.muted, fontSize: 11 }}>Soon</Text></View> : null}
        {isLive(m) && below(videoMinTier(m)) ? <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}><Lock size={12} color={t.muted} /><Text style={{ color: t.muted, fontSize: 12 }}>{PLAN_NAME[videoMinTier(m)]}</Text></View> : null}
        {from ? <Text numberOfLines={1} style={{ color: t.muted, fontSize: 12, flexShrink: 0 }}>{from}</Text> : null}
        {value === m.id ? <Check size={16} color={t.fg} /> : null}
      </Pressable>
    );
  };
  return (
    <Sheet open={open} onClose={close} tall>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ color: t.fg, fontSize: 18, fontWeight: "700" }}>Model</Text>
        <Pressable accessibilityLabel="Close" onPress={close} style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}><X size={18} color={t.fg} /></Pressable>
      </View>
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
            const list = VIDEO_MODELS.filter((m) => m.maker === mk);
            return (
              <View key={mk}>
                <Pressable onPress={() => setFold(fold === mk ? null : mk)} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 6 }}>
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
