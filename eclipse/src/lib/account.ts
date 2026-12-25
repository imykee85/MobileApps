// What the app keeps on the phone for the person who is signed in, and how it is removed when they leave: the next person on this phone must never see it.
import { useAuth } from "@clerk/expo";
import { Directory, File, Paths } from "expo-file-system";
import { Image } from "expo-image";
import * as SecureStore from "expo-secure-store";
import { useCallback, useEffect, useState } from "react";
import { useApi } from "@/lib/api";
import { forgetAtlas } from "@/lib/atlas/store";
import { forgetChats } from "@/lib/chat-sync";
import { forgetHandoffs } from "@/lib/handoff";
import { setLocalModel } from "@/lib/local-model";
import { forgetPanel } from "@/lib/panel-return";
import { forgetPurchaser } from "@/lib/purchases";
import { unregisterPush } from "@/lib/push";
import { forgetAccess } from "@/lib/use-access";

const OWNER = "eclipse-owner"; // whose things these are
// Looks (theme, accent, card or list views) stay with the phone. These belong to the person.
const PRIVATE = ["eclipse-project", "eclipse-last-route", "eclipse-agent", "eclipse-agent-run", "eclipse-tools-recent", "eclipse-notif-seen", "eclipse-soul-id-v1", "eclipse-soul-id-v2", "eclipse-soul-id-cinema"];
// Asked or shown once for each person: they stay when someone signs out and in again, and are cleared when it is somebody else.
const ONCE = ["eclipse-rights-agreed", "eclipse-onboarding-done", "eclipse-welcome-offer", "eclipse-first-tour"];
const drop = (keys: string[]) => Promise.all(keys.map((k) => SecureStore.deleteItemAsync(k).catch(() => {})));

async function clearPrivate(): Promise<void> {
  forgetAtlas(); forgetChats(); forgetAccess(); forgetHandoffs(); forgetPanel(); setLocalModel(null);
  await drop(PRIVATE);
  try { for (const f of new Directory(Paths.document).list()) if (f instanceof File && f.name.startsWith(".draft-")) f.delete(); } catch { /* no drafts */ }
  await Promise.all([Image.clearMemoryCache(), Image.clearDiskCache()]).catch(() => {}); // pictures from the account
}

/** Signs out everywhere in the app: alerts stop, purchases are let go, and the person's drafts, chats and pictures leave the phone. */
export function useSignOut(): () => Promise<void> {
  const { signOut } = useAuth();
  const api = useApi();
  return useCallback(async () => {
    await unregisterPush(api);
    await Promise.all([forgetPurchaser(), clearPrivate()]);
    await signOut();
  }, [api, signOut]);
}

/** True once the phone holds nothing of anybody else. A session can also end on its own (expired, or ended from another device), so this is checked on the way in as well as on the way out. */
export function useOwnPhone(userId: string | null | undefined): boolean {
  const [checked, setChecked] = useState<string | null>(null);
  useEffect(() => {
    if (!userId) return;
    let live = true;
    (async () => {
      const before = await SecureStore.getItemAsync(OWNER).catch(() => null);
      if (before && before !== userId) { await clearPrivate(); await drop(ONCE); }
      if (before !== userId) await SecureStore.setItemAsync(OWNER, userId).catch(() => {});
      if (live) setChecked(userId);
    })();
    return () => { live = false; };
  }, [userId]);
  return !!userId && checked === userId;
}
