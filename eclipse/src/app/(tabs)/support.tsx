import * as Linking from "expo-linking";
import { Headset, Mail, Star } from "lucide-react-native";
import { useRouter, type Href } from "expo-router";
import { Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { Page } from "@/components/Shell";
import { leftPanel } from "@/lib/panel-return";
import { useTheme } from "@/theme";

// Support, copied from the web's SupportView. The address is the website's contact email (a Config value there); it is read from the site.
const TOPICS: { title: string; text: string; href: Href | string; cta: string }[] = [
  { title: "Credits and billing", text: "See your credit balance and history, change your plan, top up credits, and manage the cards or purchases linked to your account.", href: { pathname: "/settings", params: { tab: "billing" } }, cta: "Open Billing" },
  { title: "Cancel your plan", text: "Your plan stays active until the end of the period you have paid for, and the credits you have left stay yours until then. Subscriptions bought in the app are cancelled in your Apple ID settings.", href: { pathname: "/settings", params: { tab: "billing" } }, cta: "Open Billing" },
  { title: "Your account", text: "Change your name, password and language, check your account security, or delete your account and everything in it.", href: "/settings", cta: "Open Settings" },
  { title: "Teams and sharing", text: "Create a team to share credits, projects and the Library with the people you work with, and switch between your personal and team workspace.", href: { pathname: "/settings", params: { tab: "team" } }, cta: "Open Team settings" },
];
const REVIEW_URL = "itms-apps://apps.apple.com/app/id6844403491?action=write-review";

export default function Support() {
  const t = useTheme();
  const router = useRouter();
  const email = process.env.EXPO_PUBLIC_CONTACT_EMAIL ?? "cosmoslabsai@outlook.com";
  const card = { gap: 16, padding: 16, borderWidth: 1, borderColor: t.line2, borderRadius: 14, backgroundColor: t.card };
  const btn = { height: 40, borderRadius: 20, borderWidth: 1, borderColor: t.line2, alignItems: "center" as const, justifyContent: "center" as const, flexDirection: "row" as const, gap: 6 };
  return (
    <Page title="Support" account>
      <View style={[card, { flexDirection: "row", alignItems: "center", marginTop: 4 }]}>
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}><Headset size={22} color={t.onAccent} /></View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.fg, fontSize: 16, fontWeight: "600" }}>Contact support</Text>
          <Text style={{ color: t.muted, fontSize: 14, lineHeight: 21, marginTop: 4 }}>Email us and include what you were doing, the page you were on and, if you can, a screenshot. It helps us find the problem faster.</Text>
        </View>
      </View>
      <Pressable onPress={() => Linking.openURL(`mailto:${email}?subject=Eclipse%20support`)} style={[btn, { paddingHorizontal: 16 }]}><Mail size={15} color={t.fg} /><Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>Email support</Text></Pressable>
      <View style={card}>
        <View><Text style={{ color: t.fg, fontSize: 16, fontWeight: "600" }}>Rate Eclipse</Text><Text style={{ color: t.muted, fontSize: 14, lineHeight: 21, marginTop: 4 }}>Enjoying Eclipse? A rating on the App Store helps other creators find it.</Text></View>
        <Pressable onPress={() => Linking.openURL(REVIEW_URL)} style={btn}><Star size={15} color={t.fg} /><Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>Rate on the App Store</Text></Pressable>
      </View>
      {TOPICS.map((x) => (
        <View key={x.title} style={card}>
          <View><Text style={{ color: t.fg, fontSize: 16, fontWeight: "600" }}>{x.title}</Text><Text style={{ color: t.muted, fontSize: 14, lineHeight: 21, marginTop: 4 }}>{x.text}</Text></View>
          <Pressable onPress={() => (typeof x.href === "string" && x.href.startsWith("http") ? Linking.openURL(x.href) : (leftPanel("/support", "/settings", false), router.push(x.href as Href)))} style={btn}><Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>{x.cta}</Text></Pressable>
        </View>
      ))}
    </Page>
  );
}
