// The website's agent menu behind the agent chip: Atlas, then your own agents, then "Create your own agent". Choosing one sets the agent every screen's chip shows
// and the panel talks to (the same choice as the Agents page).
import { Plus } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Sheet, Row } from "@/components/kit";
import { useRouter } from "expo-router";
import { useApi } from "@/lib/api";
import { useTheme } from "@/theme";
import { getAgentChoice, setAgentChoice } from "@/lib/atlas/store";

export function AgentMenu({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick?: (name: string) => void }) {
  const api = useApi();
  const router = useRouter(); const t = useTheme();
  const [mine, setMine] = useState<{ id: string; name: string }[]>([]);
  const [selected, setSelected] = useState(getAgentChoice().agent);
  useEffect(() => {
    if (!open) return;
    setSelected(getAgentChoice().agent);
    api.get<{ items?: { id: string; name: string }[]; agents?: { id: string; name: string }[] }>("/api/user-agents").then((r) => setMine(r.items ?? r.agents ?? [])).catch(() => setMine([]));
  }, [open, api]);
  const pick = (name: string) => { setAgentChoice({ agent: name }); setSelected(name); onPick?.(name); onClose(); };
  return (
    <Sheet open={open} onClose={onClose} title="Choose your agent">
      <Row label="Atlas" sub="Your creative partner" selected={selected === "Atlas"} onPress={() => pick("Atlas")} />
      {mine.map((a) => <Row key={a.id} label={a.name} selected={selected === a.name} onPress={() => pick(a.name)} />)}
      <Row label="Create your own agent" left={<Plus size={16} color={t.fg} />} onPress={() => { onClose(); router.navigate({ pathname: "/agents", params: { new: "1" } }); }} />
    </Sheet>
  );
}
