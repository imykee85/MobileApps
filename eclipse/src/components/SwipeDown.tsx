import { useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import { Animated, ScrollView, View, type ScrollViewProps, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import { GestureDetector, GestureHandlerRootView, useNativeGesture, usePanGesture, useSimultaneousGestures } from "react-native-gesture-handler";
import { SCALE } from "@/lib/scale";
import { closesOnRelease } from "@/lib/swipe";
import { useTheme } from "@/theme";

// Drag a panel down from anywhere on it to close it, like the phone's own sheets. Wrap the panel's fixed parts (its head, a message box) in SwipeArea and its list in SwipeScroll:
// a list that has been scrolled goes back to its top first, and from the top the panel follows the finger. The phone's own touch system does the tracking, so it works beside
// a scrolling list. Each panel's window needs one SwipeRoot around it.
type Swipe = { y: Animated.Value; start: () => void; move: (dy: number) => void; end: (dy: number, vy: number) => void };

/** `y` moves the panel (translateY). A panel with its own slide-in passes its `own` value, and resets it when it opens. */
export function useSwipeDown({ open, onClose, own }: { open: boolean; onClose: () => void; own?: Animated.Value }): Swipe {
  const [mine] = useState(() => new Animated.Value(0));
  const y = own ?? mine;
  const now = useRef({ open, onClose });
  useEffect(() => { now.current = { open, onClose }; });
  useEffect(() => { if (open && !own) mine.setValue(0); }, [open, own, mine]);
  return useMemo(() => {
    const back = () => Animated.spring(y, { toValue: 0, bounciness: 0, useNativeDriver: true }).start();
    return {
      y,
      start: () => y.stopAnimation(),
      move: (dy) => y.setValue(Math.max(0, dy / SCALE)),
      end: (dy, vy) => {
        if (!closesOnRelease(dy, vy)) { back(); return; }
        Animated.timing(y, { toValue: 900, duration: 150, useNativeDriver: true }).start(() => {
          now.current.onClose();
          setTimeout(() => { if (now.current.open) back(); }, 300); // it stayed open (something in it is still working)
        });
      },
    };
  }, [y]);
}

/** One finger's pull on a panel. `ready` says, as the drag starts, whether this pull may move the panel. */
function usePull(swipe: Swipe, off: boolean, ready: () => boolean) {
  const from = useRef<number | null>(null);
  return usePanGesture({
    enabled: !off, runOnJS: true, disableReanimated: true,
    activeOffsetY: 8, failOffsetY: -8, failOffsetX: [-14, 14], // downwards only: a sideways pull (a slider, a row of chips) and an upwards one are left alone
    onActivate: (e) => { from.current = ready() ? e.translationY : null; if (from.current !== null) swipe.start(); },
    onUpdate: (e) => { if (from.current !== null) swipe.move(e.translationY - from.current); },
    onDeactivate: (e) => {
      if (from.current === null) return;
      const dy = e.translationY - from.current;
      from.current = null;
      swipe.end(e.canceled ? 0 : dy, e.canceled ? 0 : e.velocityY);
    },
    onFinalize: () => { if (from.current !== null) { from.current = null; swipe.end(0, 0); } }, // the phone took the touch away: the panel settles back
  });
}

export function SwipeRoot({ children }: { children: ReactNode }) { return <GestureHandlerRootView style={{ flex: 1 }}>{children}</GestureHandlerRootView>; }

/** A part of the panel that does not scroll. */
export function SwipeArea({ swipe, style, children }: { swipe: Swipe; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const pull = usePull(swipe, false, () => true);
  return <GestureDetector gesture={pull}><View collapsable={false} style={style}>{children}</View></GestureDetector>;
}

/** The panel's list. `off`: a finger inside it is busy with something else (drawing, turning a 3D view). */
export function SwipeScroll({ swipe, off = false, onScroll, ref, ...props }: ScrollViewProps & { swipe: Swipe; off?: boolean; ref?: Ref<React.ComponentRef<typeof ScrollView>> }) {
  const at = useRef(0);
  const pull = usePull(swipe, off, () => at.current <= 1);
  const scroll = useNativeGesture({});
  const both = useSimultaneousGestures(pull, scroll);
  return (
    <GestureDetector gesture={both}>
      <ScrollView ref={ref} {...props} bounces={false} overScrollMode="never" scrollEventThrottle={16} onScroll={(e) => { at.current = e.nativeEvent.contentOffset.y; onScroll?.(e); }} />
    </GestureDetector>
  );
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
