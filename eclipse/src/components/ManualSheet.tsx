import { SwipeArea, SwipeRoot, SwipeScroll, useSwipeDown } from "@/components/SwipeDown";
import { X } from "lucide-react-native";
import { Animated, Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/AppText";
import { ScaleView } from "@/components/ScaleView";
import { MANUAL } from "@/lib/manual";
import { useTheme } from "@/theme";

/** One screen's manual, copied from the web's /manual/<id>. */
export function ManualBody({ id }: { id: string }) {
  const t = useTheme();
  const e = MANUAL[id];
  if (!e) return <Text style={{ color: t.muted, fontSize: 16 }}>This manual page was not found.</Text>;
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: t.muted, fontSize: 12, letterSpacing: 1.7, marginTop: -10 }}>MANUAL</Text>
      <Text style={{ color: t.fg, fontSize: 28, fontWeight: "700", letterSpacing: -0.6 }}>{e.title}</Text>
      <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24, marginBottom: 12 }}>{e.intro}</Text>
      {e.items.map((i) => (
        <View key={i.name} style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: t.line2, gap: 3 }}>
          <Text style={{ color: t.fg, fontSize: 16, fontWeight: "600" }}>{i.name}</Text>
          <Text style={{ color: t.muted, fontSize: 15, lineHeight: 23 }}>{i.text}</Text>
        </View>
      ))}
    </View>
  );
}

/** The manual over the screen that asked for it, so closing it returns there with nothing lost. */
export function ManualSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const swipe = useSwipeDown({ open: !!id, onClose });
  return (
    <Modal visible={!!id} animationType="slide" transparent onRequestClose={onClose}>
      <SwipeRoot><ScaleView>
        <Animated.View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top, transform: [{ translateY: swipe.y }] }}>
          <SwipeArea swipe={swipe}><Pressable accessibilityLabel="Close" hitSlop={10} onPress={onClose} style={{ alignSelf: "flex-start", width: 48, height: 48, alignItems: "center", justifyContent: "center", marginLeft: 8 }}><X size={24} color={t.fg} /></Pressable></SwipeArea>
          <SwipeScroll swipe={swipe} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 30, paddingTop: 10 }}>{id ? <ManualBody id={id} /> : null}</SwipeScroll>
        </Animated.View>
      </ScaleView></SwipeRoot>
    </Modal>
  );
}
