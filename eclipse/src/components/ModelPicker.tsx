import { Check, ChevronDown, Coins, Search, Shuffle } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Sheet } from "@/components/kit";
import { creditsText, price } from "@/lib/image-start";
import type { ImageModel } from "@/lib/types";
import { useTheme } from "@/theme";

// The model list, laid out like the website's picker: Popular first (Auto, then the newest models; ones that are not connected yet carry a Soon tag), then All models grouped by
// maker (each group folds open to its models), with a search field on top. Each model shows its price and a check next to the chosen one.
const POPULAR: { label: string; isNew?: boolean; id?: string }[] = [
  { label: "Eclipse DOP V1", isNew: true },
  { label: "Google Nano Banana Pro", isNew: true, id: "nano_banana_pro" },
  { label: "GPT 2.6", isNew: true, id: "gpt_image_2_6_sunburst" },
  { label: "Seedream 5.5", isNew: true, id: "seedream_5_5" },
];
const GROUPS: { name: string; total: number; match?: (id: string) => boolean }[] = [
  { name: "Soul", total: 0, match: (id) => id.startsWith("soul") },
  { name: "Marketing Studio", total: 0, match: (id) => id.startsWith("marketing_studio") || id === "ads_studio" },
  { name: "Google", total: 5, match: (id) => id.startsWith("nano_banana") },
  { name: "GPT", total: 7, match: (id) => id.startsWith("gpt_image") },
  { name: "Seedream", total: 6, match: (id) => id.startsWith("seedream") },
  { name: "Flux", total: 11 },
  { name: "Mystic", total: 4 },
  { name: "Ideogram", total: 4, match: (id) => id.startsWith("ideogram") },
  { name: "Luma", total: 1 },
  { name: "Runway", total: 1 },
  { name: "Classic", total: 2 },
  { name: "Z-Image", total: 1, match: (id) => id.startsWith("z_image") },
  { name: "Qwen", total: 3, match: (id) => id.startsWith("qwen") },
  { name: "Grok", total: 2, match: (id) => id.startsWith("grok") },
  { name: "Recraft", total: 3, match: (id) => id.startsWith("recraft") },
  { name: "Krea", total: 1 },
  { name: "Microsoft", total: 1 },
];
const tile = (label: string) => (label.startsWith("Google") ? "Google" : label.startsWith("GPT") ? "GPT" : label.startsWith("Seedream") ? "Seedream" : label);

export function Icon({ name }: { name: string }) {
  const t = useTheme();
  return (
    <View style={{ width: 28, height: 28, borderRadius: 8, borderWidth: 1, borderColor: t.line, alignItems: "center", justifyContent: "center" }}>
      {name === "Auto" ? <Shuffle size={15} color={t.fg} /> : <Text style={{ color: t.fg, fontSize: 13, fontWeight: "700" }}>{name.charAt(0)}</Text>}
    </View>
  );
}

export function ModelPicker({ open, onClose, models, value, tier, onPick }: { open: boolean; onClose: () => void; models: ImageModel[]; value: string | null; tier: string; onPick: (m: ImageModel | null) => void }) {
  const t = useTheme();
  const [q, setQ] = useState("");
  const [fold, setFold] = useState<string | null>(null);
  const groups = useMemo(() => GROUPS.map((g) => { const list = g.match ? models.filter((m) => g.match!(m.id)) : []; return { name: g.name, list, soon: Math.max(0, g.total - list.length), count: Math.max(g.total, list.length) }; }).filter((g) => g.count > 0), [models]);
  const term = q.trim().toLowerCase();
  const found = term ? models.filter((m) => `${m.label} ${m.blurb}`.toLowerCase().includes(term)) : [];
  const foundSoon = term ? POPULAR.filter((m) => !m.id && m.label.toLowerCase().includes(term)) : [];
  const showAuto = !term || "auto".includes(term);
  const soon = <View style={{ borderRadius: 999, borderWidth: 1, borderColor: t.line2, paddingHorizontal: 8, height: 20, justifyContent: "center" }}><Text style={{ color: t.muted, fontSize: 11 }}>Soon</Text></View>;
  const row = (key: string, icon: string, name: string, sub: string | undefined, on: boolean, onPress?: () => void, right?: React.ReactNode) => (
    <Pressable key={key} onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 }}>
      <Icon name={icon} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.fg, fontSize: 16, fontWeight: "500" }} numberOfLines={1}>{name}</Text>
        {sub ? <Text style={{ color: t.muted, fontSize: 13 }} numberOfLines={2}>{sub}</Text> : null}
      </View>
      {right}
      {on ? <Check size={16} color={t.fg} /> : null}
    </Pressable>
  );
  const priceTag = (m: ImageModel) => { const p = price(m, tier); return p != null ? <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><Coins size={13} color={t.muted} /><Text style={{ color: t.muted, fontSize: 14 }}>{creditsText(p)}</Text></View> : null; };
  const modelRow = (m: ImageModel, icon?: string) => row(m.id, icon ?? GROUPS.find((g) => g.match?.(m.id))?.name ?? m.label, m.label, m.blurb, value === m.id, () => { onPick(m); onClose(); }, priceTag(m));
  const soonRow = (m: { label: string; isNew?: boolean }) => row(m.label, tile(m.label), m.label, undefined, false, undefined, <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>{m.isNew ? <Text style={{ color: t.accent, fontSize: 12, fontWeight: "600" }}>New</Text> : null}{soon}</View>);
  const autoRow = () => row("auto", "Auto", "Auto", "Eclipse picks the best fitting model for each image.", value === null, () => { onPick(null); onClose(); });
  return (
    <Sheet open={open} onClose={onClose} title="Model" tall>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 42, paddingHorizontal: 12, borderRadius: 21, borderWidth: 1, borderColor: t.line, backgroundColor: t.input }}>
        <Search size={16} color={t.muted} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search" placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 16 }} />
      </View>
      {term ? (
        <View>
          {showAuto ? autoRow() : null}
          {found.map((m) => modelRow(m))}
          {foundSoon.map(soonRow)}
          {!found.length && !foundSoon.length && !showAuto ? <Text style={{ color: t.muted, fontSize: 15 }}>No model matches “{q}”.</Text> : null}
        </View>
      ) : (
        <View>
          <Text style={{ color: t.muted, fontSize: 13, fontWeight: "700", letterSpacing: 1, marginTop: 6 }}>POPULAR</Text>
          {autoRow()}
          {POPULAR.map((p) => { const m = p.id ? models.find((x) => x.id === p.id) : undefined; return m ? modelRow(m, tile(p.label)) : soonRow(p); })}
          <Text style={{ color: t.muted, fontSize: 13, fontWeight: "700", letterSpacing: 1, marginTop: 14 }}>ALL MODELS</Text>
          {groups.map((g) => (
            <View key={g.name} style={{ borderTopWidth: 1, borderTopColor: t.line }}>
              <Pressable onPress={() => setFold(fold === g.name ? null : g.name)} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 }}>
                <Icon name={g.name} />
                <Text style={{ color: t.fg, fontSize: 16, fontWeight: "500", flex: 1 }}>{g.name}</Text>
                <Text style={{ color: t.muted, fontSize: 14 }}>{g.count} {g.count === 1 ? "model" : "models"}</Text>
                <ChevronDown size={16} color={t.muted} style={{ transform: [{ rotate: fold === g.name ? "180deg" : "0deg" }] }} />
              </Pressable>
              {fold === g.name ? (
                <View style={{ paddingLeft: 12 }}>
                  {g.list.map((m) => modelRow(m, g.name))}
                  {g.soon > 0 ? row(`${g.name}-soon`, g.name, g.list.length ? `${g.soon} more ${g.soon === 1 ? "model" : "models"}` : g.soon === 1 ? "1 model" : `${g.soon} models`, undefined, false, undefined, soon) : null}
                </View>
              ) : null}
            </View>
          ))}
        </View>
      )}
    </Sheet>
  );
}
