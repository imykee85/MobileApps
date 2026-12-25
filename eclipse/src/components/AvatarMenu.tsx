import { Grab, useSwipeDown } from "@/components/SwipeDown";
import { useOrganization, useOrganizationList, useUser } from "@clerk/expo";
import { Image } from "expo-image";
import { Award, ChevronDown, ArrowUpRight, ChevronRight, FileText, GraduationCap, Headset, LayoutGrid, Lock, Mail, Package, Settings, SlidersHorizontal, User as UserIcon, X } from "lucide-react-native";
import { type Href } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, Linking, Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Text } from "@/components/AppText";
import { BrandLogo } from "@/components/BrandLogo";
import { ListRow, Sheet } from "@/components/kit";
import { ScaleView } from "@/components/ScaleView";
import { useApi } from "@/lib/api";
import { Alert } from "@/components/AppAlert";
import * as WebBrowser from "expo-web-browser";
import { credits as toCredits } from "@/lib/hooks";
import { pt, SCALE } from "@/lib/scale";
import { LogoMark } from "@/components/LogoMark";
import Constants from "expo-constants";
import { PLAN_NAME, useAccess } from "@/lib/use-access";
import { useTheme } from "@/theme";
import { API_URL } from "@/lib/config";

// The account sheet: rises from the bottom with your avatar, workspace, credits, an upgrade card and your account details, then the account pages.
const NEXT: Record<string, { name: string; credits: number } | undefined> = { free: { name: "Starter", credits: 150 }, starter: { name: "Growth", credits: 400 }, growth: { name: "Scale", credits: 1500 } };

function Group({ title, children }: { title?: string; children: React.ReactNode[] }) {
  const t = useTheme();
  return (
    <View style={{ marginTop: 22 }}>
      {title ? <Text style={{ color: t.muted, fontSize: 15, marginLeft: 16, marginBottom: 8 }}>{title}</Text> : null}
      <View style={{ borderRadius: 22, backgroundColor: t.card, borderWidth: 1, borderColor: t.line2, overflow: "hidden" }}>
        {children.filter(Boolean).map((k, i) => <View key={i}>{i > 0 ? <View style={{ height: 1, backgroundColor: t.line2, marginLeft: 56 }} /> : null}{k}</View>)}
      </View>
    </View>
  );
}

export function AvatarMenu({ open, onClose, go, onSignOut }: { open: boolean; onClose: () => void; go: (h: Href) => void; onSignOut: () => void }) {
  const t = useTheme();
  const api = useApi();
  const { user } = useUser();
  const { organization } = useOrganization();
  const { userMemberships, setActive } = useOrganizationList({ userMemberships: { infinite: false } });
  const { plan } = useAccess();
  const insets = useSafeAreaInsets();
  const [shown, setShown] = useState(open);
  const [y] = useState(() => new Animated.Value(900));
  const swipe = useSwipeDown(onClose, y);
  const [fade] = useState(() => new Animated.Value(0));
  const [bal, setBal] = useState<number | null>(null);
  const [ws, setWs] = useState(false);
  const [via, setVia] = useState<string | null>(null);
  useEffect(() => {
    if (open) { setShown(true); api.get<{ balance: number }>("/api/credits").then((r) => setBal(r.balance)).catch(() => {}); api.get<{ plan?: { via?: string | null } }>("/api/billing").then((r) => setVia(r.plan?.via ?? null)).catch(() => {}); Animated.parallel([Animated.timing(y, { toValue: 0, duration: 300, useNativeDriver: true }), Animated.timing(fade, { toValue: 1, duration: 240, useNativeDriver: true })]).start(); }
    else Animated.parallel([Animated.timing(y, { toValue: 900, duration: 240, useNativeDriver: true }), Animated.timing(fade, { toValue: 0, duration: 200, useNativeDriver: true })]).start(() => setShown(false));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const name = user?.fullName || user?.firstName || user?.primaryEmailAddress?.emailAddress?.split("@")[0] || "Eclipse";
  const email = user?.primaryEmailAddress?.emailAddress ?? "";
  const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const first = user?.firstName ?? name.split(/\s+/)[0];
  const wsName = organization?.name ?? `${first}'s Workspace`;
  const next = plan ? NEXT[plan] : undefined;
  const top = insets.top / SCALE + 8, bottom = insets.bottom / SCALE;
  // Where the plan was paid for decides where it is managed: Apple's own settings, or the website's billing page shown inside the app.
  async function manage() {
    const info = await api.get<{ plan?: { via?: string | null } }>("/api/billing").catch(() => null);
    if (!info) { onClose(); Alert.alert("Manage subscription", "Could not reach Eclipse. Try again."); return; }
    const paid = info.plan?.via ?? null;
    onClose();
    await new Promise((r) => setTimeout(r, 400)); // the menu finishes closing before anything opens over the screen
    if (!paid) { billing(); return; }
    if (paid.startsWith("revenuecat")) { void Linking.openURL("https://apps.apple.com/account/subscriptions"); return; }
    const host = API_URL.replace(/^https?:\/\//, "");
    Alert.alert("Manage subscription", `You subscribed on ${host}. Change or cancel your plan there.`, [
      { text: `Manage on ${host}`, onPress: () => void WebBrowser.openBrowserAsync(`${API_URL}/settings?tab=billing`) },
      { text: "OK", style: "cancel" },
    ]);
  }
  const billing = () => { onClose(); go({ pathname: "/settings", params: { tab: "billing" } }); };
  const row = (label: string, icon: React.ReactNode, o: { value?: string; onPress?: () => void; soon?: boolean; chev?: boolean; ext?: boolean } = {}) => (
    <Pressable key={label} disabled={!o.onPress} onPress={o.onPress} style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 15, paddingHorizontal: 16, opacity: o.soon ? 0.55 : 1 }}>
      <View style={{ width: 26, alignItems: "center" }}>{icon}</View>
      <Text style={{ color: t.fg, fontSize: 18, flex: 1 }}>{label}</Text>
      {o.value ? <Text numberOfLines={1} style={{ color: t.fg, fontSize: 18, maxWidth: "55%" }}>{o.value}</Text> : null}
      {o.ext ? <ArrowUpRight size={20} color={t.muted} /> : null}
      {o.soon ? <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}><Text style={{ color: t.muted, fontSize: 10, fontWeight: "600", letterSpacing: 0.6 }}>SOON</Text></View> : o.onPress && !o.value && !o.ext ? <ChevronRight size={20} color={t.muted2} /> : null}
    </Pressable>
  );
  const ic = (C: typeof Mail) => <C size={22} color={t.muted} />;
  return (
    <Modal visible={shown} transparent animationType="none" onRequestClose={onClose}>
      <ScaleView insets>
        <Animated.View style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "rgba(0,0,0,0.5)", opacity: fade }}><Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close" /></Animated.View>
        <Animated.View style={{ position: "absolute", top, bottom: 0, left: 0, right: 0, backgroundColor: t.bg, borderTopLeftRadius: 36, borderTopRightRadius: 36, borderWidth: 1, borderBottomWidth: 0, borderColor: t.line2, overflow: "hidden", transform: [{ translateY: y }] }}>
          <View {...swipe.handlers} style={{ position: "absolute", top: 0, left: 0, right: 0, height: 40, zIndex: 2 }}><Grab /></View>
          <Pressable accessibilityLabel="Close" onPress={onClose} style={{ position: "absolute", top: 18, right: 18, zIndex: 3, width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, alignItems: "center", justifyContent: "center" }}><X size={22} color={t.fg} /></Pressable>
          <ScrollView contentContainerStyle={{ paddingTop: 40, paddingHorizontal: 22, paddingBottom: 30 + bottom }} showsVerticalScrollIndicator={false}>
            <View style={{ alignItems: "center" }}>
              <View style={{ width: 106, height: 106, borderRadius: 53, backgroundColor: t.input, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                {user?.hasImage && user.imageUrl ? <Image source={{ uri: user.imageUrl }} style={{ width: 106, height: 106 }} contentFit="cover" /> : <Text style={{ color: t.fg, fontSize: 40, fontWeight: "600" }}>{initials}</Text>}
              </View>
              <Pressable onPress={() => setWs(true)} style={{ flexDirection: "row", alignItems: "center", gap: 9, marginTop: 14, paddingVertical: 9, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}>
                <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: t.fg, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.bg, fontSize: 11, fontWeight: "700" }}>{wsName[0]?.toUpperCase()}</Text></View>
                <Text numberOfLines={1} style={{ color: t.fg, fontSize: 17, fontWeight: "500", maxWidth: 220 }}>{wsName}</Text><ChevronDown size={18} color={t.fg} />
              </Pressable>
              <Text numberOfLines={1} style={{ color: t.fg, fontSize: 28, fontWeight: "700", marginTop: 24, letterSpacing: -0.5 }}>{name}</Text>
              <Text numberOfLines={1} style={{ color: t.muted, fontSize: 17, marginTop: 4 }}>{email}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 20 }}>
                <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: t.muted, alignItems: "center", justifyContent: "center" }}><View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: t.muted }} /></View>
                <Text style={{ color: t.muted, fontSize: 18 }}>{bal == null ? "..." : `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(toCredits(bal))} credits`}</Text>
              </View>
            </View>

            {next ? (
              <View style={{ marginTop: 30, borderRadius: 18, overflow: "hidden", borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}>
                <View style={{ height: 150, alignItems: "center", justifyContent: "center" }}>
                  <Svg width="100%" height="100%" style={{ position: "absolute" }}><Defs><LinearGradient id="up" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#b8453e" /><Stop offset="0.55" stopColor="#d56a4a" /><Stop offset="0.8" stopColor="#e39a55" /><Stop offset="1" stopColor="#6f78b8" /></LinearGradient></Defs><Rect width="100%" height="100%" fill="url(#up)" /></Svg>
                  <View style={{ paddingVertical: 12, paddingHorizontal: 26, borderRadius: 999, backgroundColor: "#fff" }}><Text style={{ color: "#111", fontSize: 24, fontWeight: "500" }}>{next.name}</Text></View>
                </View>
                <View style={{ padding: 18, gap: 8 }}>
                  <Text style={{ color: t.fg, fontSize: 19, fontWeight: "500" }}>Upgrade for more credits and full access</Text>
                  <Text style={{ color: t.muted, fontSize: 16, lineHeight: 23 }}>{`Get ${next.credits.toLocaleString("en-US")} credits every month to power your images, video and audio.`}</Text>
                  <Pressable onPress={billing} style={{ marginTop: 8, height: 54, borderRadius: 999, backgroundColor: t.mode === "dark" ? "#f2f2f2" : "#1d1d1f", alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.mode === "dark" ? "#111" : "#fff", fontSize: 18, fontWeight: "600" }}>Upgrade</Text></Pressable>
                </View>
              </View>
            ) : null}

            <Group title="Account">
              {row("Email", ic(Mail), { value: email })}
              {row("Name", ic(UserIcon), { value: name })}
              {row("Current plan", ic(Package), { value: plan ? PLAN_NAME[plan] : "Free" })}
              {row("Manage subscription", ic(SlidersHorizontal), { onPress: () => void manage(), ext: !!via && !via.startsWith("revenuecat") })}
              {row("Settings", ic(Settings), { onPress: () => go("/settings"), chev: true })}
            </Group>
            <Group title="Your work">
              {row("Academy", ic(GraduationCap), { soon: true })}
              {row("Portfolio", ic(LayoutGrid), { onPress: () => go("/portfolio"), chev: true })}
              {row("Certificates", ic(Award), { onPress: () => go("/certificates"), chev: true })}
            </Group>
            <Group title="Help and legal">
              {row("Support", ic(Headset), { onPress: () => go("/support"), chev: true })}
              {row("Terms of Service", ic(FileText), { onPress: () => void Linking.openURL(`${API_URL}/terms`), ext: true })}
              {row("Privacy Policy", ic(Lock), { onPress: () => void Linking.openURL(`${API_URL}/privacy`), ext: true })}
            </Group>
            <Group title="Follow us">
              {row("Instagram", <BrandLogo brand="instagram" size={22} />, { onPress: () => void Linking.openURL("https://www.instagram.com/eclipsestudiosapp"), ext: true })}
              {row("X", <BrandLogo brand="x" size={22} />, { onPress: () => void Linking.openURL("https://x.com/eclipsebycosmos"), ext: true })}
              {row("TikTok", <BrandLogo brand="tiktok" size={22} />, { onPress: () => void Linking.openURL("https://www.tiktok.com/@eclipsestudiosapp"), ext: true })}
            </Group>
            <Group>
              <Pressable onPress={onSignOut} style={{ paddingVertical: 15, paddingHorizontal: 16 }}><Text style={{ color: t.fg, fontSize: 18 }}>Log out</Text></Pressable>
              <Pressable onPress={() => { onClose(); go({ pathname: "/settings", params: { tab: "profile" } }); }} style={{ paddingVertical: 15, paddingHorizontal: 16 }}><Text style={{ color: t.danger, fontSize: 18 }}>Delete account</Text></Pressable>
            </Group>
            <View style={{ alignItems: "center", marginTop: 28, gap: 8 }}>
              <LogoMark size={56} />
              <Text style={{ color: t.fg, fontSize: pt(17), fontWeight: "600" }}>Eclipse</Text>
              <Text style={{ color: t.muted, fontSize: pt(13) }}>Copyright © 2026 Cosmos Labs AI</Text>
              <Text style={{ color: t.muted, fontSize: pt(13) }}>Version {Constants.expoConfig?.version ?? ""}</Text>
            </View>
          </ScrollView>
        </Animated.View>
      </ScaleView>
      <Sheet open={ws} onClose={() => setWs(false)} title="Workspace" lift={60}>
        <View>
          <ListRow label={`${first}'s Workspace`} sub="Personal" selected={!organization} last={!(userMemberships?.data ?? []).length} onPress={() => { setActive?.({ organization: null }); setWs(false); }} />
          {(userMemberships?.data ?? []).map((m, i, all) => <ListRow key={m.id} label={m.organization.name} sub="Team" selected={organization?.id === m.organization.id} last={i === all.length - 1} onPress={() => { setActive?.({ organization: m.organization.id }); setWs(false); }} />)}
        </View>
      </Sheet>
    </Modal>
  );
}
