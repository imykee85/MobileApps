import { Tabs } from "expo-router";
import { Compass, Home, Library, Plus } from "lucide-react-native";
import { useTheme } from "@/theme";

// The same four tabs as the web app's phone bar: Home, Create, Library, Core.
export default function TabsLayout() {
  const t = useTheme();
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: t.accent, tabBarInactiveTintColor: t.muted, tabBarStyle: { backgroundColor: t.bg, borderTopColor: t.line } }}>
      <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: ({ color, size }) => <Home color={color} size={size} /> }} />
      <Tabs.Screen name="create" options={{ title: "Create", tabBarIcon: ({ color, size }) => <Plus color={color} size={size} /> }} />
      <Tabs.Screen name="library" options={{ title: "Library", tabBarIcon: ({ color, size }) => <Library color={color} size={size} /> }} />
      <Tabs.Screen name="core" options={{ title: "Core", tabBarIcon: ({ color, size }) => <Compass color={color} size={size} /> }} />
    </Tabs>
  );
}
