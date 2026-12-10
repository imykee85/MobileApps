import { Link } from "expo-router";
import * as Linking from "expo-linking";
import { useWindowDimensions, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { SCALE } from "@/lib/scale";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/AppText";
import { LoopClip } from "@/components/LoopClip";
import { WhyEclipse } from "@/components/WhyEclipse";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { SocialButtons } from "@/components/SocialButtons";
import { useTheme } from "@/theme";
import { API_URL } from "@/lib/config";

// The first screen when signed out: a panel at the top with a curved bottom (like the website's hero) and a plain area below with the sign-in buttons.
// This screen was designed on a layout 1/SCALE wider than the app's 570 units, so it is drawn at that width and shrunk to fit, the same way the root shrinks everything.
export default function Welcome() {
  const { width, height } = useWindowDimensions();
  const real = useSafeAreaInsets();
  const w = width / SCALE / SCALE, h = height / SCALE / SCALE;
  const k = SCALE;
  return (
    <View style={{ flex: 1, overflow: "hidden" }}>
      <View style={{ width: w, height: h, transform: [{ translateX: -(w - width / SCALE) / 2 }, { translateY: -(h - height / SCALE) / 2 }, { scale: k }] }}>
        <SafeAreaInsetsContext.Provider value={{ top: real.top / SCALE, bottom: real.bottom / SCALE, left: 0, right: 0 }}><Inner /></SafeAreaInsetsContext.Provider>
      </View>
    </View>
  );
}

function Inner() {
  const insets = useSafeAreaInsets();
  const t = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: t.mode === "dark" ? "#000" : "#ffffff" }}>
      <View style={{ width: "100%", aspectRatio: 1 / 1.51, backgroundColor: t.mode === "dark" ? "#1a1a1a" : "#000", borderBottomLeftRadius: 40, borderBottomRightRadius: 40, overflow: "hidden" }}>
        <LoopClip local={require("../../../assets/video/hero.mp4")} localPoster={require("../../../assets/video/hero-poster.jpg")} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
        {/* the website's soft dark wash over the picture, so the words read */}
        <Svg style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%" preserveAspectRatio="none" pointerEvents="none">
          <Defs><LinearGradient id="w" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#000" stopOpacity="0.48" /><Stop offset="0.45" stopColor="#000" stopOpacity="0.28" /><Stop offset="1" stopColor="#000" stopOpacity="0.55" /></LinearGradient></Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#w)" />
        </Svg>
        <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, justifyContent: "center", alignItems: "center", paddingHorizontal: 38 }}>
          <Text adjustsFontSizeToFit numberOfLines={1} style={{ color: "#fff", fontSize: 82, lineHeight: 86, fontFamily: "Inter_700Bold", letterSpacing: -4.5, textAlign: "center" }}>Eclipse Studio</Text>
          <Text style={{ color: "#f2efea", fontSize: 29, fontFamily: "Inter_500Medium", textAlign: "center", marginTop: 14 }}>AI Creative Suite</Text>
          <Text style={{ color: "#d1cec9", fontSize: 23, lineHeight: 32, fontFamily: "Inter_400Regular", textAlign: "center", marginTop: 14 }}>Turn your ideas into premium content, from a simple thought to finished work, with control over every detail, all in one place.</Text>
        </View>
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 44, alignItems: "center" }}><WhyEclipse /></View>
      </View>
      <View style={{ flex: 1, justifyContent: "flex-end", paddingHorizontal: 43, paddingBottom: insets.bottom + 56 }}>
        <SocialButtons welcome />
        <Link href="/sign-in" style={{ textAlign: "center", marginTop: 18, paddingVertical: 8 }}><Text style={{ color: t.fg, fontSize: 23, fontFamily: "Inter_600SemiBold" }}>Continue with email</Text></Link>
        <Text style={{ color: t.muted, fontSize: 20, lineHeight: 28, textAlign: "center", marginTop: 14 }}>
          By continuing, you agree to our <Text style={{ textDecorationLine: "underline", color: t.fg, fontSize: 20, lineHeight: 28 }} onPress={() => Linking.openURL(`${API_URL}/terms`)}>Terms of Use</Text> and <Text style={{ textDecorationLine: "underline", color: t.fg, fontSize: 20, lineHeight: 28 }} onPress={() => Linking.openURL(`${API_URL}/privacy`)}>Privacy Policy</Text>.
        </Text>
      </View>
    </View>
  );
}
