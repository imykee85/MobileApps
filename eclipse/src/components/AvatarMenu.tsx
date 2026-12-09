import { useUser } from "@clerk/expo";
import { Image } from "expo-image";
import { Award, GraduationCap, Headset, LayoutGrid, LogOut, Settings, X } from "lucide-react-native";
import { type Href } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/AppText";
import { ScaleView } from "@/components/ScaleView";
import { SCALE } from "@/lib/scale";
import { PLAN_NAME, useAccess } from "@/lib/use-access";
import { useTheme } from "@/theme";

// The account panel: it slides in from the right over a dimmed page, like the side menu does from the left. Same entries as the web's avatar popup.
const ITEMS: { label: string; href?: Href; icon: typeof Settings; soon?: boolean }[] = [
  { label: "Academy", icon: GraduationCap, soon: true },
  { label: "Portfolio", href: "/portfolio", icon: LayoutGrid },
  { label: "Certificates", href: "/certificates", icon: Award },
  { label: "Support", href: "/support", icon: Headset },
  { label: "Settings", href: "/settings", icon: Settings },
];
const WIDTH = 360;

export function AvatarMenu({ open, onClose, go, onSignOut }: { open: boolean; onClose: () => void; go: (h: Href) => void; onSignOut: () => void }) {
  const t = useTheme();
  const { user } = useUser();
  const { plan } = useAccess();
  const insets = useSafeAreaInsets();
  const [shown, setShown] = useState(open);
  const [x] = useState(() => new Animated.Value(WIDTH + 8));
  const [fade] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (open) { setShown(true); Animated.parallel([Animated.timing(x, { toValue: 0, duration: 260, useNativeDriver: true }), Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true })]).start(); }
    else Animated.parallel([Animated.timing(x, { toValue: WIDTH + 8, duration: 200, useNativeDriver: true }), Animated.timing(fade, { toValue: 0, duration: 200, useNativeDriver: true })]).start(() => setShown(false));
  }, [open, x, fade]);
  const name = user?.fullName || user?.firstName || user?.primaryEmailAddress?.emailAddress?.split("@")[0] || "Eclipse";
  const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const top = insets.top / SCALE, bottom = insets.bottom / SCALE;
  return (
    <Modal visible={shown} transparent animationType="none" onRequestClose={onClose}>
      <ScaleView insets>
        <Animated.View style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "rgba(0,0,0,0.55)", opacity: fade }}><Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close menu" /></Animated.View>
        <Animated.View style={{ position: "absolute", top: 0, bottom: 0, right: 0, width: WIDTH, backgroundColor: t.bg, borderLeftWidth: 1, borderColor: t.line2, borderTopLeftRadius: 28, borderBottomLeftRadius: 28, paddingTop: top, transform: [{ translateX: x }], overflow: "hidden" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 18, paddingRight: 14, paddingBottom: 16, paddingLeft: 18, borderBottomWidth: 1, borderColor: t.line }}>
            <View style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
              {user?.hasImage && user.imageUrl ? <Image source={{ uri: user.imageUrl }} style={{ width: "100%", height: "100%" }} /> : <Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>{initials}</Text>}
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={{ color: t.fg, fontSize: 16, fontWeight: "600", lineHeight: 21 }}>{name}</Text>
              <Text numberOfLines={1} style={{ color: t.muted2, fontSize: 13, lineHeight: 17 }}>{user?.primaryEmailAddress?.emailAddress ?? (plan ? `${PLAN_NAME[plan]} plan` : "Account")}</Text>
            </View>
            <Pressable accessibilityLabel="Close menu" onPress={onClose} hitSlop={8} style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center" }}><X size={20} color={t.fg} /></Pressable>
          </View>
          <View style={{ flex: 1, padding: 12, gap: 2 }}>
            {ITEMS.map(({ label, href, icon: I, soon }) => (
              <Pressable key={label} disabled={soon} onPress={() => href && go(href)} style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, paddingHorizontal: 10, borderRadius: 12, opacity: soon ? 0.55 : 1 }}>
                <View style={{ width: 28, alignItems: "center" }}><I size={19} color={t.muted} /></View>
                <Text style={{ color: t.fg2, fontSize: 16, fontWeight: "500", flex: 1 }}>{label}</Text>
                {soon ? <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}><Text style={{ color: t.muted, fontSize: 10, fontWeight: "600", letterSpacing: 0.6 }}>SOON</Text></View> : null}
              </Pressable>
            ))}
          </View>
          <View style={{ borderTopWidth: 1, borderColor: t.line, paddingTop: 8, paddingHorizontal: 12, paddingBottom: 14 + bottom }}>
            <Pressable onPress={onSignOut} style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, paddingHorizontal: 10, borderRadius: 12 }}>
              <View style={{ width: 28, alignItems: "center" }}><LogOut size={19} color={t.muted} /></View><Text style={{ color: t.fg2, fontSize: 16, fontWeight: "500" }}>Log out</Text>
            </Pressable>
          </View>
        </Animated.View>
      </ScaleView>
    </Modal>
  );
}
