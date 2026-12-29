import { MenuView } from "@react-native-menu/menu";
import { createElement, type ReactNode } from "react";
import { Platform, View } from "react-native";

// A chip that opens the phone's own pop-up list, like the website's <select> does on an iPhone: the system menu with a check next to the chosen one.
// (In the browser preview it is a real <select>.)
export function MenuPick({ options, value, onChange, children, disabled, style }: { options: { id: string; label: string }[]; value: string; onChange: (id: string) => void; children: ReactNode; disabled?: boolean; style?: object }) {
  if (Platform.OS !== "web") {
    return (
      <MenuView style={style} shouldOpenOnLongPress={false} actions={options.map((o) => ({ id: o.id, title: o.label, state: o.id === value ? ("on" as const) : ("off" as const) }))} onPressAction={({ nativeEvent }) => onChange(nativeEvent.event)}>
        {children}
      </MenuView>
    );
  }
  // The browser's own list, laid invisibly over the chip.
  return (
    <View style={style}>
      {children}
      {createElement("select", { "aria-label": "Choose", value, disabled, onChange: (e: { target: { value: string } }) => onChange(e.target.value), style: { position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer" } }, options.map((o) => createElement("option", { key: o.id, value: o.id }, o.label)))}
    </View>
  );
}
