// Opens a picture, video or sound added to a prompt box at its full size, the same as tapping a picture in the Atlas chat on the website.
import { Image } from "expo-image";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useVideoPlayer, VideoView } from "expo-video";
import { Pause, Play, X } from "lucide-react-native";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { WebView } from "react-native-webview";
import { Text } from "@/components/AppText";
import { ScaleView } from "@/components/ScaleView";
import { useTheme } from "@/theme";

export type Viewed = { kind: "picture" | "video" | "audio" | "text" | "pdf"; uri: string; name: string; headers?: Record<string, string>; text?: string };

export function AttachmentViewer({ item, onClose }: { item: Viewed | null; onClose: () => void }) {
  return (
    <Modal visible={!!item} transparent animationType="fade" onRequestClose={onClose}>
      <ScaleView>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.94)", paddingTop: 56, paddingBottom: 24, paddingHorizontal: 12 }}>
          <Pressable accessibilityLabel="Close" onPress={onClose} hitSlop={10} style={{ position: "absolute", top: 14, right: 14, zIndex: 5, width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" }}>
            <X size={20} color="#fff" />
          </Pressable>
          {item ? <Body item={item} /> : null}
        </View>
      </ScaleView>
    </Modal>
  );
}

function Body({ item }: { item: Viewed }) {
  if (item.kind === "video") return <VideoBody item={item} />;
  if (item.kind === "audio") return <AudioBody item={item} />;
  if (item.kind === "text") return <TextBody item={item} />;
  if (item.kind === "pdf") return <WebView source={{ uri: item.uri }} style={{ flex: 1, backgroundColor: "transparent" }} originWhitelist={["*"]} />;
  return <Image source={{ uri: item.uri, headers: item.headers }} style={{ flex: 1 }} contentFit="contain" />;
}

function VideoBody({ item }: { item: Viewed }) {
  const player = useVideoPlayer({ uri: item.uri, headers: item.headers }, (p) => { p.loop = false; p.play(); });
  return <VideoView player={player} style={{ flex: 1 }} nativeControls contentFit="contain" />;
}

function AudioBody({ item }: { item: Viewed }) {
  const t = useTheme();
  const player = useAudioPlayer({ uri: item.uri, headers: item.headers });
  const status = useAudioPlayerStatus(player);
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 22 }}>
      <Text style={{ color: "#fff", fontSize: 17, fontWeight: "600" }} numberOfLines={2}>{item.name}</Text>
      <Pressable accessibilityLabel={status.playing ? "Pause" : "Play"} onPress={() => (status.playing ? player.pause() : (status.currentTime >= status.duration && status.duration > 0 ? player.seekTo(0) : undefined, player.play()))} style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}>
        {status.playing ? <Pause size={30} color="#fff" /> : <Play size={30} color="#fff" />}
      </Pressable>
    </View>
  );
}

function TextBody({ item }: { item: Viewed }) {

  return (
    <View style={{ flex: 1, gap: 14 }}>
      <Text style={{ color: "#fff", fontSize: 17, fontWeight: "600", paddingRight: 48 }} numberOfLines={2}>{item.name}</Text>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }}>
        <Text selectable style={{ color: "#f2f2f2", fontSize: 15, lineHeight: 22 }}>{item.text ?? ""}</Text>
      </ScrollView>
    </View>
  );
}
