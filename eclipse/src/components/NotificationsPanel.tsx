import { Maximize2 } from "lucide-react-native";
import { useEffect } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/AppText";
import { NotificationsList } from "@/components/NotificationsList";
import { ScaleView } from "@/components/ScaleView";
import { type Invite, type NotifItem } from "@/lib/notifications";
import { SCALE } from "@/lib/scale";
import { useTheme } from "@/theme";

// The small panel under the bell (the web's nt-pop): title, a button that opens the full page, then the list.
export function NotificationsPanel({ open, onClose, go, data }: { open: boolean; onClose: () => void; go: (path: string) => void; data: { items: NotifItem[]; invites: Invite[]; seen: number; markSeen: () => void; reload: () => Promise<void> } }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  useEffect(() => { if (open) data.markSeen(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const top = insets.top / SCALE + 58 + 10;
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <ScaleView insets>
        <Pressable style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0 }} onPress={onClose} accessibilityLabel="Close" />
        <View style={{ position: "absolute", top, right: 14, width: 320, maxHeight: "72%", padding: 18, paddingBottom: 14, borderRadius: 22, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, shadowColor: "#000", shadowOpacity: 0.5, shadowRadius: 30, shadowOffset: { width: 0, height: 18 } }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <Text style={{ color: t.fg, fontSize: 15, fontWeight: "700", letterSpacing: -0.15 }}>Notifications</Text>
            <Pressable accessibilityLabel="Open notifications as a full page" onPress={() => { onClose(); go("/notifications"); }} hitSlop={8} style={{ width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" }}><Maximize2 size={15} color={t.muted} /></Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            <NotificationsList items={data.items} invites={data.invites} seen={data.seen} onJoin={async (i) => { await i.join(); onClose(); }} onOpen={(p) => { onClose(); go(p); }} />
          </ScrollView>
        </View>
      </ScaleView>
    </Modal>
  );
}
