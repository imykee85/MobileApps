import { MenuView } from "@react-native-menu/menu";
import { type ReactNode } from "react";
import { Platform, View } from "react-native";
import type { Source } from "@/lib/device-pick";

// The "+" menu: the same phone pop-up as the aspect ratio and quality chips (MenuPick), with Photo Library, Take Photo or Video and Choose Files.
// The chosen source goes to onSelect; the screen runs the picker for it.
export function PlusMenu({ onSelect, children, disabled }: { onSelect: (s: Source) => void; children: ReactNode; disabled?: boolean }) {
  if (Platform.OS === "web") return <View>{children}</View>;
  return (
    <MenuView
      shouldOpenOnLongPress={false}
      isAnchoredToRight={false}
      actions={[
        { id: "library", title: "Photo Library" },
        { id: "camera", title: "Take Photo or Video" },
        { id: "files", title: "Choose Files" },
      ]}
      onPressAction={({ nativeEvent }) => { if (!disabled) onSelect(nativeEvent.event as Source); }}
    >
      {children}
    </MenuView>
  );
}
