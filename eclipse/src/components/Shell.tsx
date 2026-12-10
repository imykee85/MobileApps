import { sidePad } from "@/lib/scale";
// The top bar, side menu and avatar menu every screen shares, laid out like the web app's phone shell.
import { useAuth, useUser } from "@clerk/expo";
import { useRouter, usePathname, type Href } from "expo-router";
import { Bell, ChevronLeft, CircleDollarSign, FolderOpen, Images, GraduationCap, Layers, LayoutDashboard, Library, LogOut, Menu, Moon, Mic, Image as ImageIcon, Clapperboard, Box, Workflow, Lightbulb, MessageSquare, Network, Settings, Sun, Users, Wrench, X, Award, Briefcase, Brain, Puzzle, Plug, Film } from "lucide-react-native";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ScrollTickCtx } from "@/lib/viewport";
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { IconButton, Row, Sheet } from "@/components/kit";
import { SideDrawer } from "@/components/SideDrawer";
import { AvatarMenu } from "@/components/AvatarMenu";
import { AgentBall, ConnectMark, ImageStudioIcon } from "@/components/NavIcons";
import { shortNumber, useCredits, credits } from "@/lib/hooks";
import { unregisterPush } from "@/lib/push";
import { useApi } from "@/lib/api";
import { LogoMark } from "@/components/LogoMark";
import { useNotifications } from "@/lib/notifications";
import { NotificationsPanel } from "@/components/NotificationsPanel";
import { API_URL } from "@/lib/config";
import { useSession } from "@/lib/session";
import { useKeyboard } from "@/components/ScaleView";
import { useTheme, useThemePref } from "@/theme";

type Item = { label: string; href: Href; icon: ReactNode };
const ic = (C: typeof Menu, c: string) => <C size={20} color={c} />;

export function menuGroups(c: string): { title: string; items: Item[] }[] {
  return [
    { title: "", items: [{ label: "Dashboard", href: "/", icon: ic(LayoutDashboard, c) }, { label: "Notifications", href: "/notifications", icon: ic(Bell, c) }] },
    { title: "Plan", items: [{ label: "Treatment", href: "/treatment", icon: ic(Lightbulb, c) }, { label: "Prompts", href: "/prompts", icon: ic(MessageSquare, c) }] },
    { title: "Create", items: [{ label: "Image Studio", href: "/image", icon: <ImageStudioIcon size={22} color={c} /> }, { label: "Video Studio", href: "/video", icon: ic(Clapperboard, c) }, { label: "Audio Studio", href: "/audio", icon: ic(Mic, c) }, { label: "Design Studio", href: "/design", icon: ic(Box, c) }] },
    { title: "Files", items: [{ label: "Library", href: "/library", icon: ic(Library, c) }, { label: "Gallery", href: "/gallery", icon: ic(Images, c) }, { label: "Assets", href: "/assets", icon: ic(FolderOpen, c) }, { label: "Ingredients", href: "/ingredients", icon: ic(Layers, c) }] },
    { title: "Utilities", items: [{ label: "Core", href: "/core", icon: <ConnectMark size={20} color={c} /> }, { label: "Agents", href: "/agents", icon: <AgentBall size={17} color={c} /> }, { label: "Canvas", href: "/canvas", icon: <Workflow size={17} color={c} /> }, { label: "Skills", href: "/skills", icon: ic(Puzzle, c) }, { label: "Tools", href: "/tools", icon: ic(Wrench, c) }, { label: "Memory", href: "/memory", icon: ic(Brain, c) }, { label: "Connectors", href: "/connectors", icon: ic(Plug, c) }] },
  ];
}

export function Header({ title, back, account }: { title: string; back?: boolean; account?: boolean }) {
  const t = useTheme();
  const { pref, setPref } = useThemePref();
  const { user } = useUser();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { credits: c } = useCredits();
  const [menu, setMenu] = useState(false);
  const [me, setMe] = useState(false);
  const [bell, setBell] = useState(false);
  const [everMenu, setEverMenu] = useState(false), [everBell, setEverBell] = useState(false), [everMe, setEverMe] = useState(false);
  useEffect(() => { if (menu) setEverMenu(true); }, [menu]);
  useEffect(() => { if (bell) setEverBell(true); }, [bell]);
  useEffect(() => { if (me) setEverMe(true); }, [me]);
  const nt = useNotifications();
  const api = useApi();
  const { signOut } = useAuth();
  const { current, projects, select } = useSession();
  const here = usePathname();
  // The web shows the "?" only on screens that have a manual page (src/lib/manual.ts sectionFor); Design Studio has one per tab.
  const manual = ({ "/image": "image", "/video": "video", "/audio": "voice", "/design": "design3d", "/canvas": "canvas", "/treatment": "treatment", "/prompts": "prompts", "/core": "core" } as Record<string, string>)[here] ?? "";
  const home = title === "Dashboard" || !!account; // the dashboard header shows the logo (it opens the menu) and a bell, like the web's
  const go = (href: Href) => { setMenu(false); setMe(false); router.push(href); };
  const initials = (user?.firstName?.[0] ?? user?.primaryEmailAddress?.emailAddress?.[0] ?? "E").toUpperCase();
  return (
    <View style={{ paddingTop: insets.top, backgroundColor: t.bg }}>
      <View style={s.bar}>
        {account ? (
          <>
            <LogoMark size={49} />
            <Pressable accessibilityLabel="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} hitSlop={6} style={{ width: 40, height: 44, alignItems: "center", justifyContent: "center" }}><ChevronLeft size={22} color={t.fg} /></Pressable>
          </>
        ) : home ? (
          <Pressable accessibilityLabel="Menu" onPress={() => setMenu(true)} hitSlop={8}><LogoMark size={49} /></Pressable>
        ) : (
          <Pressable accessibilityLabel={back ? "Back" : "Open menu"} onPress={() => (back ? router.back() : setMenu(true))} hitSlop={4} style={{ width: 44, height: 44, marginRight: -2, alignItems: "center", justifyContent: "center" }}>{back ? <ChevronLeft size={22} color={t.fg} /> : <Menu size={22} color={t.fg} />}</Pressable>
        )}
        {account ? <View style={{ flex: 1 }} /> : <Text style={[s.title, { color: t.fg }]} numberOfLines={1}>{title}</Text>}
        <Pressable onPress={() => go({ pathname: "/settings", params: { tab: "billing" } })} style={[s.pill, { borderColor: t.line2 }]}>
          <View style={{ width: 17, height: 17, borderRadius: 9, borderWidth: 1.6, borderColor: t.fg, alignItems: "center", justifyContent: "center" }}><View style={{ width: 8, height: 8, borderRadius: 4, borderWidth: 1.6, borderColor: t.fg }} /></View>
          <Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>{c ? shortNumber(credits(c.balance)) : "..."}</Text>
        </Pressable>
        {!home && manual ? <IconButton label="Help" onPress={() => go({ pathname: "/manual", params: { id: manual } })}><Text style={{ color: t.fg, fontSize: 17, fontWeight: "600" }}>?</Text></IconButton> : null}
        <IconButton label="Theme" onPress={() => setPref(pref === "light" || (pref === "system" && t.mode === "light") ? "dark" : "light")}>{t.mode === "dark" ? <Moon size={17} color={t.fg} /> : <Sun size={17} color={t.fg} />}</IconButton>
        {home ? <IconButton label="Notifications" onPress={() => setBell(true)}><Bell size={17} color={t.fg} />{nt.unread > 0 ? <View style={{ position: "absolute", top: 2, right: 2, width: 12, height: 12, borderRadius: 6, backgroundColor: t.accent, borderWidth: 2, borderColor: t.bg }} /> : null}</IconButton> : null}
        <Pressable accessibilityLabel="Account menu" onPress={() => setMe(true)} style={[s.avatar, { backgroundColor: t.card, borderColor: t.line2 }]}>
          {user?.imageUrl ? <Image source={{ uri: user.imageUrl }} style={{ width: 36, height: 36, borderRadius: 18 }} /> : <Text style={{ color: t.fg, fontWeight: "700" }}>{initials}</Text>}
        </Pressable>
      </View>
      {home ? <View style={{ height: 1, backgroundColor: t.line }} /> : null}

      {/* the panels are built the first time they are opened, so a screen does not start three of them (and their network calls) just to show the header */}
      {everMenu ? <SideDrawer open={menu} onClose={() => setMenu(false)} /> : null}
      {everBell ? <NotificationsPanel open={bell} onClose={() => setBell(false)} go={(p) => go(p as Href)} data={nt} /> : null}
      {everMe ? <AvatarMenu open={me} onClose={() => setMe(false)} go={go} onSignOut={async () => { setMe(false); await unregisterPush(api); signOut(); }} /> : null}
    </View>
  );
}

// A screen: header, a scrolling body, and an optional docked footer (a prompt box) that rides above the keyboard.
export function Page({ title, children, footer, back, scroll = true, pad = true, account, onScrollWindow }: { title: string; children: ReactNode; footer?: ReactNode; back?: boolean; scroll?: boolean; pad?: boolean; account?: boolean; onScrollWindow?: (top: number, bottom: number, contentHeight: number) => void }) {
  const t = useTheme();
  const kb = useKeyboard();
  const [vh, setVh] = useState(900);
  const [tick, setTick] = useState(0);
  const lastTick = useRef(0);
  const body = scroll
    ? <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: pad ? sidePad() : 0, paddingBottom: 28, gap: 16 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" onLayout={(e) => { setVh(e.nativeEvent.layout.height); onScrollWindow?.(0, e.nativeEvent.layout.height, 0); }} scrollEventThrottle={120} onScroll={(e) => { const y = e.nativeEvent.contentOffset.y; onScrollWindow?.(y, y + vh, e.nativeEvent.contentSize.height); if (Math.abs(y - lastTick.current) > 120) { lastTick.current = y; setTick((n) => n + 1); } }} onMomentumScrollEnd={() => setTick((n) => n + 1)}>{account ? <Text style={{ color: t.fg, fontSize: 31, fontWeight: "700", letterSpacing: -1, marginTop: 31 }}>{title}</Text> : null}{children}</ScrollView>
    : <View style={{ flex: 1, padding: pad ? 16 : 0 }}>{children}</View>;
  const tickValue = scroll ? tick : null;
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Header title={title} back={back} account={account} />
      <ScrollTickCtx.Provider value={tickValue}>
        <View style={{ flex: 1, paddingBottom: kb }}>
          {body}
          {footer}
        </View>
      </ScrollTickCtx.Provider>
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10, height: 58 },
  title: { flex: 1, fontSize: 17, fontWeight: "600", marginLeft: 0 },
  pill: { height: 36, borderRadius: 18, borderWidth: 1, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 6 },
  avatar: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  proj: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, maxWidth: 180 },
});
