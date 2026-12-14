import * as SecureStore from "expo-secure-store";
import { cloneElement, useEffect, useRef, useState, type ReactElement } from "react";
import { Sheet } from "@/components/kit";
import { menuGroups } from "@/components/Shell";
import { ConnectMark } from "@/components/NavIcons";
import { Tabs, usePathname, useRouter } from "expo-router";
import { Home, Library, Network, Plus } from "lucide-react-native";
import { AccessibilityInfo, Animated, Modal, Platform, Pressable, View } from "react-native";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { Text } from "@/components/AppText";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useKeyboard } from "@/components/ScaleView";
import { SCALE } from "@/lib/scale";
import { usePush } from "@/lib/push";
import { usePurchases } from "@/lib/purchases";
import { SessionProvider } from "@/lib/session";
import { FloatingAtlas } from "@/components/FloatingAtlas";
import { AuthHeadersProvider } from "@/lib/api";
import { useTheme } from "@/theme";

// The four tabs of the web app's phone bar. Every other screen is a hidden tab of this group, so the bar stays on every page; the tab it belongs to stays lit.
const GROUPS: { name: string; label: string; href: "/" | "/create" | "/library" | "/core"; icon: typeof Home; paths: string[] }[] = [
  { name: "index", label: "Home", href: "/", icon: Home, paths: ["/", "/notifications", "/settings", "/academy", "/portfolio", "/certificates", "/motion", "/collection"] },
  { name: "create", label: "Create", href: "/create", icon: Plus, paths: ["/create", "/image", "/video", "/audio", "/design", "/treatment", "/prompts", "/canvas", "/agents", "/gallery", "/assets", "/ingredients"] },
  { name: "library", label: "Library", href: "/library", icon: Library, paths: ["/library"] },
  { name: "core", label: "Core", href: "/core", icon: Network, paths: ["/core", "/skills", "/tools", "/memory", "/connectors"] },
];

// The Create tab, copied from the website's CreateTab: a plus with "Create" on the chooser (and until a studio has been used); inside a studio it shows that studio's icon and name and keeps the last one on other pages.
const SLOT_PATHS = ["/image", "/agents", "/canvas", "/ingredients", "/gallery", "/assets", "/treatment", "/prompts", "/video", "/audio", "/design"];
const SLOT_KEY = "eclipse-create-slot";

const glass = Platform.OS === "ios" && isLiquidGlassAvailable();

function Bar() {
  const t = useTheme();
  const path = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const kb = useKeyboard();
  const [slot, setSlot] = useState<string | null>(null);
  const [w, setW] = useState(0);
  // Double tap on Create: the first tap opens the studio as before, a quick second tap lists the Create studios (as the web's double-tap menu).
  const lastTap = useRef<{ name: string; at: number }>({ name: "", at: 0 });
  const [shortcuts, setShortcuts] = useState(false);
  // Press and hold on Create: a small list of the Create studios floats above the bar (the same list as the double tap).
  const [holdMenu, setHoldMenu] = useState(false);
  const createItems = menuGroups("").find((g) => g.title === "Create")?.items ?? [];
  const [x] = useState(() => new Animated.Value(0));
  // The glass pill stretches a little while it travels and settles back, so it reads as one liquid piece rather than a sliding box.
  const [stretch] = useState(() => new Animated.Value(0));
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {}); const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion); return () => sub.remove(); }, []);
  const cur = GROUPS.findIndex((g) => g.paths.includes(path === "" ? "/" : path));
  useEffect(() => {
    if (w <= 0 || cur < 0) return;
    const to = (cur * w) / GROUPS.length;
    if (reduceMotion) { x.setValue(to); return; } // Reduce Motion: jump to the tab, no travel or stretch
    Animated.parallel([
      Animated.spring(x, { toValue: to, useNativeDriver: true, damping: 22, stiffness: 190, mass: 0.9, overshootClamping: true }),
      Animated.sequence([
        Animated.timing(stretch, { toValue: 1, duration: 120, useNativeDriver: true }),
        Animated.spring(stretch, { toValue: 0, useNativeDriver: true, damping: 18, stiffness: 200, mass: 0.7, overshootClamping: true }),
      ]),
    ]).start();
  }, [cur, w, reduceMotion]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (SLOT_PATHS.includes(path)) { setSlot(path); SecureStore.setItemAsync(SLOT_KEY, path).catch(() => {}); return; }
    SecureStore.getItemAsync(SLOT_KEY).then((v) => { if (v && SLOT_PATHS.includes(v)) setSlot((c) => c ?? v); }).catch(() => {});
  }, [path]);
  // The account pages (settings, portfolio, certificates, support, academy, motion) have no bottom bar on the web either.
  if (kb > 0 || path === "/" || path === "" || ["/settings", "/paywall", "/portfolio", "/certificates", "/support", "/academy", "/manual"].includes(path) || path.startsWith("/motion/")) return null;
  const idx = GROUPS.findIndex((g) => g.paths.includes(path === "" ? "/" : path));
  return (
    <View style={{ paddingHorizontal: 14, paddingBottom: Math.max(insets.bottom, 8), paddingTop: 6 }}>
      <GlassView glassEffectStyle="regular" colorScheme={t.mode} style={{ borderRadius: 36, overflow: "hidden", backgroundColor: glass ? undefined : t.card, borderWidth: 1, borderColor: t.line }}>
        <View style={{ flexDirection: "row", padding: 6 }} onLayout={(e) => setW(e.nativeEvent.layout.width - 12)}>
          {w > 0 && idx >= 0 ? (
            <Animated.View pointerEvents="none" style={{ position: "absolute", top: 6, bottom: 6, left: 6, width: w / GROUPS.length, transform: [{ translateX: x }, { scaleX: stretch.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }] }}>
              <GlassView glassEffectStyle="regular" colorScheme={t.mode} isInteractive tintColor={t.mode === "dark" ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.07)"} style={{ flex: 1, borderRadius: 30, backgroundColor: glass ? undefined : t.active }} />
            </Animated.View>
          ) : null}
          {GROUPS.map((g) => {
            const on = g.paths.includes(path === "" ? "/" : path);
            const I = g.icon;
            const sl = g.name === "create" && slot && path !== "/create" ? menuGroups("").flatMap((x) => x.items).find((i) => i.href === slot) : null;
            const label = sl ? sl.label : g.label;
            return (
              <Pressable key={g.name} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: on }} onLongPress={g.name === "create" ? () => setHoldMenu(true) : undefined} onPress={() => {
                const now = Date.now(), double = g.name === "create" && lastTap.current.name === "create" && now - lastTap.current.at < 450;
                lastTap.current = { name: g.name, at: now };
                if (double) { lastTap.current = { name: "", at: 0 }; setShortcuts(true); return; }
                router.navigate(g.name === "create" && slot ? (slot as never) : g.href);
              }} style={{ flex: 1, alignItems: "center", gap: 3, paddingVertical: 9 }}>
                {sl ? cloneElement(sl.icon as ReactElement<{ color?: string }>, { color: on ? t.fg : t.muted }) : g.name === "core" ? <ConnectMark size={24} color={on ? t.fg : t.muted} /> : <I size={24} color={on ? t.fg : t.muted} />}
                <Text style={{ color: on ? t.fg : t.muted, fontSize: 12, fontWeight: on ? "600" : "500" }}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </GlassView>
      <Modal visible={holdMenu} transparent animationType="fade" onRequestClose={() => setHoldMenu(false)}>
        <Pressable accessibilityLabel="Close" onPress={() => setHoldMenu(false)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.12)" }}>
          <View style={{ position: "absolute", width: 300, left: Math.max(12, (20 + (w * 1.5) / GROUPS.length) * SCALE - 150), bottom: insets.bottom + 92, padding: 8, borderRadius: 26, backgroundColor: t.card, borderWidth: 1, borderColor: t.line2, gap: 2 }}>
            {createItems.map((it) => (
              <Pressable key={String(it.href)} accessibilityRole="menuitem" onPress={() => { setHoldMenu(false); router.navigate(it.href as never); }} style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, paddingHorizontal: 14, borderRadius: 18 }}>
                {cloneElement(it.icon as ReactElement<{ color?: string }>, { color: t.fg })}
                <Text style={{ color: t.fg, fontSize: 16, fontWeight: "500" }}>{it.label}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
      <Sheet open={shortcuts} onClose={() => setShortcuts(false)} title="Create">
        {createItems.map((it) => (
          <Pressable key={String(it.href)} onPress={() => { setShortcuts(false); router.navigate(it.href as never); }} style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: t.line2, backgroundColor: t.input }}>
            {cloneElement(it.icon as ReactElement<{ color?: string }>, { color: t.fg })}
            <Text style={{ color: t.fg, fontSize: 16, fontWeight: "500" }}>{it.label}</Text>
          </Pressable>
        ))}
      </Sheet>
    </View>
  );
}

const HIDDEN = ["image", "video", "audio", "design", "treatment", "prompts", "canvas", "agents", "gallery", "assets", "ingredients", "skills", "tools", "memory", "connectors", "notifications", "settings", "support", "academy", "portfolio", "certificates", "motion", "collection", "manual", "paywall"];

function Push() { usePush(); usePurchases(); return null; }

// A new account answers the onboarding questions once (the sign-up screen leaves a note, the questions page clears it).
function OnboardingGate() {
  const router = useRouter();
  useEffect(() => {
    Promise.all([SecureStore.getItemAsync("eclipse-onboarding-pending"), SecureStore.getItemAsync("eclipse-onboarding-done")]).then(([p, d]) => { if (p && !d) router.replace("/onboarding" as never); }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export default function TabsLayout() {
  return (
    <SessionProvider>
      <AuthHeadersProvider>
      <Push />
      <OnboardingGate />
      <Tabs tabBar={() => <Bar />} screenOptions={{ headerShown: false, freezeOnBlur: true, sceneStyle: { backgroundColor: "transparent" } }}>
        <Tabs.Screen name="index" />
        <Tabs.Screen name="create" />
        <Tabs.Screen name="library" />
        <Tabs.Screen name="core" />
        {HIDDEN.map((n) => <Tabs.Screen key={n} name={n} />)}
      </Tabs>
      <FloatingAtlas />
      </AuthHeadersProvider>
    </SessionProvider>
  );
}
