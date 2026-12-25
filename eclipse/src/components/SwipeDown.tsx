import { useEffect, useRef, useState } from "react";
import { Animated, PanResponder, View, type ViewProps } from "react-native";
import { SCALE } from "@/lib/scale";
import { useTheme } from "@/theme";

/** Drag a panel down by its top to close it. `y` moves the panel (translateY); `handlers` go on its top area. Taps on buttons there still work. */
export function useSwipeDown(onClose: () => void, own?: Animated.Value, open?: boolean) {
  const [mine] = useState(() => new Animated.Value(0));
  const y = own ?? mine;
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => { if (open && !own) mine.setValue(0); }, [open, own, mine]);
  const [responder] = useState(() => {
    const back = () => Animated.spring(y, { toValue: 0, bounciness: 0, useNativeDriver: true }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => g.dy > 8 && g.dy > Math.abs(g.dx) * 1.5,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy / SCALE)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 90 || (g.vy > 0.8 && g.dy > 30)) Animated.timing(y, { toValue: 900, duration: 160, useNativeDriver: true }).start(() => close.current());
        else back();
      },
      onPanResponderTerminate: back,
    });
  });
  return { y, handlers: responder.panHandlers };
}

/** The grab bar at the top of a panel, with a tall enough area to take hold of. */
export function Grab({ style, ...props }: ViewProps) {
  const t = useTheme();
  return (
    <View {...props} style={[{ alignSelf: "stretch", alignItems: "center", paddingTop: 8, paddingBottom: 10 }, style]}>
      <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: t.line2 }} />
    </View>
  );
}
