import { useOrganizationList, useUser } from "@clerk/expo";
import * as SecureStore from "expo-secure-store";
import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { APP_UPDATES } from "@/lib/app-updates";
import { useApi } from "@/lib/api";

// What the bell shows, copied from the web's Notifications: renders, videos and voice takes that ended in the last 3 days, app updates and team invitations.
// A red dot shows when something is newer than the last time the panel was opened.
export type NotifItem = { id: string; type?: "project" | "account"; ok: boolean; title: string; body: string; href: string; at: string };
export type Invite = { id: string; team: string; role: string; at: string; join: () => Promise<void> };
const SEEN = "eclipse-notif-seen";

export const unreadCount = (items: NotifItem[], invites: Invite[], seen: number) =>
  items.filter((i) => Date.parse(i.at) > seen).length + APP_UPDATES.filter((u) => Date.parse(u.at) > seen).length + invites.length;

const SCREENS: Record<string, string> = { "/dashboard": "/", "/create": "/image", "/generate": "/video", "/voice": "/audio", "/connect": "/core", "/project": "/create" };
/** A web path in the list (or in an alert), as the screen it is in the app. Anything that is not a plain path inside the app opens the dashboard. */
export function appPath(href: string): string {
  const film = /[?&]previs=([\w-]+)/.exec(href)?.[1];
  if (film) return `/video?previs=${film}`; // the bell opens the film itself
  const path = href.split(/[?#]/)[0];
  return /^(\/[\w-]+)+$/.test(path) ? SCREENS[path] ?? path : "/";
}

export function useNotifications() {
  const api = useApi();
  const { user } = useUser();
  const { setActive } = useOrganizationList();
  const [items, setItems] = useState<NotifItem[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [seen, setSeen] = useState(0);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { SecureStore.getItemAsync(SEEN).then((v) => setSeen(Number(v) || 0)).catch(() => {}).finally(() => setLoaded(true)); }, []);
  const [round, setRound] = useState(0); // goes up to read everything again
  const reload = useCallback(() => setRound((n) => n + 1), []);
  const load = useCallback(async () => {
    try { const r = await api.get<{ items?: NotifItem[] }>("/api/notifications"); setItems(r.items ?? []); } catch { /* keep what we have */ }
    try {
      const res = await (user as unknown as { getOrganizationInvitations?: (o: object) => Promise<{ data: { id: string; role: string; createdAt: Date; accept: () => Promise<unknown>; publicOrganizationData: { id: string; name: string } }[] }> })?.getOrganizationInvitations?.({ status: "pending", pageSize: 20 });
      if (res) setInvites(res.data.map((inv) => ({ id: inv.id, team: inv.publicOrganizationData.name, role: inv.role === "org:admin" ? "Admin" : "Member", at: inv.createdAt.toISOString(), join: async () => { await inv.accept(); await setActive?.({ organization: inv.publicOrganizationData.id }); reload(); } })));
    } catch { /* teams off or no network */ }
  }, [api, user, setActive, reload]);
  useEffect(() => {
    void load();
    const t = setInterval(() => { if (AppState.currentState === "active") void load(); }, 180_000);
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") void load(); });
    return () => { clearInterval(t); sub.remove(); };
  }, [load, round]);
  const markSeen = useCallback(() => { const now = Date.now(); SecureStore.setItemAsync(SEEN, String(now)).catch(() => {}); setTimeout(() => setSeen(now), 1500); }, []);
  return { items, invites, seen, loaded, unread: loaded ? unreadCount(items, invites, seen) : 0, markSeen, reload };
}
