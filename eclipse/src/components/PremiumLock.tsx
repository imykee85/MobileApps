import { Crown } from "lucide-react-native";
import { useRouter } from "expo-router";
import { View } from "react-native";
import { Text } from "@/components/AppText";
import { Page } from "@/components/Shell";
import { Button } from "@/components/ui";
import { useTheme } from "@/theme";

// The website's PremiumGuard screen: the crowned collections and Motion graphics are for Growth and Scale.
export function PremiumLock({ title }: { title: string }) {
  const t = useTheme();
  const router = useRouter();
  return (
    <Page title={title}>
      <View style={{ alignItems: "center", gap: 16, paddingTop: 70 }}>
        <Crown size={36} color={t.accent} />
        <Text style={{ color: t.fg, fontSize: 24, fontWeight: "700", textAlign: "center" }}>Premium collections</Text>
        <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24, textAlign: "center", maxWidth: 420 }}>This is included in Growth and Scale. Upgrade to open it.</Text>
        <View style={{ gap: 10, alignSelf: "stretch", marginTop: 6 }}>
          <Button label="See plans" onPress={() => router.push({ pathname: "/settings", params: { tab: "billing" } })} />
          <Button label="Back to dashboard" secondary onPress={() => router.navigate("/")} />
        </View>
      </View>
    </Page>
  );
}
