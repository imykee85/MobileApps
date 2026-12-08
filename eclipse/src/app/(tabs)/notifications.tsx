import { Bell, Check, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Page } from "@/components/Shell";
import { Empty, Muted, Row, Spinner } from "@/components/kit";
import { useApi } from "@/lib/api";
import { useTheme } from "@/theme";

type Note = { id: string; ok: boolean; title: string; body?: string; at: string };

export default function Notifications() {
  const t = useTheme();
  const api = useApi();
  const [items, setItems] = useState<Note[] | null>(null);
  useEffect(() => { api.get<{ items: Note[] }>("/api/notifications").then((r) => setItems(r.items ?? [])).catch(() => setItems([])); }, [api]);
  return (
    <Page title="Notifications">
      {items === null ? <Spinner /> : !items.length ? <Empty title="You're all caught up" icon={<Bell size={30} color={t.muted} />} /> : items.map((n) => (
        <Row key={n.id} label={n.title} sub={n.body ?? new Date(n.at).toLocaleString()} left={n.ok ? <Check size={20} color="#2e9e5b" /> : <X size={20} color={t.danger} />} />
      ))}
      <View />
    </Page>
  );
}
