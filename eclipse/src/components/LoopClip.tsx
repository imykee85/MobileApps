import { Image } from "expo-image";
import { useEvent } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useState } from "react";
import { AppState, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { API_URL } from "@/lib/config";

// A muted clip that loops and plays by itself (the home feed's cards), with its picture underneath until the first frame shows.
// It starts again whenever the system pauses it (scrolling away and back, switching apps, a call). `tall` (the clip's height / width) with `anchorY` (0 to 1) does what object-position does: the clip fills the width and keeps that fraction of the overflow above the box.
export function LoopClip({ src, poster, local, localPoster, style, anchorY, tall }: { src?: string; poster?: string; local?: number; localPoster?: number; style?: StyleProp<ViewStyle>; anchorY?: number; tall?: number }) {
  const player = useVideoPlayer(local ?? `${API_URL}${src}`, (p) => { p.loop = true; p.muted = true; p.play(); });
  const [shown, setShown] = useState(false);
  const { isPlaying } = useEvent(player, "playingChange", { isPlaying: player.playing });
  useEffect(() => { if (!isPlaying) { const id = setTimeout(() => { try { player.play(); } catch { /* released */ } }, 250); return () => clearTimeout(id); } }, [isPlaying, player]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") { try { player.play(); } catch { /* released */ } } });
    return () => sub.remove();
  }, [player]);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const anchored = anchorY != null && tall != null && box.w > 0;
  const vh = box.w * (tall ?? 0);
  const place = anchored ? { position: "absolute" as const, left: 0, width: box.w, height: vh, top: -(vh - box.h) * (anchorY ?? 0) } : StyleSheet.absoluteFill;
  return (
    <View style={[{ overflow: "hidden", backgroundColor: "transparent" }, style]} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <VideoView player={player} style={place} contentFit="cover" nativeControls={false} allowsPictureInPicture={false} onFirstFrameRender={() => setShown(true)} />
      {(poster || localPoster) && !shown ? <Image source={localPoster ?? { uri: `${API_URL}${poster}` }} style={place} contentFit="cover" /> : null}
    </View>
  );
}
