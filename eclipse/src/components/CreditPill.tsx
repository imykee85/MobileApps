import { Pressable, StyleSheet } from "react-native";
import { Text } from "@/components/AppText";
import CoinIcon from "@/components/CoinIcon";
import { credits, shortNumber, useCredits } from "@/lib/hooks";
import { useTheme } from "@/theme";

/** The balance at the top of a screen: the coin and the whole credits. */
export function CreditPill({ onPress }: { onPress: () => void }) {
  const t = useTheme();
  const { credits: c } = useCredits();
  return (
    <Pressable accessibilityLabel="Credits" onPress={onPress} style={[s.pill, { borderColor: t.line2 }]}>
      <CoinIcon size={17} color={t.fg} />
      <Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>{c ? shortNumber(credits(c.balance)) : "..."}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({ pill: { height: 36, borderRadius: 18, borderWidth: 1, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 6 } });
