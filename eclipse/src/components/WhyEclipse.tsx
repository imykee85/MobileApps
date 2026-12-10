import { Play, X } from "lucide-react-native";
import { useVideoPlayer, VideoView } from "expo-video";
import { useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/AppText";
import { HomePage } from "@/components/HomePage";
import { ScaleView } from "@/components/ScaleView";
import { API_URL } from "@/lib/config";
import { SCALE } from "@/lib/scale";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const u = (n: number) => Math.round(n * SCALE * 10) / 10; // sizes drawn on the website's 760-unit layout, shown at their real size

// The "Why Eclipse?" button of the website's hero: an outlined pill with a play icon that opens the film in a pop-up and plays it.
function Film({ onClose }: { onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const player = useVideoPlayer(`${API_URL}/landing/why-eclipse.mp4`, (p) => { p.play(); });
  return (
    <ScaleView insets>
      <View style={{ flex: 1, backgroundColor: "#f0ede8" }}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ backgroundColor: "#f0ede8" }}>
          {/* the screen starts with the One canvas section: the film sits inside it, above its heading, on the section's own background */}
          <View style={{ paddingTop: insets.top + 64, paddingHorizontal: 28 }}>
            <VideoView player={player} style={{ width: "100%", aspectRatio: 16 / 9, borderRadius: 24, overflow: "hidden", backgroundColor: "#000" }} contentFit="cover" nativeControls />
          </View>
          <HomePage />
        </ScrollView>
        <Pressable accessibilityLabel="Close" onPress={onClose} hitSlop={10} style={{ position: "absolute", top: insets.top + 8, right: 16, width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(0,0,0,0.12)", alignItems: "center", justifyContent: "center", zIndex: 5 }}>
          <X size={24} color="#111" />
        </Pressable>
      </View>
    </ScaleView>
  );
}

export function WhyEclipse() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={{ flexDirection: "row", alignItems: "center", gap: u(10), height: u(64), paddingHorizontal: u(30), borderRadius: u(32), borderWidth: 1, borderColor: "rgba(255,255,255,0.4)", backgroundColor: "rgba(0,0,0,0.25)" }}>
        <Play size={u(18)} color="#fff" fill="#fff" strokeWidth={0} />
        <Text style={{ color: "#fff", fontSize: u(23), fontFamily: "Inter_500Medium" }}>Why Eclipse?</Text>
      </Pressable>
      <Modal visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>{open ? <Film onClose={() => setOpen(false)} /> : null}</Modal>
    </>
  );
}
