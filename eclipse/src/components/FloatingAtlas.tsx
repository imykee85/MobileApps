import { useEffect, useRef, useState } from "react";
import { Dimensions, PanResponder, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AtlasBot } from "@/components/AtlasBot";
import { useFloatState } from "@/lib/atlas/float";

const SIZE = 64;
// The website's floating Atlas: every time it appears it stands in the same default spot (top left, under the header); drag it anywhere on the screen
// (it stays where you leave it for this visit), tap it to open the Atlas panel.
export function FloatingAtlas() {
  const { on, press } = useFloatState();
  return <FloatingFigure on={on} press={press} />;
}
/** The figure itself, for a screen that is shown in its own window (Previs), where the one above the tabs cannot reach. */
export function FloatingFigure({ on, press, from }: { on: boolean; press: () => void; /** Where it stands first, when not under the header. */ from?: { x: number; y: number } }) {
  const insets = useSafeAreaInsets();
  const pressRef = useRef(press);
  pressRef.current = press;
  const [pos, setPos] = useState(from ?? { x: 10, y: insets.top + 64 });
  const start = useRef({ x: 0, y: 0, moved: false });
  const posRef = useRef(pos);
  posRef.current = pos;
  useEffect(() => { if (on) setPos(from ?? { x: 10, y: insets.top + 64 }); }, [on, insets.top, from?.x, from?.y]); // eslint-disable-line react-hooks/exhaustive-deps
  const clamp = (x: number, y: number) => {
    const { width, height } = Dimensions.get("window");
    return { x: Math.min(Math.max(0, x), width - SIZE), y: Math.min(Math.max(insets.top + 8, y), height - SIZE - 90) };
  };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { start.current = { x: posRef.current.x, y: posRef.current.y, moved: false }; },
    onPanResponderMove: (_, g) => {
      if (Math.abs(g.dx) + Math.abs(g.dy) > 6) start.current.moved = true;
      if (start.current.moved) setPos(clamp(start.current.x + g.dx, start.current.y + g.dy));
    },
    // The icon keeps its touch: a screen underneath cannot take it away, and if the touch is taken anyway a tap still opens the panel.
    onPanResponderTerminationRequest: () => false,
    onPanResponderRelease: () => { if (!start.current.moved) pressRef.current(); },
    onPanResponderTerminate: () => { if (!start.current.moved) pressRef.current(); },
  })).current;
  if (!on) return null;
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, zIndex: 50 }}>
      <View accessibilityRole="button" accessibilityLabel="Open Atlas" {...pan.panHandlers} style={{ position: "absolute", left: pos.x, top: pos.y, width: SIZE, height: SIZE, alignItems: "center", justifyContent: "center" }}>
        {/* The figure itself takes no touches, so the tap and the drag reach this box (the figure's own press would swallow the tap). */}
        <View pointerEvents="none"><AtlasBot size={SIZE} spinOnTap={false} /></View>
      </View>
    </View>
  );
}
