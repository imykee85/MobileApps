import { Crown } from "lucide-react-native";
import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { Text } from "@/components/AppText";
import { PremiumLock } from "@/components/PremiumLock";
import { Page } from "@/components/Shell";
import { findCollection, itemsOf } from "@/lib/premium";
import { useAccess } from "@/lib/use-access";
import { useTheme } from "@/theme";

// A premium collection, copied from the website's CollectionView: its name with the crown, one line, then the items (none are published yet, so it says so).
export default function Collection() {
  const t = useTheme();
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  const { below } = useAccess();
  const c = findCollection(String(slug ?? ""));
  if (below("growth")) return <PremiumLock title={c?.name ?? "Collection"} />;
  const items = c ? itemsOf(c.slug) : [];
  return (
    <Page title={c?.name ?? "Collection"} back>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Text style={{ color: t.fg, fontSize: 31, fontWeight: "700", letterSpacing: -1 }}>{c?.name ?? "Collection"}</Text>
        <Crown size={20} color="#e8b923" fill="#f4c430" />
      </View>
      <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24 }}>{c?.blurb ?? "This collection could not be found."}</Text>
      {items.length === 0 ? <Text style={{ color: t.muted, fontSize: 15, textAlign: "center", paddingVertical: 40 }}>Nothing here yet.</Text> : null}
    </Page>
  );
}
