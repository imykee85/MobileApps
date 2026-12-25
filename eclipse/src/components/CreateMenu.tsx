import { useRouter } from "expo-router";
import { cloneElement, type ReactElement } from "react";
import { Modal, Pressable, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/AppText";
import { menuGroups } from "@/components/Shell";
import { useTheme } from "@/theme";

/** Press and hold on Create: a small list of the Create studios floats above the bar (the same list as the website's double tap). */
export function CreateMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const items = menuGroups("").find((g) => g.title === "Create")?.items ?? [];
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close" onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)" }}>
        <View style={{ position: "absolute", width: 300, left: Math.max(12, width * 0.375 - 150), bottom: insets.bottom + 80, padding: 8, borderRadius: 28, backgroundColor: t.card, borderWidth: 1, borderColor: t.line2, gap: 2 }}>
          {items.map((it) => (
            <Pressable key={String(it.href)} accessibilityRole="menuitem" onPress={() => { onClose(); router.navigate(it.href as never); }} style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, paddingHorizontal: 14, borderRadius: 18 }}>
              {cloneElement(it.icon as ReactElement<{ color?: string }>, { color: t.fg })}
              <Text style={{ color: t.fg, fontSize: 16, fontWeight: "500" }}>{it.label}</Text>
            </Pressable>
          ))}
        </View>
      </Pressable>
    </Modal>
  );
}
