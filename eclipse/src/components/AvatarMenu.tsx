import { Award, GraduationCap, Headset, LayoutGrid, LogOut, Settings } from "lucide-react-native";
import { type Href } from "expo-router";
import { Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/AppText";
import { ScaleView } from "@/components/ScaleView";
import { SCALE } from "@/lib/scale";
import { useTheme } from "@/theme";

// The avatar popup, copied from the web's UserMenu: a small card under the avatar with Academy (Soon), Portfolio, Certificates, Support, Settings and Log out.
const ITEMS: { label: string; href?: Href; icon: typeof Settings; soon?: boolean }[] = [
  { label: "Academy", icon: GraduationCap, soon: true },
  { label: "Portfolio", href: "/portfolio", icon: LayoutGrid },
  { label: "Certificates", href: "/certificates", icon: Award },
  { label: "Support", href: "/support", icon: Headset },
  { label: "Settings", href: "/settings", icon: Settings },
];

export function AvatarMenu({ open, onClose, go, onSignOut }: { open: boolean; onClose: () => void; go: (h: Href) => void; onSignOut: () => void }) {
  const t = useTheme();
  const inset = useSafeAreaInsets().top / SCALE;
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <ScaleView>
        <Pressable style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0 }} onPress={onClose} accessibilityLabel="Close menu" />
        <View style={{ position: "absolute", top: 58 + inset, right: 10, minWidth: 210, padding: 8, borderWidth: 1, borderColor: t.line2, borderRadius: 22, backgroundColor: t.card, shadowColor: "#000", shadowOpacity: 0.4, shadowRadius: 20, shadowOffset: { width: 0, height: 12 }, elevation: 12 }}>
          {ITEMS.map(({ label, href, icon: I, soon }) => (
            <Pressable key={label} disabled={soon} onPress={() => href && go(href)} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14, opacity: soon ? 0.55 : 1 }}>
              <I size={17} color={t.muted} />
              <Text style={{ color: t.muted, fontSize: 15, fontWeight: "500", flex: 1 }}>{label}</Text>
              {soon ? <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}><Text style={{ color: t.muted, fontSize: 10, fontWeight: "600", letterSpacing: 0.6 }}>SOON</Text></View> : null}
            </Pressable>
          ))}
          <View style={{ height: 1, marginVertical: 6, marginHorizontal: 10, backgroundColor: t.line }} />
          <Pressable onPress={onSignOut} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14 }}>
            <LogOut size={17} color={t.muted} /><Text style={{ color: t.muted, fontSize: 15, fontWeight: "500" }}>Log out</Text>
          </Pressable>
        </View>
      </ScaleView>
    </Modal>
  );
}
