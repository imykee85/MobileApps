import { Check } from "lucide-react-native";
import * as Linking from "expo-linking";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/AppText";
import { Page } from "@/components/Shell";
import { Muted, Row, Spinner } from "@/components/kit";
import { useApi } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { useTheme } from "@/theme";

const APPS = [
  { id: "telegram", name: "Telegram", blurb: "Talk to your agents from your phone and get renders back." },
  { id: "whatsapp", name: "WhatsApp Business", blurb: "Send finished content to clients and teammates." },
  { id: "slack", name: "Slack", blurb: "Get renders and reviews delivered to your channels." },
  { id: "discord", name: "Discord", blurb: "Share work with your community or team server." },
  { id: "twilio", name: "Twilio", blurb: "Send text messages from your workflows." },
  { id: "sendgrid", name: "SendGrid", blurb: "Send campaign emails with your new visuals." },
  { id: "notion", name: "Notion", blurb: "Add finished work to your Notion pages." },
  { id: "linear", name: "Linear", blurb: "Create issues from your creative work." },
  { id: "todoist", name: "Todoist", blurb: "Add tasks to your Inbox." },
  { id: "github", name: "GitHub", blurb: "Open issues from Core." },
  { id: "jira", name: "Jira", blurb: "Create tasks in your Jira project." },
];

export default function Connectors() {
  const t = useTheme();
  const api = useApi();
  const [linked, setLinked] = useState<Set<string> | null>(null);
  useEffect(() => { api.get<{ items: { id: string }[] }>("/api/connectors").then((r) => setLinked(new Set((r.items ?? []).map((x) => x.id)))).catch(() => setLinked(new Set())); }, [api]);
  return (
    <Page title="Connectors">
      <Muted>Apps Core can send your finished work to. Connect one on the website (it needs a token or webhook you paste in), and it shows up here as connected.</Muted>
      {linked === null ? <Spinner /> : APPS.map((a) => (
        <Row key={a.id} label={a.name} sub={a.blurb} onPress={() => Linking.openURL(`${API_URL}/connect/apps`)} right={linked.has(a.id) ? <View style={{ flexDirection: "row", gap: 4, alignItems: "center" }}><Check size={18} color="#2e9e5b" /><Text style={{ color: "#2e9e5b" }}>Connected</Text></View> : <Text style={{ color: t.muted }}>Connect</Text>} />
      ))}
    </Page>
  );
}
