import { Link } from "expo-router";
import * as Linking from "expo-linking";
import { View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { SvgXml } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/AppText";
import { LOGO_XML } from "@/components/logo-xml";
import { LoopClip } from "@/components/LoopClip";
import { SocialButtons } from "@/components/SocialButtons";
import { API_URL } from "@/lib/config";

// The first screen when signed out: the website's astronaut clip full screen, the logo top left, the headline and the sign-in buttons at the bottom.
export default function Welcome() {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      <LoopClip local={require("../../../assets/video/hero.mp4")} localPoster={require("../../../assets/video/hero-poster.jpg")} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
      <Svg style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%" preserveAspectRatio="none" pointerEvents="none">
        <Defs>
          <LinearGradient id="f" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#000" stopOpacity="0.55" />
            <Stop offset="0.25" stopColor="#000" stopOpacity="0" />
            <Stop offset="0.55" stopColor="#000" stopOpacity="0.35" />
            <Stop offset="0.85" stopColor="#000" stopOpacity="0.92" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#f)" />
      </Svg>
      <View style={{ position: "absolute", top: insets.top + 14, left: 24, flexDirection: "row", alignItems: "center", gap: 12 }}>
        <SvgXml xml={LOGO_XML.replace(/__FG__/g, "#ffffff")} width={44} height={44} />
        <Text style={{ color: "#fff", fontSize: 30, fontWeight: "700", letterSpacing: -0.8 }}>Eclipse</Text>
      </View>
      <View style={{ flex: 1, justifyContent: "flex-end", paddingHorizontal: 24, paddingBottom: insets.bottom + 18 }}>
        <Text style={{ color: "#fff", fontSize: 40, lineHeight: 44, fontWeight: "700", letterSpacing: -1.2 }}>Turn your ideas into premium content.</Text>
        <Text style={{ color: "rgba(255,255,255,0.72)", fontSize: 17, lineHeight: 24, marginTop: 12, marginBottom: 26 }}>From a simple thought to finished work, all in one place.</Text>
        <SocialButtons welcome />
        <Link href="/sign-in" style={{ textAlign: "center", marginTop: 18, paddingVertical: 8 }}><Text style={{ color: "#fff", fontSize: 17, fontWeight: "600" }}>Continue with email</Text></Link>
        <Text style={{ color: "rgba(255,255,255,0.72)", fontSize: 13, lineHeight: 19, textAlign: "center", marginTop: 14 }}>
          By continuing, you agree to our <Text style={{ textDecorationLine: "underline", color: "#fff" }} onPress={() => Linking.openURL(`${API_URL}/terms`)}>Terms of Use</Text> and <Text style={{ textDecorationLine: "underline", color: "#fff" }} onPress={() => Linking.openURL(`${API_URL}/privacy`)}>Privacy Policy</Text>.
        </Text>
      </View>
    </View>
  );
}
