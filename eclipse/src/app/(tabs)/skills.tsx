import { useRouter } from "expo-router";
import { Image } from "expo-image";
import { Puzzle } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { Page } from "@/components/Shell";
import { Card, Chip, Muted, Row, Spinner } from "@/components/kit";
import { useApi } from "@/lib/api";
import { SKILLS, skillStart } from "@/lib/catalog";
import { API_URL } from "@/lib/config";
import { useTheme } from "@/theme";

type Mine = { id: string; name: string; description?: string };

export default function Skills() {
  const t = useTheme();
  const router = useRouter();
  const api = useApi();
  const [tab, setTab] = useState<"explore" | "mine">("explore");
  const [mine, setMine] = useState<Mine[] | null>(null);
  useEffect(() => { if (tab === "mine") api.get<{ items: Mine[] }>("/api/user-skills").then((r) => setMine(r.items ?? [])).catch(() => setMine([])); }, [tab, api]);
  const run = (text: string) => router.push({ pathname: "/core", params: { start: text } });
  return (
    <Page title="Skills">
      <Muted>Ready-made recipes your agents can run for you.</Muted>
      <View style={{ flexDirection: "row", gap: 8 }}><Chip label="Explore" active={tab === "explore"} onPress={() => setTab("explore")} /><Chip label="My skills" active={tab === "mine"} onPress={() => setTab("mine")} /></View>
      {tab === "explore" ? SKILLS.map((s) => (
        <Card key={s.id} style={{ padding: 0, overflow: "hidden" }}>
          <Image source={{ uri: `${API_URL}${s.image}` }} style={{ width: "100%", height: 190 }} contentFit="cover" />
          <View style={{ padding: 14, gap: 4 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Puzzle size={18} color={t.fg} /><Text style={{ color: t.fg, fontSize: 18, fontWeight: "700", flex: 1 }}>{s.name}</Text><Text style={{ color: t.muted }}>{s.minutes} min</Text></View>
            <Muted>{s.blurb}</Muted>
            <Pressable onPress={() => run(skillStart(s))} style={{ marginTop: 6, alignSelf: "flex-start", backgroundColor: t.accent, borderRadius: 20, paddingHorizontal: 20, minHeight: 40, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.onAccent, fontWeight: "600" }}>Run</Text></Pressable>
          </View>
        </Card>
      )) : mine === null ? <Spinner /> : !mine.length ? <Muted>You have not made your own skills yet. Create them on the website.</Muted> : mine.map((s) => <Row key={s.id} label={s.name} sub={s.description} onPress={() => run(`Run my skill "${s.name}".`)} />)}
    </Page>
  );
}
