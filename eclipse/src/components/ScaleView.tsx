import { useEffect, useState, type ReactNode } from "react";
import { Keyboard, Platform, useWindowDimensions, View } from "react-native";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";
import { SCALE } from "@/lib/scale";

/** Draws its children at the web phone layout's size: SCALE times smaller, filling the screen. Used once at the root and once inside each Modal (a Modal is a separate native window). */
export function ScaleView({ children, insets = false }: { children: ReactNode; insets?: boolean }) {
  const { width, height } = useWindowDimensions();
  const real = useSafeAreaInsets();
  const w = width / SCALE, h = height / SCALE;
  const body = (
    <View style={{ width: w, height: h, transform: [{ translateX: -(w - width) / 2 }, { translateY: -(h - height) / 2 }, { scale: SCALE }] }}>
      {children}
    </View>
  );
  // Safe-area insets are in screen points; inside the scaled view they must be in the scaled unit.
  return insets ? <SafeAreaInsetsContext.Provider value={{ top: real.top / SCALE, bottom: real.bottom / SCALE, left: real.left / SCALE, right: real.right / SCALE }}>{body}</SafeAreaInsetsContext.Provider> : body;
}

/** The keyboard's height in the scaled unit (0 while closed). iOS only: Android resizes the window itself. */
export function useKeyboard(): number {
  const [h, setH] = useState(0);
  useEffect(() => {
    if (Platform.OS !== "ios") return;
    const a = Keyboard.addListener("keyboardWillChangeFrame", (e) => setH(e.endCoordinates.screenY >= e.endCoordinates.height + 0 && e.endCoordinates.height > 0 ? e.endCoordinates.height / SCALE : 0));
    const b = Keyboard.addListener("keyboardWillHide", () => setH(0));
    return () => { a.remove(); b.remove(); };
  }, []);
  return h;
}
