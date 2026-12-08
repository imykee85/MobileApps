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
  { name: "create", label: "Create", href: "/create", icon: Plus, paths: ["/create", "/image", "/video", "/audio", "/design", "/treatment", "/prompts", "/canvas", "/agents"] },
  { name: "library", label: "Library", href: "/library", icon: Library, paths: ["/library", "/gallery", "/assets", "/ingredients"] },
  { name: "core", label: "Core", href: "/core", icon: Network, paths: ["/core", "/skills", "/tools", "/memory", "/connectors"] },
];

function Bar() {
  const t = useTheme();
  const path = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const kb = useKeyboard();
  if (kb > 0 || path === "/" || path === "") return null;
  return (
    <View style={{ flexDirection: "row", backgroundColor: t.bg, paddingBottom: Math.max(insets.bottom, 8), paddingTop: 8, borderTopWidth: 1, borderTopColor: t.line }}>
      {GROUPS.map((g) => {
        const on = g.paths.includes(path === "" ? "/" : path);
        const I = g.icon;
        return (
          <Pressable key={g.name} onPress={() => router.navigate(g.href)} style={{ flex: 1, alignItems: "center", gap: 3 }}>
            <View style={{ paddingHorizontal: 18, paddingVertical: 6, borderRadius: 18, backgroundColor: on ? t.active : "transparent" }}><I size={22} color={on ? t.fg : t.muted} /></View>
            <Text style={{ color: on ? t.fg : t.muted, fontSize: 12, fontWeight: on ? "600" : "500" }}>{g.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const HIDDEN = ["image", "video", "audio", "design", "treatment", "prompts", "canvas", "agents", "gallery", "assets", "ingredients", "skills", "tools", "memory", "connectors", "notifications", "settings", "academy", "portfolio", "certificates", "motion"];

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
