import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { useRouter, type Href } from "expo-router";
import { useEffect } from "react";
import { Platform } from "react-native";
import { useApi } from "@/lib/api";
import { appPath } from "@/lib/notifications";

// Push notifications: ask once, register this phone's token with the server, show alerts while the app is open, and open the right screen when one is tapped.
Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldPlaySound: false, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }) });

let current: string | null = null;
// Called before signing out, so this phone stops getting the account's alerts.
export async function unregisterPush(api: { post: <T>(p: string, b?: unknown) => Promise<T> }) {
  if (current) await api.post("/api/push/unregister", { token: current }).catch(() => {});
}

async function token(): Promise<string | null> {
  if (!Device.isDevice) return null; // simulators and the web preview get no push token
  if (Platform.OS === "android") await Notifications.setNotificationChannelAsync("default", { name: "Eclipse", importance: Notifications.AndroidImportance.DEFAULT, lightColor: "#c00707" });
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== "granted") status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== "granted") return null;
  const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ?? Constants.easConfig?.projectId;
  current = (await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)).data;
  return current;
}

export function usePush() {
  const api = useApi();
  const router = useRouter();
  useEffect(() => {
    let live = true;
    token().then((t) => { if (live && t) api.post("/api/push/register", { token: t, platform: Platform.OS }).catch(() => {}); }).catch(() => {});
    const refresh = Notifications.addPushTokenListener((t) => { (current = t.data, api.post("/api/push/register", { token: t.data, platform: Platform.OS })).catch(() => {}); });
    const tap = Notifications.addNotificationResponseReceivedListener((r) => {
      const href = (r.notification.request.content.data as { href?: string } | undefined)?.href;
      if (href) router.push(appPath(href) as Href);
    });
    Notifications.getLastNotificationResponseAsync().then((r) => { const href = (r?.notification.request.content.data as { href?: string } | undefined)?.href; if (href) router.push(appPath(href) as Href); }).catch(() => {});
    return () => { live = false; refresh.remove(); tap.remove(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
