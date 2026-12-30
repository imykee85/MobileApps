// The sign-in / sign-up card, laid out like the web app's login: faint creative icons on the page, a centred card with the logo, a lower-case heading, Google first, then email.
import { Image } from "expo-image";
import { Camera, ChevronLeft, Moon, Palette, Satellite, Sun } from "lucide-react-native";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/AppText";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LogoMark } from "@/components/LogoMark";
import { useKeyboard } from "@/components/ScaleView";
import { useTheme, useThemePref } from "@/theme";
import { AuthLook, web } from "@/components/ui";

export function AuthShell({ title, subtitle, children, back, photo }: { title: string; subtitle: string; children: ReactNode; back?: boolean; photo?: number }) {
  const t = useTheme();
  const { setPref } = useThemePref();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const kb = useKeyboard();
  const faint = t.mode === "dark" ? "rgba(255,255,255,0.07)" : "rgba(60,40,20,0.10)";
  const page = t.mode === "dark" ? "#000000" : "#faf8f5";
  const card = t.mode === "dark" ? "#141414" : "#ffffff";
  return (
    <View style={{ flex: 1, backgroundColor: page }}>
      {photo != null ? <Image source={photo} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" pointerEvents="none" /> : null}
      {/* faint background icons (not drawn over a photo) */}
      {photo == null ? (<>
      <View pointerEvents="none" style={{ position: "absolute", top: insets.top + 30, left: "50%", marginLeft: -50, width: 100, height: 100, borderRadius: 50, backgroundColor: faint }}>
        <View style={{ position: "absolute", top: 26, left: 30, width: 7, height: 22, borderRadius: 4, backgroundColor: page, transform: [{ rotate: "-20deg" }] }} />
        <View style={{ position: "absolute", top: 26, left: 56, width: 7, height: 22, borderRadius: 4, backgroundColor: page, transform: [{ rotate: "-20deg" }] }} />
      </View>
      <View pointerEvents="none" style={{ position: "absolute", right: -40, top: "26%" }}><Palette size={150} color={faint} strokeWidth={1.4} /></View>
      <View pointerEvents="none" style={{ position: "absolute", left: -50, top: "58%" }}><Camera size={170} color={faint} strokeWidth={1.4} /></View>
      <View pointerEvents="none" style={{ position: "absolute", bottom: 20, left: "30%" }}><Satellite size={120} color={faint} strokeWidth={1.4} /></View>
      </>) : null}

      <View style={{ position: "absolute", top: insets.top + 10, left: 18, right: 18, flexDirection: "row", justifyContent: "space-between", zIndex: 5 }}>
        {back ? <Pressable hitSlop={12} onPress={() => (router.canGoBack() ? router.back() : router.replace("/welcome"))} style={{ padding: 6 }}><ChevronLeft size={26} color={photo ? "#ffffff" : t.fg} /></Pressable> : <View />}
        <Pressable onPress={() => setPref(t.mode === "dark" ? "light" : "dark")} style={{ width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: photo != null ? "rgba(255,255,255,0.3)" : t.line2, alignItems: "center", justifyContent: "center", backgroundColor: photo != null ? "rgba(0,0,0,0.35)" : "transparent" }}>
          {t.mode === "dark" ? <Moon size={16} color={photo != null ? "#ffffff" : t.fg} /> : <Sun size={16} color={photo != null ? "#ffffff" : t.fg} />}
        </Pressable>
      </View>

      <View style={{ flex: 1, paddingBottom: kb }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 16, paddingTop: insets.top + 60, paddingBottom: insets.bottom + 30 }} keyboardShouldPersistTaps="handled">
          {/* the website's card: 420 wide at most, 40 / 36 / 32 inside */}
          <AuthLook.Provider value>
            <View style={{ width: "100%", maxWidth: 420, alignSelf: "center", backgroundColor: card, borderRadius: 18, paddingTop: 40, paddingHorizontal: 36, paddingBottom: 32, gap: 16, borderWidth: 1, borderColor: t.line, shadowColor: "#000", shadowOpacity: t.mode === "dark" ? 0 : 0.08, shadowRadius: 24, shadowOffset: { width: 0, height: 10 } }}>
              <View style={{ alignItems: "center", gap: 8 }}>
                <LogoMark size={56} />
                {/* the same size as the web app's login heading (.auth-card h1); naming the font keeps AppText from snapping it */}
                <Text style={{ color: t.fg, fontFamily: "Inter_700Bold", fontSize: 32, lineHeight: 39, letterSpacing: -0.64, textAlign: "center", textTransform: "lowercase" }}>{title}</Text>
                <Text style={[web(14, 400, 21), { color: t.muted, textAlign: "center" }]}>{subtitle}</Text>
              </View>
              {children}
            </View>
          </AuthLook.Provider>
        </ScrollView>
      </View>
    </View>
  );
}

export const Divider = ({ label }: { label: string }) => {
  const t = useTheme();
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 6 }}><View style={{ flex: 1, height: 1, backgroundColor: t.line }} /><Text style={[web(12), { color: t.muted }]}>{label}</Text><View style={{ flex: 1, height: 1, backgroundColor: t.line }} /></View>;
};
