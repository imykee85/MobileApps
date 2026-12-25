import { useEffect, useMemo, useState } from "react";
import { Animated, Easing, Text as RNText, View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

// The Templates list's small previews: each one plays a short loop that shows what the template does (a bold word growing, a logo drawn and revealed, cards flying in, a number counting up,
// a title bar wiping in, a sale stamp, bars rising, drifting colour). 16:9, 120 wide, on the app's red and off-white.
const W = 120, H = 67.5, RED = "#c00707", WHITE = "#f4f1ed", DARK = "#3a3a40";
const range = (p: Animated.Value, a: number[], b: number[]) => p.interpolate({ inputRange: a, outputRange: b, extrapolate: "clamp" });
const css = (n: number) => Easing.bezier(0.2, 0.8, 0.2, 1)(n);

export function TemplateArt({ id }: { id: string }) {
  const p = useMemo(() => new Animated.Value(0), []);
  const [count, setCount] = useState(0);
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(p, { toValue: 1, duration: id === "loop" ? 6000 : 3200, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [p, id]);
  useEffect(() => {
    if (id !== "stats") return;
    const sub = p.addListener(({ value }) => setCount(Math.round(100 * css(Math.min(1, Math.max(0, (value - 0.05) / 0.55))))));
    return () => p.removeListener(sub);
  }, [p, id]);
  const abs = (style: object) => ({ position: "absolute" as const, ...style });
  let art: React.ReactNode = null;

  if (id === "kinetic") {
    // "GO" grows and splits, "BEYOND" rolls in
    art = <>
      <Animated.View style={abs({ left: 0, right: 0, top: 14, alignItems: "center", opacity: range(p, [0, 0.05, 0.4, 0.5], [0, 1, 1, 0]), transform: [{ scale: range(p, [0, 0.35], [0.5, 1.5]) }] })}><RNText allowFontScaling={false} style={{ color: WHITE, fontSize: 26, fontWeight: "900", letterSpacing: -1 }}>GO</RNText></Animated.View>
      <Animated.View style={abs({ left: 0, right: 0, top: 18, alignItems: "center", opacity: range(p, [0.45, 0.55, 0.9, 1], [0, 1, 1, 0]), transform: [{ translateX: range(p, [0.45, 0.6], [60, 0]) }] })}><RNText allowFontScaling={false} style={{ color: RED, fontSize: 20, fontWeight: "900", letterSpacing: 1 }}>BEYOND</RNText></Animated.View>
      <Animated.View style={abs({ left: 18, bottom: 10, height: 4, borderRadius: 2, backgroundColor: WHITE, width: range(p, [0.55, 0.85], [0, 84]), opacity: range(p, [0.9, 1], [1, 0]) })} />
    </>;
  } else if (id === "logo") {
    art = <>
      <Animated.View style={abs({ left: W / 2 - 14, top: 8, width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: WHITE, opacity: range(p, [0, 0.05, 0.9, 1], [0, 1, 1, 0]), transform: [{ scale: range(p, [0, 0.3], [0, 1]) }] })} />
      <Animated.View style={abs({ left: W / 2 - 7, top: 15, width: 14, height: 14, borderRadius: 7, backgroundColor: RED, opacity: range(p, [0.3, 0.45, 0.9, 1], [0, 1, 1, 0]), transform: [{ translateY: range(p, [0.3, 0.45], [6, 0]) }] })} />
      <Animated.View style={abs({ left: W / 2 - 24, top: 46, height: 6, borderRadius: 3, backgroundColor: WHITE, width: range(p, [0.5, 0.8], [0, 48]), opacity: range(p, [0.9, 1], [1, 0]) })} />
    </>;
  } else if (id === "launch") {
    art = <>
      {[0, 1, 2].map((k) => <Animated.View key={k} style={abs({ left: 12 + k * 34, top: 10, width: 30, height: 26, borderRadius: 5, backgroundColor: k === 1 ? RED : DARK, opacity: range(p, [0.08 + k * 0.12, 0.2 + k * 0.12, 0.9, 1], [0, 1, 1, 0]), transform: [{ translateX: range(p, [0.08 + k * 0.12, 0.28 + k * 0.12], [50, 0]) }, { translateY: range(p, [0.08 + k * 0.12, 0.28 + k * 0.12], [8, 0]) }] })} />)}
      <Animated.View style={abs({ left: 12, top: 44, height: 7, borderRadius: 3, backgroundColor: WHITE, width: range(p, [0.5, 0.7], [0, 76]), opacity: range(p, [0.9, 1], [1, 0]) })} />
      <Animated.View style={abs({ left: 12, top: 55, height: 5, borderRadius: 2.5, backgroundColor: RED, width: range(p, [0.65, 0.8], [0, 34]), opacity: range(p, [0.9, 1], [1, 0]) })} />
    </>;
  } else if (id === "stats") {
    art = <>
      <View style={abs({ left: 0, right: 0, top: 14, alignItems: "center" })}><RNText allowFontScaling={false} style={{ color: WHITE, fontSize: 24, fontWeight: "800", fontVariant: ["tabular-nums"] }}>{count}K</RNText></View>
      {[0, 1, 2, 3, 4, 5].map((k) => {
        const ang = (k / 6) * Math.PI * 2;
        return <Animated.View key={k} style={abs({ left: W / 2 - 2, top: 27, width: 4, height: 4, borderRadius: 2, backgroundColor: k % 2 ? RED : WHITE, opacity: range(p, [0.6, 0.65, 0.9], [0, 1, 0]), transform: [{ translateX: range(p, [0.6, 0.9], [0, Math.cos(ang) * 44]) }, { translateY: range(p, [0.6, 0.9], [0, Math.sin(ang) * 22]) }] })} />;
      })}
      <Animated.View style={abs({ left: W / 2 - 22, top: 52, height: 4, borderRadius: 2, backgroundColor: DARK, width: range(p, [0.7, 0.95], [0, 44]) })} />
    </>;
  } else if (id === "lower") {
    art = <>
      <Animated.View style={abs({ left: 10, bottom: 14, width: 5, height: 22, borderRadius: 2, backgroundColor: RED, opacity: range(p, [0, 0.05, 0.85, 0.95], [0, 1, 1, 0]), transform: [{ scaleY: range(p, [0, 0.15], [0, 1]) }] })} />
      <Animated.View style={abs({ left: 18, bottom: 28, height: 8, borderRadius: 3, backgroundColor: WHITE, width: range(p, [0.12, 0.35], [0, 62]), opacity: range(p, [0.8, 0.92], [1, 0]) })} />
      <Animated.View style={abs({ left: 18, bottom: 16, height: 6, borderRadius: 3, backgroundColor: "#b9b6b1", width: range(p, [0.25, 0.45], [0, 42]), opacity: range(p, [0.8, 0.92], [1, 0]) })} />
    </>;
  } else if (id === "story") {
    // a vertical promo: the two lines bounce in, the stamp lands, the swipe-up arrow rises
    art = <>
      <Animated.View style={abs({ left: 0, right: 0, top: 6, alignItems: "center", opacity: range(p, [0, 0.08, 0.92, 1], [0, 1, 1, 0]), transform: [{ translateY: range(p, [0, 0.12, 0.2, 0.28], [-30, 6, -3, 0]) }] })}><RNText allowFontScaling={false} style={{ color: WHITE, fontSize: 14, fontWeight: "900", letterSpacing: 0.5 }}>SUMMER</RNText></Animated.View>
      <Animated.View style={abs({ left: 0, right: 0, top: 22, alignItems: "center", opacity: range(p, [0.1, 0.18, 0.92, 1], [0, 1, 1, 0]), transform: [{ translateY: range(p, [0.1, 0.22, 0.3, 0.38], [-30, 6, -3, 0]) }] })}><RNText allowFontScaling={false} style={{ color: WHITE, fontSize: 14, fontWeight: "900", letterSpacing: 0.5 }}>SALE</RNText></Animated.View>
      <Animated.View style={abs({ left: W / 2 - 26, top: 40, width: 52, height: 14, borderRadius: 3, backgroundColor: RED, alignItems: "center", justifyContent: "center", opacity: range(p, [0.4, 0.45, 0.92, 1], [0, 1, 1, 0]), transform: [{ scale: range(p, [0.4, 0.5], [2.2, 1]) }, { rotate: "-4deg" }] })}><RNText allowFontScaling={false} style={{ color: WHITE, fontSize: 9, fontWeight: "900" }}>50% OFF</RNText></Animated.View>
      <Animated.View style={abs({ right: 10, bottom: 4, width: 8, height: 8, borderTopWidth: 2, borderLeftWidth: 2, borderColor: WHITE, opacity: range(p, [0.6, 0.7, 0.95], [0, 1, 0]), transform: [{ rotate: "45deg" }, { translateY: range(p, [0.6, 0.95], [4, -8]) }] })} />
    </>;
  } else if (id === "chart") {
    const bars = [0.35, 0.5, 0.45, 0.7, 0.85, 1];
    art = <>
      {bars.map((v, k) => <Animated.View key={k} style={abs({ left: 12 + k * 17, bottom: 10, width: 11, height: 42 * v, borderRadius: 2, backgroundColor: k === bars.length - 1 ? RED : WHITE, transform: [{ translateY: range(p, [0.05 + k * 0.08, 0.2 + k * 0.08], [42 * v / 2, 0]) }, { scaleY: range(p, [0.05 + k * 0.08, 0.2 + k * 0.08], [0.001, 1]) }], opacity: range(p, [0.92, 1], [1, 0]) })} />)}
      <Animated.View style={abs({ left: 14, bottom: 30, height: 2, width: range(p, [0.55, 0.85], [0, 90]), backgroundColor: RED, borderRadius: 1, transform: [{ rotate: "-17deg" }], opacity: range(p, [0.92, 1], [1, 0]) })} />
    </>;
  } else if (id === "loop") {
    art = <>
      <Svg width="100%" height="100%" viewBox="0 0 160 90" preserveAspectRatio="none" style={{ position: "absolute" }}>
        <Defs>
          <RadialGradient id="la" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#7a1414" stopOpacity="1" /><Stop offset="1" stopColor="#7a1414" stopOpacity="0" /></RadialGradient>
          <RadialGradient id="lb" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#2e2e4e" stopOpacity="1" /><Stop offset="1" stopColor="#2e2e4e" stopOpacity="0" /></RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="160" height="90" fill="#111111" />
      </Svg>
      <Animated.View style={abs({ left: -10, top: -14, width: 90, height: 90, transform: [{ translateX: range(p, [0, 0.5, 1], [0, 30, 0]) }, { translateY: range(p, [0, 0.5, 1], [0, 14, 0]) }] })}><Svg width="100%" height="100%" viewBox="0 0 100 100"><Rect width="100" height="100" fill="url(#la)" /></Svg></Animated.View>
      <Animated.View style={abs({ left: 50, top: -4, width: 90, height: 90, transform: [{ translateX: range(p, [0, 0.5, 1], [0, -30, 0]) }, { translateY: range(p, [0, 0.5, 1], [0, -12, 0]) }] })}><Svg width="100%" height="100%" viewBox="0 0 100 100"><Rect width="100" height="100" fill="url(#lb)" /></Svg></Animated.View>
      {[0, 1, 2, 3, 4].map((k) => <Animated.View key={k} style={abs({ left: 14 + k * 24, bottom: 4, width: 3, height: 3, borderRadius: 1.5, backgroundColor: "rgba(255,255,255,.55)", transform: [{ translateY: range(p, [(k * 0.17) % 1, 1], [0, -58]) }], opacity: 0.8 })} />)}
    </>;
  }
  return <View style={{ width: W, height: H, borderRadius: 10, overflow: "hidden", backgroundColor: "#111" }}>{art}</View>;
}
