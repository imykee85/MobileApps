import * as Linking from "expo-linking";
import { Headset, Mail } from "lucide-react-native";
import { useRouter, type Href } from "expo-router";
import { Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { Page } from "@/components/Shell";
import { API_URL } from "@/lib/config";
import { useTheme } from "@/theme";

// Support, copied from the web's SupportView. The address is the website's contact email (a Config value there); it is read from the site.
const TOPICS: { title: string; text: string; href: Href | string; cta: string }[] = [
  { title: "Credits and billing", text: "Your balance, plan, top-ups, cards and invoices.", href: { pathname: "/settings", params: { tab: "billing" } }, cta: "Open Billing" },
  { title: "Cancel your plan", text: "Cancel at the end of the period you have paid for.", href: { pathname: "/settings", params: { tab: "billing" } }, cta: "Open Billing" },
  { title: "Your account", text: "Name, password, language and deleting your account.", href: "/settings", cta: "Open Settings" },
  { title: "Terms and privacy", text: "How Eclipse works with your data and your creations.", href: `${API_URL}/terms`, cta: "Read the Terms" },
];

export default function Support() {
  const t = useTheme();
  const router = useRouter();
  const email = process.env.EXPO_PUBLIC_CONTACT_EMAIL ?? "";
  const card = { gap: 16, padding: 16, borderWidth: 1, borderColor: t.line2, borderRadius: 14, backgroundColor: t.card };
  const btn = { height: 40, borderRadius: 20, borderWidth: 1, borderColor: t.line2, alignItems: "center" as const, justifyContent: "center" as const, flexDirection: "row" as const, gap: 6 };
  return (
    <Page title="Support" account>
      <View style={[card, { flexDirection: "row", alignItems: "center", marginTop: 4 }]}>
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: "#c00707", alignItems: "center", justifyContent: "center" }}><Headset size={22} color="#fff" /></View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.fg, fontSize: 16, fontWeight: "600" }}>Contact support</Text>
          <Text style={{ color: t.muted, fontSize: 14, lineHeight: 21, marginTop: 4 }}>{email ? `Write to ${email} and include what you were doing and the page you were on.` : "The support address is not set up yet."}</Text>
        </View>
      </View>
      {email ? <Pressable onPress={() => Linking.openURL(`mailto:${email}?subject=Eclipse%20support`)} style={[btn, { paddingHorizontal: 16 }]}><Mail size={15} color={t.fg} /><Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>Email us</Text></Pressable> : null}
      {TOPICS.map((x) => (
        <View key={x.title} style={card}>
          <View><Text style={{ color: t.fg, fontSize: 16, fontWeight: "600" }}>{x.title}</Text><Text style={{ color: t.muted, fontSize: 14, lineHeight: 21, marginTop: 4 }}>{x.text}</Text></View>
          <Pressable onPress={() => (typeof x.href === "string" && x.href.startsWith("http") ? Linking.openURL(x.href) : router.push(x.href as Href))} style={btn}><Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>{x.cta}</Text></Pressable>
        </View>
      ))}
    </Page>
  );
}
