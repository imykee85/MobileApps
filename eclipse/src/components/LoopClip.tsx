import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { useState } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { API_URL } from "@/lib/config";

// A muted clip that loops and plays by itself (the home feed's cards), with its picture underneath until the first frame shows.
export function LoopClip({ src, poster, style }: { src: string; poster?: string; style?: StyleProp<ViewStyle> }) {
  const player = useVideoPlayer(`${API_URL}${src}`, (p) => { p.loop = true; p.muted = true; p.play(); });
  const [shown, setShown] = useState(false);
  return (
    <View style={[{ overflow: "hidden", backgroundColor: "transparent" }, style]}>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} allowsPictureInPicture={false} onFirstFrameRender={() => setShown(true)} />
      {poster && !shown ? <Image source={{ uri: `${API_URL}${poster}` }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
    </View>
  );
}
