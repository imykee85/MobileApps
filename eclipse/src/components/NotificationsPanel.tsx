import { Grab, SwipeArea, SwipeRoot, SwipeScroll, useSwipeDown } from "@/components/SwipeDown";
import { X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Animated, Modal, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/AppText";
import { NotificationsList } from "@/components/NotificationsList";
import { ScaleView } from "@/components/ScaleView";
import { type Invite, type NotifItem } from "@/lib/notifications";
import { SCALE } from "@/lib/scale";
import { useTheme } from "@/theme";

// The notifications panel: rises from the bottom the same way the account panel does (rounded top, close button at the top left), with the list inside.
export function NotificationsPanel({ open, onClose, go, data }: { open: boolean; onClose: () => void; go: (path: string) => void; data: { items: NotifItem[]; invites: Invite[]; seen: number; markSeen: () => void; reload: () => void } }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [shown, setShown] = useState(open);
  const [y] = useState(() => new Animated.Value(900));
  const swipe = useSwipeDown({ open, onClose, own: y });
  const [fade] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (open) { setShown(true); data.markSeen(); Animated.parallel([Animated.timing(y, { toValue: 0, duration: 300, useNativeDriver: true }), Animated.timing(fade, { toValue: 1, duration: 240, useNativeDriver: true })]).start(); }
    else Animated.parallel([Animated.timing(y, { toValue: 900, duration: 240, useNativeDriver: true }), Animated.timing(fade, { toValue: 0, duration: 200, useNativeDriver: true })]).start(() => setShown(false));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const top = insets.top / SCALE + 8, bottom = insets.bottom / SCALE;
  return (
    <Modal visible={shown} transparent animationType="none" onRequestClose={onClose}>
      <SwipeRoot><ScaleView insets>
        <Animated.View style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "rgba(0,0,0,0.5)", opacity: fade }}><Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close" /></Animated.View>
        <Animated.View style={{ position: "absolute", top, bottom: 0, left: 0, right: 0, backgroundColor: t.bg, borderTopLeftRadius: 36, borderTopRightRadius: 36, borderWidth: 1, borderBottomWidth: 0, borderColor: t.line2, overflow: "hidden", transform: [{ translateY: y }] }}>
          <SwipeArea swipe={swipe} style={{ position: "absolute", top: 0, left: 0, right: 0, height: 40, zIndex: 2 }}><Grab /></SwipeArea>
          <Pressable accessibilityLabel="Close" onPress={onClose} style={{ position: "absolute", top: 18, right: 18, zIndex: 3, width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, alignItems: "center", justifyContent: "center" }}><X size={22} color={t.fg} /></Pressable>
          <SwipeScroll swipe={swipe} contentContainerStyle={{ paddingTop: 40, paddingHorizontal: 22, paddingBottom: 30 + bottom }} showsVerticalScrollIndicator={false}>
            <Text style={{ color: t.fg, fontSize: 22, fontWeight: "600", letterSpacing: -0.3, textAlign: "center", marginBottom: 22 }}>Notifications</Text>
            <NotificationsList items={data.items} invites={data.invites} seen={data.seen} onJoin={async (i) => { await i.join(); onClose(); }} onOpen={(p) => { onClose(); go(p); }} />
          </SwipeScroll>
        </Animated.View>
      </ScaleView></SwipeRoot>
    </Modal>
  );
}
