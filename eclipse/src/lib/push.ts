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

type Post = { post: <T>(p: string, b?: unknown) => Promise<T> };
let current: string | null = null;
/** Called before signing out, so this phone stops getting the account's alerts. */
export async function unregisterPush(api: Post) {
  // Signing out never waits long for a slow connection.
  if (current) await Promise.race([api.post("/api/push/unregister", { token: current }).catch(() => {}), new Promise((r) => setTimeout(r, 4_000))]);
  current = null;
}

async function expoToken(devicePushToken?: Notifications.DevicePushToken): Promise<string | null> {
  if (!Device.isDevice) return null; // simulators and the web preview get no push token
  // eslint-disable-next-line import/namespace -- the enum is exported for each platform, which the rule cannot see
  if (Platform.OS === "android") await Notifications.setNotificationChannelAsync("default", { name: "Eclipse", importance: Notifications.AndroidImportance.DEFAULT, lightColor: "#c00707" });
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== "granted") status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== "granted") return null;
  const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ?? Constants.easConfig?.projectId;
  return (await Notifications.getExpoPushTokenAsync({ ...(projectId ? { projectId } : {}), ...(devicePushToken ? { devicePushToken } : {}) })).data;
}

export function usePush() {
  const api = useApi();
  const router = useRouter();
  useEffect(() => {
    let live = true;
    // The server sends through Expo, so it is always given the Expo token, also when Apple changes the phone's own one.
    const register = async (device?: Notifications.DevicePushToken) => {
      const token = await expoToken(device).catch(() => null);
      if (!live || !token || token === current) return; // already on the server: nothing to send
      current = token;
      await api.post("/api/push/register", { token, platform: Platform.OS }).catch(() => { current = null; });
    };
    const open = (r: Notifications.NotificationResponse | null) => {
      const href = (r?.notification.request.content.data as { href?: unknown } | undefined)?.href;
      if (typeof href !== "string") return;
      Notifications.clearLastNotificationResponse(); // opened once: the app does not go there again the next time it starts
      router.push(appPath(href) as Href);
    };
    void register();
    // Asking for a token makes the phone announce it to this listener again, so the announced token is handed on (never asked for afresh) and a repeat is ignored.
    // Without both, registering and announcing call each other without end.
    let announced = "";
    const changed = Notifications.addPushTokenListener((d) => { const key = JSON.stringify(d.data); if (key === announced) return; announced = key; void register(d); });
    const tapped = Notifications.addNotificationResponseReceivedListener(open);
    open(Notifications.getLastNotificationResponse());
    return () => { live = false; changed.remove(); tapped.remove(); };
  }, [api, router]);
}
