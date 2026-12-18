import { X } from "lucide-react-native";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "@/theme";

// The close button of every panel and sheet: an X inside a round outline, the same as the sheets' own close button.
export function CloseButton({ onPress, label = "Close", disabled, style }: { onPress: () => void; label?: string; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={disabled} hitSlop={8} style={[{ width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: t.line2, backgroundColor: t.hover, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.5 : 1 }, style]}>
      <X size={18} color={t.fg} />
    </Pressable>
  );
}
