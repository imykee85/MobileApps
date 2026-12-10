import { Link } from "expo-router";
import * as Linking from "expo-linking";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/AppText";
import { LoopClip } from "@/components/LoopClip";
import { SocialButtons } from "@/components/SocialButtons";
import { useTheme } from "@/theme";
import { API_URL } from "@/lib/config";

// The first screen when signed out: a panel at the top with a curved bottom (like the website's hero) and a plain area below with the sign-in buttons.
export default function Welcome() {
  const insets = useSafeAreaInsets();
  const t = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: t.mode === "dark" ? "#000" : "#ffffff" }}>
      <View style={{ width: "100%", aspectRatio: 1 / 1.51, backgroundColor: t.mode === "dark" ? "#1a1a1a" : "#000", borderBottomLeftRadius: 40, borderBottomRightRadius: 40, overflow: "hidden" }}>
        <LoopClip local={require("../../../assets/video/hero.mp4")} localPoster={require("../../../assets/video/hero-poster.jpg")} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
      </View>
      <View style={{ flex: 1, justifyContent: "flex-end", paddingHorizontal: 51, paddingBottom: insets.bottom + 56 }}>
        <SocialButtons welcome />
        <Link href="/sign-in" style={{ textAlign: "center", marginTop: 18, paddingVertical: 8 }}><Text style={{ color: t.fg, fontSize: 25, fontFamily: "Inter_600SemiBold" }}>Continue with email</Text></Link>
        <Text style={{ color: t.muted, fontSize: 20, lineHeight: 28, textAlign: "center", marginTop: 14 }}>
          By continuing, you agree to our <Text style={{ textDecorationLine: "underline", color: t.fg, fontSize: 20, lineHeight: 28 }} onPress={() => Linking.openURL(`${API_URL}/terms`)}>Terms of Use</Text> and <Text style={{ textDecorationLine: "underline", color: t.fg, fontSize: 20, lineHeight: 28 }} onPress={() => Linking.openURL(`${API_URL}/privacy`)}>Privacy Policy</Text>.
        </Text>
      </View>
    </View>
  );
}
