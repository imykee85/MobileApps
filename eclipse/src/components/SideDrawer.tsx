import { useRouter, usePathname, type Href } from "expo-router";
import { useUser } from "@clerk/expo";
import { Bell, Box, ChevronDown, Clapperboard, FolderOpen, Images, Layers, LayoutDashboard, Lightbulb, MessageSquareText, Mic, Settings, Workflow, X } from "lucide-react-native";
import { useEffect, useState, type ReactNode } from "react";
import { Animated, Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/AppText";
import { ScaleView } from "@/components/ScaleView";
import { AgentBall, ConnectMark, ImageStudioIcon } from "@/components/NavIcons";
import { credits, useCredits } from "@/lib/hooks";
import { SCALE } from "@/lib/scale";
import { useTheme } from "@/theme";

type Item = { label: string; hint: string; href: Href; path: string; beta?: boolean; icon: (c: string) => ReactNode };

// The same rows, hints and order as the web app's phone side menu (WorkspaceShell.tsx): UTILITIES first with no heading, then PLAN, CREATE, FILES.
const ln = (C: typeof Box) => (c: string) => <C size={17} color={c} />;
const utilities: Item[] = [
  { label: "Core", hint: "Your creative computer", href: "/core", path: "/core", icon: (c) => <ConnectMark size={20} color={c} /> },
  { label: "Agents", hint: "Choose your agent", href: "/agents", path: "/agents", beta: true, icon: (c) => <AgentBall size={17} color={c} /> },
  { label: "Canvas", hint: "Build with nodes", href: "/canvas", path: "/canvas", beta: true, icon: ln(Workflow) },
];
const plan: Item[] = [
  { label: "Treatment", hint: "Shape the concept", href: "/treatment", path: "/treatment", icon: ln(Lightbulb) },
  { label: "Prompts", hint: "Scene by scene", href: "/prompts", path: "/prompts", icon: ln(MessageSquareText) },
];
const create: Item[] = [
  { label: "Image Studio", hint: "Write a prompt", href: "/image", path: "/image", icon: (c) => <ImageStudioIcon size={22} color={c} /> },
  { label: "Video Studio", hint: "Render the clips", href: "/video", path: "/video", icon: ln(Clapperboard) },
  { label: "Audio Studio", hint: "Voice, sound, music", href: "/audio", path: "/audio", icon: ln(Mic) },
  { label: "Design Studio", hint: "3D and motion", href: "/design", path: "/design", icon: ln(Box) },
];
const files: Item[] = [
  { label: "Gallery", hint: "Finished renders", href: "/gallery", path: "/gallery", icon: ln(Images) },
  { label: "Assets", hint: "Your uploads", href: "/assets", path: "/assets", icon: ln(FolderOpen) },
  { label: "Ingredients", hint: "Character · Product · Scene", href: "/ingredients", path: "/ingredients", icon: ln(Layers) },
];

const WIDTH = 360;

function Section({ title, items, go, here }: { title?: string; items: Item[]; go: (h: Href) => void; here: string }) {
  const t = useTheme();
  const [open, setOpen] = useState(true);
  return (
    <View style={{ marginTop: 10, gap: 2 }}>
      {title ? (
        <Pressable onPress={() => setOpen(!open)} style={{ flexDirection: "row", alignItems: "center", gap: 8, padding: 8 }}>
          <View style={{ transform: [{ rotate: open ? "0deg" : "-90deg" }] }}><ChevronDown size={13} color={t.muted2} /></View>
          <Text style={{ color: t.muted2, fontSize: 12, fontWeight: "500", letterSpacing: 1.7 }}>{title}</Text>
        </Pressable>
      ) : null}
      {open ? items.map((i) => {
        const on = here === i.path;
        const ink = on ? t.fg : t.fg2;
        return (
          <Pressable key={i.label} onPress={() => go(i.href)} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 10, borderRadius: 12, backgroundColor: on ? t.active : "transparent" }}>
            <View style={{ width: 28, alignItems: "center" }}>{i.icon(t.muted)}</View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ color: ink, fontSize: 15, fontWeight: "500", lineHeight: 20 }}>{i.label}</Text>
              <Text numberOfLines={1} style={{ color: t.muted2, fontSize: 12, lineHeight: 16 }}>{i.hint}</Text>
            </View>
            {i.beta ? <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}><Text style={{ color: t.muted, fontSize: 10, fontWeight: "600", letterSpacing: 0.6 }}>BETA</Text></View> : null}
          </Pressable>
        );
      }) : null}
    </View>
  );
}

/** The side menu: a panel sliding in from the left over a dimmed page, laid out like the web phone menu. */
export function SideDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const router = useRouter();
  const here = usePathname();
  const { user } = useUser();
  const { credits: c } = useCredits();
  const insets = useSafeAreaInsets();
  const [shown, setShown] = useState(open);
  const [x] = useState(() => new Animated.Value(-WIDTH - 8));
  const [fade] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (open) { setShown(true); Animated.parallel([Animated.timing(x, { toValue: 0, duration: 260, useNativeDriver: true }), Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true })]).start(); }
    else Animated.parallel([Animated.timing(x, { toValue: -WIDTH - 8, duration: 200, useNativeDriver: true }), Animated.timing(fade, { toValue: 0, duration: 200, useNativeDriver: true })]).start(() => setShown(false));
  }, [open, x, fade]);
  const go = (h: Href) => { onClose(); router.push(h); };
  const name = user?.fullName || user?.firstName || user?.primaryEmailAddress?.emailAddress?.split("@")[0] || "Eclipse";
  const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const top = insets.top / SCALE;
  const bottom = insets.bottom / SCALE;
  const foot = (label: string, icon: ReactNode, href: Href) => (
    <Pressable key={label} onPress={() => go(href)} style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 13, paddingHorizontal: 10, borderRadius: 12 }}>{icon}<Text style={{ color: t.fg2, fontSize: 16 }}>{label}</Text></Pressable>
  );
  return (
    <Modal visible={shown} transparent animationType="none" onRequestClose={onClose}>
      <ScaleView insets>
        <Animated.View style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "rgba(0,0,0,0.55)", opacity: fade }}><Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close menu" /></Animated.View>
        <Animated.View style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: WIDTH, backgroundColor: t.bg, borderRightWidth: 1, borderColor: t.line2, borderTopRightRadius: 28, borderBottomRightRadius: 28, paddingTop: top, transform: [{ translateX: x }], overflow: "hidden" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 18, paddingRight: 14, paddingBottom: 16, paddingLeft: 18, borderBottomWidth: 1, borderColor: t.line }}>
            <View style={{ width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center", backgroundColor: t.card }}><Text style={{ color: t.fg, fontSize: 14, fontWeight: "600" }}>{initials}</Text></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={{ color: t.fg, fontSize: 16, fontWeight: "600", lineHeight: 21 }}>{name}</Text>
              <Text style={{ color: t.muted2, fontSize: 13, lineHeight: 17 }}>Trial plan</Text>
            </View>
            <Pressable accessibilityLabel="Close menu" onPress={onClose} hitSlop={8} style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center" }}><X size={20} color={t.fg} /></Pressable>
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 12, paddingTop: 2 }}>
            <Section items={utilities} go={go} here={here} />
            <Section title="PLAN" items={plan} go={go} here={here} />
            <Section title="CREATE" items={create} go={go} here={here} />
            <Section title="FILES" items={files} go={go} here={here} />
          </ScrollView>
          <View style={{ borderTopWidth: 1, borderColor: t.line, paddingTop: 8, paddingHorizontal: 12, paddingBottom: 14 + bottom, gap: 2 }}>
            {foot("Dashboard", <LayoutDashboard size={19} color={t.fg2} />, "/")}
            {foot("Notifications", <Bell size={19} color={t.fg2} />, "/notifications")}
            {foot("Settings", <Settings size={19} color={t.fg2} />, "/settings")}
            <Pressable onPress={() => go("/settings")} style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", height: 36, borderRadius: 18, borderWidth: 1, borderColor: t.line2, paddingHorizontal: 12, marginLeft: 10, marginTop: 10 }}>
              <View style={{ width: 15, height: 15, borderRadius: 8, borderWidth: 1.5, borderColor: t.fg, alignItems: "center", justifyContent: "center" }}><View style={{ width: 7, height: 7, borderRadius: 4, borderWidth: 1.5, borderColor: t.fg }} /></View>
              <Text style={{ color: t.fg, fontSize: 15, fontWeight: "500" }}>{c ? `${new Intl.NumberFormat("en-US").format(Math.round(credits(c.balance)))} credits` : "..."}</Text>
            </Pressable>
          </View>
        </Animated.View>
      </ScaleView>
    </Modal>
  );
}
