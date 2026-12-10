import { Image } from "expo-image";
import { useEvent } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import { useContext, useEffect, useRef, useState } from "react";
import { AppState, Dimensions, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { ScrollTickCtx } from "@/lib/viewport";
import { API_URL } from "@/lib/config";

// A muted clip that loops and plays by itself (the home feed's cards), with its picture underneath until the first frame shows.
// It starts again whenever the system pauses it (scrolling away and back, switching apps, a call). `tall` (the clip's height / width) with `anchorY` (0 to 1) does what object-position does: the clip fills the width and keeps that fraction of the overflow above the box.
type Props = { hold?: boolean; src?: string; poster?: string; local?: number; localPoster?: number; style?: StyleProp<ViewStyle>; anchorY?: number; tall?: number };

// A page of clips only plays the ones near the screen: the others are not even loaded, so a dashboard full of cards stays smooth.
export function LoopClip(props: Props) {
  const tick = useContext(ScrollTickCtx);
  const ref = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const [near, setNear] = useState(tick === null);
  useEffect(() => {
    if (tick === null) { setNear(true); return; }
    const id = setTimeout(() => ref.current?.measureInWindow((_x: number, y: number, _w: number, h: number) => { const H = Dimensions.get("window").height; setNear(h === 0 || (y + h > -350 && y < H + 350)); }), 30);
    return () => clearTimeout(id);
  }, [tick]);
  if (!near || props.hold) return <View ref={ref} collapsable={false} style={[{ overflow: "hidden", backgroundColor: "transparent" }, props.style]}>{props.poster || props.localPoster ? <Image source={props.localPoster ?? { uri: /^https?:/.test(props.poster ?? "") ? props.poster! : `${API_URL}${props.poster}` }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}</View>;
  return <View ref={ref} collapsable={false} style={[{ overflow: "hidden", backgroundColor: "transparent" }, props.style]}><ClipPlayer {...props} style={StyleSheet.absoluteFill} /></View>;
}

function ClipPlayer({ src, poster, local, localPoster, style, anchorY, tall }: Props) {
  const player = useVideoPlayer(local ?? (src && /^https?:/.test(src) ? src : `${API_URL}${src}`), (p) => { p.loop = true; p.muted = true; p.play(); });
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
      {(poster || localPoster) && !shown ? <Image source={localPoster ?? { uri: /^https?:/.test(poster ?? "") ? poster! : `${API_URL}${poster}` }} style={place} contentFit="cover" /> : null}
    </View>
  );
}
