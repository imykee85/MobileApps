import { Image } from "expo-image";
import { useEvent } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useState } from "react";
import { AppState, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { API_URL } from "@/lib/config";

// A muted clip that loops and plays by itself (the home feed's cards), with its picture underneath until the first frame shows.
// It starts again whenever the system pauses it (scrolling away and back, switching apps, a call). `anchorY` (0 to 1) keeps that fraction of the clip's overflow at the top, like object-position.
export function LoopClip({ src, poster, style, anchorY, overflowPx }: { src: string; poster?: string; style?: StyleProp<ViewStyle>; anchorY?: number; overflowPx?: number }) {
  const player = useVideoPlayer(`${API_URL}${src}`, (p) => { p.loop = true; p.muted = true; p.play(); });
  const [shown, setShown] = useState(false);
  const { isPlaying } = useEvent(player, "playingChange", { isPlaying: player.playing });
  useEffect(() => { if (!isPlaying) { const id = setTimeout(() => { try { player.play(); } catch { /* released */ } }, 250); return () => clearTimeout(id); } }, [isPlaying, player]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") { try { player.play(); } catch { /* released */ } } });
    return () => sub.remove();
  }, [player]);
  const dy = anchorY != null && overflowPx ? (0.5 - anchorY) * overflowPx : 0;
  return (
    <View style={[{ overflow: "hidden", backgroundColor: "transparent" }, style]}>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ dx: 0, dy }} nativeControls={false} allowsPictureInPicture={false} onFirstFrameRender={() => setShown(true)} />
      {poster && !shown ? <Image source={{ uri: `${API_URL}${poster}` }} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={anchorY != null ? { top: `${anchorY * 100}%`, left: "50%" } : undefined} /> : null}
    </View>
  );
}
