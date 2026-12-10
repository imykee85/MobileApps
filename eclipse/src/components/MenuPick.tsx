import { Text } from "@/components/AppText";
import { MenuView } from "@react-native-menu/menu";
import { Check } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { Platform, Pressable, View } from "react-native";
import { useTheme } from "@/theme";

// A chip that opens the phone's own pop-up list, like the website's <select> does on an iPhone: the system menu with a check next to the chosen one.
// (The preview in a browser has no system menu, so there it falls back to a plain list under the chip.)
export function MenuPick({ options, value, onChange, children, disabled, style }: { options: { id: string; label: string }[]; value: string; onChange: (id: string) => void; children: ReactNode; disabled?: boolean; style?: object }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  if (Platform.OS !== "web") {
    return (
      <MenuView style={style} shouldOpenOnLongPress={false} actions={options.map((o) => ({ id: o.id, title: o.label, state: o.id === value ? ("on" as const) : ("off" as const) }))} onPressAction={({ nativeEvent }) => onChange(nativeEvent.event)}>
        {children}
      </MenuView>
    );
  }
  return (
    <View style={style}>
      <Pressable disabled={disabled} onPress={() => setOpen((v) => !v)}>{children}</Pressable>
      {open ? (
        <View style={{ position: "absolute", bottom: 40, left: 0, zIndex: 20, minWidth: 140, borderRadius: 12, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, overflow: "hidden" }}>
          {options.map((o) => (
            <Pressable key={o.id} onPress={() => { onChange(o.id); setOpen(false); }} style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 12, paddingVertical: 10 }}>
              <Text style={{ color: t.fg, fontSize: 15 }}>{o.label}</Text>{o.id === value ? <Check size={14} color={t.accent} /> : null}
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}
