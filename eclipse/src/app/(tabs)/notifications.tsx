import { useRouter, type Href } from "expo-router";
import { Page } from "@/components/Shell";
import { NotificationsList } from "@/components/NotificationsList";
import { useNotifications } from "@/lib/notifications";
import { useEffect } from "react";

// The full-page notifications, opened from the panel's expand button or the side menu.
export default function Notifications() {
  const router = useRouter();
  const n = useNotifications();
  useEffect(() => { n.markSeen(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Page onRefresh={n.reload} title="Notifications" account>
      <NotificationsList items={n.items} invites={n.invites} seen={n.seen} onJoin={async (i) => { await i.join(); }} onOpen={(p) => router.push(p as Href)} />
    </Page>
  );
}
