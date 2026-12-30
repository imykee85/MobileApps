import { Camera, Folder, Image as ImageIcon } from "lucide-react-native";
import { type ReactNode, useRef, useState } from "react";
import { Modal, Platform, Pressable, Text, View, useWindowDimensions } from "react-native";
import type { Source } from "@/lib/device-pick";
import { useTheme } from "@/theme";

// The "+" upload pop-up, drawn to match the webapp's pop-up (Photo Library, Take Photo or Video, Choose Files):
// a rounded card with an icon and a label per row, opened just above the button it belongs to.
// The chosen source goes to onSelect; the screen runs the picker for it.
const ROWS: { id: Source; label: string; Icon: typeof ImageIcon }[] = [
  { id: "library", label: "Photo Library", Icon: ImageIcon },
  { id: "camera", label: "Take Photo or Video", Icon: Camera },
  { id: "files", label: "Choose Files", Icon: Folder },
];
const CARD_WIDTH = 250;
const ROW_HEIGHT = 46;

export function PlusMenu({ onSelect, children, disabled }: { onSelect: (s: Source) => void; children: ReactNode; disabled?: boolean }) {
  const t = useTheme();
  const { width: screenW } = useWindowDimensions();
  const anchor = useRef<{ measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void } | null>(null);
  const [open, setOpen] = useState(false);
  const [left, setLeft] = useState(12);
  const [anchorY, setAnchorY] = useState(0);
  const dark = t.mode === "dark";
  const cardBg = dark ? "#2c2c2e" : "#efeff2";
  const ink = dark ? "#ffffff" : "#000000";
  const iconInk = dark ? "#ffffff" : "#000000";

  if (Platform.OS === "web") return <View>{children}</View>;

  const show = () => {
    if (disabled) return;
    anchor.current?.measureInWindow((x, y) => {
      setLeft(Math.min(Math.max(12, x), screenW - CARD_WIDTH - 12));
      setAnchorY(y);
      setOpen(true);
    });
  };

  const choose = (src: Source) => {
    setOpen(false);
    setTimeout(() => onSelect(src), 320);
  };

  return (
    <>
      <View ref={anchor as never} collapsable={false}>
        <Pressable onPress={show} accessibilityRole="button" disabled={disabled}>{children}</Pressable>
      </View>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <Pressable style={{ flex: 1 }} onPress={() => setOpen(false)} accessibilityLabel="Close">
          <View
            style={{
              position: "absolute",
              left,
              top: Math.max(12, anchorY - (ROWS.length * ROW_HEIGHT + 16) - 10),
              width: CARD_WIDTH,
              backgroundColor: cardBg,
              borderRadius: 22,
              paddingVertical: 8,
              shadowColor: "#000",
              shadowOpacity: dark ? 0.5 : 0.18,
              shadowRadius: 18,
              shadowOffset: { width: 0, height: 8 },
              elevation: 12,
            }}
          >
            {ROWS.map(({ id, label, Icon }) => (
              <Pressable
                key={id}
                onPress={() => choose(id)}
                accessibilityRole="button"
                accessibilityLabel={label}
                style={({ pressed }) => ({ height: ROW_HEIGHT, flexDirection: "row", alignItems: "center", paddingHorizontal: 16, gap: 14, backgroundColor: pressed ? (dark ? "#3a3a3c" : "#e2e2e6") : "transparent" })}
              >
                <Icon size={20} color={iconInk} strokeWidth={1.8} />
                <Text style={{ color: ink, fontSize: 17, fontWeight: "400" }}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}
