import { useRouter } from "expo-router";
import * as Linking from "expo-linking";
import { StatusBar } from "expo-status-bar";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/AppText";
import { LoopClip } from "@/components/LoopClip";
import { WhyEclipse } from "@/components/WhyEclipse";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { SocialButtons } from "@/components/SocialButtons";
import { ForceDark } from "@/theme";
import { API_URL } from "@/lib/config";
import { SCALE } from "@/lib/scale";

// Every size on this screen was drawn on the website's 760-unit phone layout; s() turns it into this layout's units, so the text is drawn once at its real size (sharp) and not shrunk twice.
const s = (n: number) => Math.round(n * SCALE * 10) / 10;

// The first screen when signed out: a panel at the top with a curved bottom (like the website's hero) and a black area below with the sign-in buttons. Always dark, with the red Apple button.
export default function Welcome() {
  return <ForceDark><Inner /></ForceDark>;
}

function Inner() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const link = { textDecorationLine: "underline" as const, color: "#f5f5f5", fontSize: s(20), lineHeight: s(28), fontFamily: "Inter_400Regular" };
  return (
    <View style={{ flex: 1, backgroundColor: "#000", overflow: "hidden" }}>
      <StatusBar style="light" />
      <View style={{ width: "100%", marginTop: -s(6), paddingTop: s(6), aspectRatio: 1 / 1.51, backgroundColor: "#000", borderBottomLeftRadius: s(40), borderBottomRightRadius: s(40), overflow: "hidden" }}>
        {/* the video gets its own rounded clip (iPhone does not clip a playing video to its parent's corners), and the wash sits on top of it, reaching the bottom edge */}
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderBottomLeftRadius: s(40), borderBottomRightRadius: s(40), overflow: "hidden" }}>
          <LoopClip local={require("../../../assets/video/hero.mp4")} localPoster={require("../../../assets/video/hero-poster.jpg")} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
          {/* the website's soft dark wash over the picture, so the words read; */}
          <Svg style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%" preserveAspectRatio="none" pointerEvents="none">
            <Defs><LinearGradient id="w" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#000" stopOpacity="0.48" /><Stop offset="0.45" stopColor="#000" stopOpacity="0.28" /><Stop offset="1" stopColor="#000" stopOpacity="0.55" /></LinearGradient></Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#w)" />
          </Svg>
        </View>
        <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, justifyContent: "center", alignItems: "center", paddingHorizontal: s(38) }}>
          <Text adjustsFontSizeToFit numberOfLines={1} style={{ color: "#fff", fontSize: s(82), lineHeight: s(86), fontFamily: "Inter_700Bold", letterSpacing: s(-4.5), textAlign: "center" }}>Eclipse Studio</Text>
          <Text style={{ color: "#f2efea", fontSize: s(29), fontFamily: "Inter_500Medium", textAlign: "center", marginTop: s(14) }}>AI Creative Suite</Text>
          <Text style={{ color: "#d1cec9", fontSize: s(23), lineHeight: s(32), fontFamily: "Inter_400Regular", textAlign: "center", marginTop: s(14) }}>Turn your ideas into premium content, from a simple thought to finished work, with control over every detail, all in one place.</Text>
        </View>
        <View style={{ position: "absolute", left: 0, right: 0, bottom: s(44), alignItems: "center" }}><WhyEclipse /></View>
      </View>
      <View style={{ flex: 1, justifyContent: "flex-end", paddingHorizontal: s(43), paddingBottom: insets.bottom + s(56) }}>
        <SocialButtons welcome />
        <Pressable onPress={() => router.push("/sign-in")} style={{ alignItems: "center", marginTop: s(18), paddingVertical: s(8) }}><Text style={{ color: "#f5f5f5", fontSize: s(23), fontFamily: "Inter_600SemiBold" }}>Continue with email</Text></Pressable>
        <Text style={{ color: "#a09b94", fontSize: s(20), lineHeight: s(28), fontFamily: "Inter_400Regular", textAlign: "center", marginTop: s(14) }}>
          By continuing, you agree to our <Text style={link} onPress={() => Linking.openURL(`${API_URL}/terms`)}>Terms of Use</Text> and <Text style={link} onPress={() => Linking.openURL(`${API_URL}/privacy`)}>Privacy Policy</Text>.
        </Text>
      </View>
    </View>
  );
}
