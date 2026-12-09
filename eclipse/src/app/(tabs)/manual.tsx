import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { Text } from "@/components/AppText";
import { Page } from "@/components/Shell";
import { MANUAL } from "@/lib/manual";
import { useTheme } from "@/theme";

// The manual for one screen or tool, copied from the web's /manual/<id>: only that screen's controls.
export default function Manual() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const e = MANUAL[id ?? ""];
  return (
    <Page title="Manual" account>
      {e ? (
        <View style={{ gap: 6 }}>
          <Text style={{ color: t.muted, fontSize: 12, letterSpacing: 1.7, marginTop: -10 }}>MANUAL</Text>
          <Text style={{ color: t.fg, fontSize: 28, fontWeight: "700", letterSpacing: -0.6 }}>{e.title}</Text>
          <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24, marginBottom: 12 }}>{e.intro}</Text>
          {e.items.map((i) => (
            <View key={i.name} style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: t.line2, gap: 3 }}>
              <Text style={{ color: t.fg, fontSize: 16, fontWeight: "600" }}>{i.name}</Text>
              <Text style={{ color: t.muted, fontSize: 15, lineHeight: 23 }}>{i.text}</Text>
            </View>
          ))}
        </View>
      ) : <Text style={{ color: t.muted, fontSize: 16 }}>This manual page was not found.</Text>}
    </Page>
  );
}
