import { X } from "lucide-react-native";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "@/theme";

// The close button of every panel and sheet: an X inside a round outline, the same as the sheets' own close button.
export function CloseButton({ onPress, label = "Close", disabled, style, colors }: { onPress: () => void; label?: string; disabled?: boolean; style?: StyleProp<ViewStyle>; colors?: { bg: string; border: string; icon: string } }) {
  const t = useTheme();
  const c = colors ?? { bg: t.hover, border: t.line2, icon: t.fg };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={disabled} hitSlop={8} style={[{ width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: c.border, backgroundColor: c.bg, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.5 : 1 }, style]}>
      <X size={18} color={c.icon} />
    </Pressable>
  );
}
