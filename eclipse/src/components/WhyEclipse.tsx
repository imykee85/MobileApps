import { Play, X } from "lucide-react-native";
import { useVideoPlayer, VideoView } from "expo-video";
import { useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { ScaleView } from "@/components/ScaleView";
import { API_URL } from "@/lib/config";

// The "Why Eclipse?" button of the website's hero: an outlined pill with a play icon that opens the film in a pop-up and plays it.
function Film({ onClose }: { onClose: () => void }) {
  const player = useVideoPlayer(`${API_URL}/landing/why-eclipse.mp4`, (p) => { p.play(); });
  return (
    <ScaleView insets>
      <View style={{ flex: 1, backgroundColor: "#000", justifyContent: "center" }}>
        <VideoView player={player} style={{ width: "100%", aspectRatio: 16 / 9 }} contentFit="contain" nativeControls />
        <Pressable accessibilityLabel="Close" onPress={onClose} hitSlop={10} style={{ position: "absolute", top: 20, right: 20, width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center" }}>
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
        <Text style={{ color: "#fff", fontSize: 27, fontFamily: "Inter_500Medium" }}>Why Eclipse?</Text>
      </Pressable>
      <Modal visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>{open ? <Film onClose={() => setOpen(false)} /> : null}</Modal>
    </>
  );
}
