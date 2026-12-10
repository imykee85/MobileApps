import { Play, X } from "lucide-react-native";
import { useVideoPlayer, VideoView } from "expo-video";
import { useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/AppText";
import { HomePage } from "@/components/HomePage";
import { ScaleView } from "@/components/ScaleView";
import { API_URL } from "@/lib/config";

// The "Why Eclipse?" button of the website's hero: an outlined pill with a play icon that opens the film in a pop-up and plays it.
function Film({ onClose }: { onClose: () => void }) {
  const player = useVideoPlayer(`${API_URL}/landing/why-eclipse.mp4`, (p) => { p.play(); });
  return (
    <ScaleView insets>
      <View style={{ flex: 1, backgroundColor: "#000" }}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ backgroundColor: "#000" }}>
          {/* the film on top, with the same curved bottom as the panel; the page starts behind the curve */}
          <View style={{ backgroundColor: "#000", borderBottomLeftRadius: 40, borderBottomRightRadius: 40, overflow: "hidden", zIndex: 2, paddingTop: 96, paddingBottom: 36 }}>
            <VideoView player={player} style={{ width: "100%", aspectRatio: 16 / 9 }} contentFit="contain" nativeControls />
          </View>
          <View style={{ marginTop: -40 }}><HomePage /></View>
        </ScrollView>
        <Pressable accessibilityLabel="Close" onPress={onClose} hitSlop={10} style={{ position: "absolute", top: 20, right: 20, width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center", zIndex: 5 }}>
          <X size={24} color="#fff" />
        </Pressable>
      </View>
    </ScaleView>
  );
}

export function WhyEclipse() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={{ flexDirection: "row", alignItems: "center", gap: 10, height: 64, paddingHorizontal: 30, borderRadius: 32, borderWidth: 1, borderColor: "rgba(255,255,255,0.4)", backgroundColor: "rgba(0,0,0,0.25)" }}>
        <Play size={18} color="#fff" fill="#fff" strokeWidth={0} />
        <Text style={{ color: "#fff", fontSize: 23, fontFamily: "Inter_500Medium" }}>Why Eclipse?</Text>
      </Pressable>
      <Modal visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>{open ? <Film onClose={() => setOpen(false)} /> : null}</Modal>
    </>
  );
}
