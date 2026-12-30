import { AgentBall } from "@/components/NavIcons";
import { ArrowUp, Plus, Send } from "lucide-react-native";
import { useRouter } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { Row, Sheet } from "@/components/kit";
import { useApi } from "@/lib/api";
import { getAgentChoice, setAgentChoice } from "@/lib/atlas/store";
import type { Source } from "@/lib/device-pick";
import { PlusMenu } from "@/components/PlusMenu";
import { useTheme } from "@/theme";

/** A round 40 px button inside a prompt box (the web's plus, link, microphone and ingredients buttons). */
// onMenu: the "+" style button, which opens the chip-style pop-up (Photo Library, Take Photo or Video, Choose Files) and answers with the chosen source.
export function RoundBtn({ label, onPress, children, on, onMenu }: { label: string; onPress?: () => void; children: ReactNode; on?: boolean; onMenu?: (src: Source) => void }) {
  const t = useTheme();
  if (onMenu) return <PlusMenu onSelect={onMenu}><View accessibilityLabel={label} style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: on ? t.accent : t.line2, alignItems: "center", justifyContent: "center" }}>{children}</View></PlusMenu>;
  return <Pressable accessibilityLabel={label} onPress={onPress} style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: on ? t.accent : t.line2, alignItems: "center", justifyContent: "center" }}>{children}</Pressable>;
}

/** The chip and switch as they look in every prompt box; what a tap on the chip opens belongs to the screen. */
export function AgentPairView({ label, on, onSwitch, chip }: { label: string; on: boolean; onSwitch: () => void; chip: (look: ReactNode) => ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      {chip(
        <View style={{ height: 38, borderRadius: 999, borderWidth: 1, borderColor: t.line2, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 7, maxWidth: 150 }}>
          <AgentBall size={16} color={t.fg} /><Text numberOfLines={1} style={{ color: t.fg, fontSize: 14, fontWeight: "500", flexShrink: 1 }}>{label}</Text>
        </View>,
      )}
      <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel="Agent help on or off" onPress={onSwitch} style={{ width: 38, height: 22, borderRadius: 11, backgroundColor: on ? t.accent : t.line2, padding: 2, alignItems: on ? "flex-end" : "flex-start" }}><View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: "#fff" }} /></Pressable>
    </View>
  );
}
/** The agent chip and its on/off switch, the same pair every prompt box carries. The chip opens the agent list (Atlas, your own agents, Create your own) like the web's AgentMenu. */
export function AtlasPair({ on, onSwitch }: { on: boolean; onChip?: () => void; onSwitch: () => void }) {
  const t = useTheme();
  const api = useApi();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mine, setMine] = useState<{ id: string; name: string; role: string }[]>([]);
  const [picked, setPicked] = useState(getAgentChoice().agent);
  const label = picked === "atlas" ? "Atlas" : picked;
  useEffect(() => { if (open) api.get<{ items?: { id: string; name: string; role: string }[]; agents?: { id: string; name: string; role: string }[] }>("/api/user-agents").then((r) => setMine(r.items ?? r.agents ?? [])).catch(() => {}); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (n: string) => { const v = n === "Atlas" ? "atlas" : n; setAgentChoice({ agent: v }); setPicked(v); setOpen(false); };
  return (
    <>
      <AgentPairView label={label} on={on} onSwitch={onSwitch} chip={(look) => <Pressable onPress={() => setOpen(true)}>{look}</Pressable>} />
      <Sheet open={open} onClose={() => setOpen(false)} title="Choose your agent">
        <Row label="Atlas" sub="Your creative partner" selected={picked === "atlas"} onPress={() => pick("Atlas")} />
        {mine.map((a) => <Row key={a.id} label={a.name} sub={a.role || "Your own agent."} selected={picked === a.name} onPress={() => pick(a.name)} />)}
        <Row label="Create your own agent" left={<Plus size={16} color={t.fg} />} onPress={() => { setOpen(false); router.push({ pathname: "/agents", params: { new: "1" } }); }} />
      </Sheet>
    </>
  );
}

/** The docked prompt box of Treatment, Prompts and Core, laid out like the web's: a text area on top, round tool buttons under it on the left, the send circle on the right. */
export function PromptDock({ text, onText, placeholder, onSend, busy, error, tools, above, inside, plane }: { text: string; onText: (v: string) => void; placeholder: string; onSend: () => void; busy?: boolean; error?: string; tools?: ReactNode; above?: ReactNode; inside?: ReactNode; plane?: boolean }) {
  const t = useTheme();
  const can = !busy && !!text.trim();
  return (
    <View style={{ paddingHorizontal: 18, paddingTop: 4, paddingBottom: 10, backgroundColor: t.bg, gap: 8 }}>
      {error ? <Text style={{ color: t.danger, fontSize: 14 }}>{error}</Text> : null}
      {above}
      <View style={{ gap: 8, paddingTop: 14, paddingRight: 14, paddingBottom: 12, paddingLeft: 18, borderWidth: 1, borderColor: t.line2, borderRadius: 24, backgroundColor: t.box }}>
        {inside}
        <TextInput value={text} onChangeText={onText} multiline placeholder={placeholder} placeholderTextColor={t.placeholder} style={{ color: t.fg, fontSize: 15, lineHeight: 22, paddingVertical: 4, minHeight: 34, maxHeight: 120 }} />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }}>{tools}</View>
          <Pressable accessibilityLabel="Send" onPress={onSend} disabled={!can} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: can ? t.accent : t.disabled, alignItems: "center", justifyContent: "center" }}>
            {busy ? <ActivityIndicator color={t.onAccent} /> : plane ? <Send size={18} color={can ? t.onAccent : t.muted2} /> : <ArrowUp size={20} color={can ? t.onAccent : t.muted2} />}
          </Pressable>
        </View>
      </View>
    </View>
  );
}
