import { AlertCircle, Bell, Check, Megaphone, Users } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { APP_UPDATES } from "@/lib/app-updates";
import { appPath, type Invite, type NotifItem } from "@/lib/notifications";
import { SCALE } from "@/lib/scale";
import { useTheme } from "@/theme";

// The tabs and the list of the web's NotificationsList: Projects, App updates and Account.
type Tab = "projects" | "app" | "account";
const TABS: { id: Tab; label: string }[] = [{ id: "projects", label: "Projects" }, { id: "app", label: "App updates" }, { id: "account", label: "Account" }];

export function NotificationsList({ items, invites, seen, onJoin, onOpen }: { items: NotifItem[]; invites: Invite[]; seen: number; onJoin: (i: Invite) => void; onOpen: (path: string) => void }) {
  const t = useTheme();
  const [tab, setTab] = useState<Tab>("projects");
  const [joining, setJoining] = useState("");
  const projects = items.filter((i) => i.type !== "account");
  const account = items.filter((i) => i.type === "account");
  const empty = tab === "projects" ? projects.length === 0 : tab === "app" ? APP_UPDATES.length === 0 : account.length === 0 && invites.length === 0;
  const ico = (bg: string, node: React.ReactNode) => <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: bg, alignItems: "center", justifyContent: "center", marginTop: 1 }}>{node}</View>;
  const line = (key: string, isNew: boolean, icon: React.ReactNode, title: string, body: string, onPress?: () => void, right?: React.ReactNode) => (
    <Pressable key={key} disabled={!onPress} onPress={onPress} style={{ flexDirection: "row", gap: 12, paddingVertical: 12, paddingHorizontal: 10, borderRadius: 14 }}>
      {icon}
      <View style={{ flex: 1, gap: 2 }}><Text style={{ color: t.fg, fontSize: 17 / SCALE, fontWeight: "600" }}>{title}{isNew ? <Text style={{ color: t.accent }}>{"  ●"}</Text> : null}</Text><Text style={{ color: t.muted, fontSize: 15 / SCALE, lineHeight: 20 / SCALE }}>{body}</Text></View>
      {right}
    </Pressable>
  );
  const row = (i: NotifItem) => line(i.id, Date.parse(i.at) > seen, ico(i.ok ? "#1f6b44" : "#8a2a2a", i.ok ? <Check size={14} color="#fff" /> : <AlertCircle size={14} color="#fff" />), i.title, i.body, () => onOpen(appPath(i.href)));
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", gap: 4, padding: 4, borderRadius: 999, backgroundColor: t.input, borderWidth: 1, borderColor: t.line2 }}>
        {TABS.map((x) => <Pressable key={x.id} onPress={() => setTab(x.id)} style={{ flex: 1, minHeight: 44 / SCALE, justifyContent: "center", borderRadius: 999, alignItems: "center", borderWidth: 1, borderColor: tab === x.id ? t.accent : "transparent" }}><Text style={{ color: tab === x.id ? t.fg : t.muted, fontSize: 15 / SCALE, fontWeight: "500" }}>{x.label}</Text></Pressable>)}
      </View>
      {empty ? (
        <View style={{ alignItems: "center", gap: 10, paddingVertical: 34 }}><Bell size={30} strokeWidth={1.5} color={t.muted} /><Text style={{ color: t.fg, fontSize: 17 / SCALE, fontWeight: "600" }}>You&apos;re all caught up</Text></View>
      ) : (
        <View>
          {tab === "projects" && projects.map(row)}
          {tab === "account" && invites.map((inv) => line(inv.id, true, ico(t.fg, <Users size={14} color={t.bg} />), `${inv.team} invited you to join their team`, `You would join as ${inv.role}. Teams share credits, projects and the Library.`, undefined,
            <Pressable disabled={joining === inv.id} onPress={async () => { setJoining(inv.id); try { await onJoin(inv); } catch { /* stays in the list so it can be tried again */ } setJoining(""); }} style={{ alignSelf: "center", minHeight: 44 / SCALE, justifyContent: "center", paddingHorizontal: 18, borderRadius: 999, backgroundColor: t.accent }}><Text style={{ color: t.onAccent, fontSize: 15 / SCALE, fontWeight: "600" }}>Join</Text></Pressable>))}
          {tab === "account" && account.map(row)}
          {tab === "app" && APP_UPDATES.map((u) => line(u.id, Date.parse(u.at) > seen, ico("#33415c", <Megaphone size={14} color="#fff" />), u.title, u.body, u.href ? () => onOpen(appPath(u.href!)) : undefined))}
        </View>
      )}
    </View>
  );
}
