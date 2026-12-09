import * as SecureStore from "expo-secure-store";
import { cloneElement, useEffect, useState, type ReactElement } from "react";
import { menuGroups } from "@/components/Shell";
import { ConnectMark } from "@/components/NavIcons";
import { Tabs, usePathname, useRouter } from "expo-router";
import { Home, Library, Network, Plus } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useKeyboard } from "@/components/ScaleView";
import { SessionProvider } from "@/lib/session";
import { useTheme } from "@/theme";

// The four tabs of the web app's phone bar. Every other screen is a hidden tab of this group, so the bar stays on every page; the tab it belongs to stays lit.
const GROUPS: { name: string; label: string; href: "/" | "/create" | "/library" | "/core"; icon: typeof Home; paths: string[] }[] = [
  { name: "index", label: "Home", href: "/", icon: Home, paths: ["/", "/notifications", "/settings", "/academy", "/portfolio", "/certificates", "/motion"] },
  { name: "create", label: "Create", href: "/create", icon: Plus, paths: ["/create", "/image", "/video", "/audio", "/design", "/treatment", "/prompts", "/canvas", "/agents", "/gallery", "/assets", "/ingredients"] },
  { name: "library", label: "Library", href: "/library", icon: Library, paths: ["/library"] },
  { name: "core", label: "Core", href: "/core", icon: Network, paths: ["/core", "/skills", "/tools", "/memory", "/connectors"] },
];

// The Create tab, copied from the website's CreateTab: a plus with "Create" on the chooser (and until a studio has been used); inside a studio it shows that studio's icon and name and keeps the last one on other pages.
const SLOT_PATHS = ["/image", "/agents", "/canvas", "/ingredients", "/gallery", "/assets", "/treatment", "/prompts", "/video", "/audio", "/design"];
const SLOT_KEY = "eclipse-create-slot";

function Bar() {
  const t = useTheme();
  const path = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const kb = useKeyboard();
  const [slot, setSlot] = useState<string | null>(null);
  useEffect(() => {
    if (SLOT_PATHS.includes(path)) { setSlot(path); SecureStore.setItemAsync(SLOT_KEY, path).catch(() => {}); return; }
    SecureStore.getItemAsync(SLOT_KEY).then((v) => { if (v && SLOT_PATHS.includes(v)) setSlot((c) => c ?? v); }).catch(() => {});
  }, [path]);
  // The account pages (settings, portfolio, certificates, support, academy, motion) have no bottom bar on the web either.
  if (kb > 0 || path === "/" || path === "" || ["/settings", "/portfolio", "/certificates", "/support", "/academy", "/motion"].includes(path) || path.startsWith("/motion/")) return null;
  return (
    <View style={{ flexDirection: "row", backgroundColor: t.bg, paddingBottom: Math.max(insets.bottom, 8), paddingTop: 8, borderTopWidth: 1, borderTopColor: t.line }}>
      {GROUPS.map((g) => {
        const on = g.paths.includes(path === "" ? "/" : path);
        const I = g.icon;
        const sl = g.name === "create" && slot && path !== "/create" ? menuGroups("").flatMap((x) => x.items).find((i) => i.href === slot) : null;
        const label = sl ? sl.label : g.label;
        return (
          <Pressable key={g.name} onPress={() => router.navigate(g.name === "create" && slot ? (slot as never) : g.href)} style={{ flex: 1, alignItems: "center", gap: 3 }}>
            <View style={{ paddingHorizontal: 18, paddingVertical: 6, borderRadius: 18, backgroundColor: on ? t.active : "transparent" }}>{sl ? cloneElement(sl.icon as ReactElement<{ color?: string }>, { color: on ? t.fg : t.muted }) : g.name === "core" ? <ConnectMark size={22} color={on ? t.fg : t.muted} /> : <I size={22} color={on ? t.fg : t.muted} />}</View>
            <Text style={{ color: on ? t.fg : t.muted, fontSize: 12, fontWeight: on ? "600" : "500" }}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const HIDDEN = ["image", "video", "audio", "design", "treatment", "prompts", "canvas", "agents", "gallery", "assets", "ingredients", "skills", "tools", "memory", "connectors", "notifications", "settings", "support", "academy", "portfolio", "certificates", "motion"];

export default function TabsLayout() {
  return (
    <SessionProvider>
      <Tabs tabBar={() => <Bar />} screenOptions={{ headerShown: false, freezeOnBlur: true, sceneStyle: { backgroundColor: "transparent" } }}>
        <Tabs.Screen name="index" />
        <Tabs.Screen name="create" />
        <Tabs.Screen name="library" />
        <Tabs.Screen name="core" />
        {HIDDEN.map((n) => <Tabs.Screen key={n} name={n} />)}
      </Tabs>
    </SessionProvider>
  );
}
