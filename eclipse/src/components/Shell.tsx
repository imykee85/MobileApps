import { sidePad } from "@/lib/scale";
// The top bar, side menu and avatar menu every screen shares, laid out like the web app's phone shell.
import { useAuth, useUser } from "@clerk/expo";
import { useRouter, type Href } from "expo-router";
import { Bell, ChevronLeft, CircleDollarSign, FolderOpen, Gift, GraduationCap, Layers, LayoutDashboard, Library, LogOut, Menu, Moon, Mic, Image as ImageIcon, Clapperboard, Box, Lightbulb, MessageSquare, Network, Settings, Sun, Users, Wrench, X, Award, Briefcase, Brain, Puzzle, Plug, Film } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { IconButton, Row, Sheet } from "@/components/kit";
import { shortNumber, useCredits, credits } from "@/lib/hooks";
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
    { title: "Create", items: [{ label: "Image Studio", href: "/image", icon: ic(ImageIcon, c) }, { label: "Video Studio", href: "/video", icon: ic(Clapperboard, c) }, { label: "Audio Studio", href: "/audio", icon: ic(Mic, c) }, { label: "Design Studio", href: "/design", icon: ic(Box, c) }] },
    { title: "Files", items: [{ label: "Library", href: "/library", icon: ic(Library, c) }, { label: "Gallery", href: "/gallery", icon: ic(Layers, c) }, { label: "Assets", href: "/assets", icon: ic(FolderOpen, c) }, { label: "Ingredients", href: "/ingredients", icon: ic(Gift, c) }] },
    { title: "Utilities", items: [{ label: "Core", href: "/core", icon: ic(Network, c) }, { label: "Agents", href: "/agents", icon: ic(Users, c) }, { label: "Canvas", href: "/canvas", icon: ic(Wrench, c) }, { label: "Skills", href: "/skills", icon: ic(Puzzle, c) }, { label: "Tools", href: "/tools", icon: ic(Wrench, c) }, { label: "Memory", href: "/memory", icon: ic(Brain, c) }, { label: "Connectors", href: "/connectors", icon: ic(Plug, c) }] },
  ];
}

export function Header({ title, back }: { title: string; back?: boolean }) {
  const t = useTheme();
  const { pref, setPref } = useThemePref();
  const { user } = useUser();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { credits: c } = useCredits();
  const [menu, setMenu] = useState(false);
  const [me, setMe] = useState(false);
  const { signOut } = useAuth();
  const { current, projects, select } = useSession();
  const home = title === "Dashboard"; // the dashboard header shows the logo (it opens the menu) and a bell, like the web's
  const go = (href: Href) => { setMenu(false); setMe(false); router.push(href); };
  const initials = (user?.firstName?.[0] ?? user?.primaryEmailAddress?.emailAddress?.[0] ?? "E").toUpperCase();
  return (
    <View style={{ paddingTop: insets.top, backgroundColor: t.bg }}>
      <View style={s.bar}>
        {home ? (
          <Pressable accessibilityLabel="Menu" onPress={() => setMenu(true)} hitSlop={8}><Image source={{ uri: `${API_URL}/icon.svg` }} style={{ width: 44, height: 44, borderRadius: 10 }} contentFit="contain" /></Pressable>
        ) : (
          <IconButton label="Menu" size={36} onPress={() => (back ? router.back() : setMenu(true))}>{back ? <ChevronLeft size={20} color={t.fg} /> : <Menu size={20} color={t.fg} />}</IconButton>
        )}
        <Text style={[s.title, { color: t.fg }]} numberOfLines={1}>{title}</Text>
        <Pressable onPress={() => go("/settings")} style={[s.pill, { borderColor: t.line2 }]}>
          <View style={{ width: 17, height: 17, borderRadius: 9, borderWidth: 1.6, borderColor: t.fg, alignItems: "center", justifyContent: "center" }}><View style={{ width: 8, height: 8, borderRadius: 4, borderWidth: 1.6, borderColor: t.fg }} /></View>
          <Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>{c ? shortNumber(credits(c.balance)) : "..."}</Text>
        </Pressable>
        {!home ? <IconButton label="Help" onPress={() => go("/academy")}><Text style={{ color: t.fg, fontSize: 17, fontWeight: "600" }}>?</Text></IconButton> : null}
        <IconButton label="Theme" onPress={() => setPref(pref === "light" || (pref === "system" && t.mode === "light") ? "dark" : "light")}>{t.mode === "dark" ? <Moon size={17} color={t.fg} /> : <Sun size={17} color={t.fg} />}</IconButton>
        {home ? <IconButton label="Notifications" onPress={() => go("/notifications")}><Bell size={17} color={t.fg} /><View style={{ position: "absolute", top: 5, right: 7, width: 8, height: 8, borderRadius: 4, backgroundColor: t.accent }} /></IconButton> : null}
        <Pressable onPress={() => setMe(true)} style={[s.avatar, { backgroundColor: t.card, borderColor: t.line2 }]}>
          {user?.imageUrl ? <Image source={{ uri: user.imageUrl }} style={{ width: 36, height: 36, borderRadius: 18 }} /> : <Text style={{ color: t.fg, fontWeight: "700" }}>{initials}</Text>}
        </Pressable>
      </View>
      {home ? <View style={{ height: 1, backgroundColor: t.line }} /> : null}

      <Sheet open={menu} onClose={() => setMenu(false)} title={current ? `Project: ${current.name}` : "Menu"} tall>
        {projects.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 6 }}>
            {projects.map((p) => (
              <Pressable key={p.id} onPress={() => select(p.id)} style={[s.proj, { borderColor: p.id === current?.id ? t.accent : t.line2 }]}><Text style={{ color: t.fg, fontSize: 14 }} numberOfLines={1}>{p.name}</Text></Pressable>
            ))}
          </ScrollView>
        ) : null}
        {menuGroups(t.fg).map((g) => (
          <View key={g.title || "top"} style={{ gap: 8 }}>
            {g.title ? <Text style={{ color: t.muted2, fontSize: 12, fontWeight: "700", letterSpacing: 1.1, textTransform: "uppercase", marginTop: 8 }}>{g.title}</Text> : null}
            {g.items.map((i) => <Row key={i.label} label={i.label} left={i.icon} onPress={() => go(i.href)} />)}
          </View>
        ))}
      </Sheet>

      <Sheet open={me} onClose={() => setMe(false)} title={user?.primaryEmailAddress?.emailAddress ?? "Account"}>
        <Row label="Academy" left={<GraduationCap size={20} color={t.fg} />} onPress={() => go("/academy")} />
        <Row label="Portfolio" left={<Briefcase size={20} color={t.fg} />} onPress={() => go("/portfolio")} />
        <Row label="Certificates" left={<Award size={20} color={t.fg} />} onPress={() => go("/certificates")} />
        <Row label="Motion graphics" left={<Film size={20} color={t.fg} />} onPress={() => go("/motion")} />
        <Row label="Settings" left={<Settings size={20} color={t.fg} />} onPress={() => go("/settings")} />
        <Row label="Log out" left={<LogOut size={20} color={t.danger} />} onPress={() => { setMe(false); signOut(); }} />
      </Sheet>
    </View>
  );
}

// A screen: header, a scrolling body, and an optional docked footer (a prompt box) that rides above the keyboard.
export function Page({ title, children, footer, back, scroll = true, pad = true }: { title: string; children: ReactNode; footer?: ReactNode; back?: boolean; scroll?: boolean; pad?: boolean }) {
  const t = useTheme();
  const kb = useKeyboard();
  const body = scroll
    ? <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: pad ? sidePad() : 0, paddingBottom: 28, gap: 16 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">{children}</ScrollView>
    : <View style={{ flex: 1, padding: pad ? 16 : 0 }}>{children}</View>;
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Header title={title} back={back} />
      <View style={{ flex: 1, paddingBottom: kb }}>
        {body}
        {footer}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 24, paddingVertical: 12 },
  title: { flex: 1, fontSize: 17, fontWeight: "600", marginLeft: 6 },
  pill: { height: 36, borderRadius: 18, borderWidth: 1, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 6 },
  avatar: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  proj: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, maxWidth: 180 },
});
