import { useEffect, useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { ScaleView } from "@/components/ScaleView";
import { useTheme } from "@/theme";

// The app's own confirmation pop-up, used instead of the system alert so its text never follows the phone's text size.
// Same call as the system one: Alert.alert(title, message?, [{ text, style, onPress }]).
type Button = { text: string; style?: "default" | "cancel" | "destructive"; onPress?: () => void };
type Req = { title: string; message?: string; buttons: Button[] };
const hosts: ((r: Req) => void)[] = []; // newest last
export const Alert = {
  alert(title: string, message?: string, buttons?: Button[]) { hosts.at(-1)?.({ title, message, buttons: buttons?.length ? buttons : [{ text: "OK" }] }); },
};

export function AlertHost() {
  const t = useTheme();
  const [req, setReq] = useState<Req | null>(null);
  useEffect(() => { hosts.push(setReq); return () => { const i = hosts.indexOf(setReq); if (i >= 0) hosts.splice(i, 1); }; }, []); // the newest host answers, like RightsGate
  // The button's action waits for the pop-up to be gone: an iPhone silently drops a screen (browser, share, picker) opened while another is still closing.
  const close = (b?: Button) => { setReq(null); if (b?.onPress) setTimeout(b.onPress, 450); };
  const cancel = req?.buttons.find((b) => b.style === "cancel");
  return (
    <Modal visible={!!req} transparent animationType="fade" onRequestClose={() => close(cancel)}>
      <ScaleView>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center", padding: 28 }}>
          <View style={{ width: "100%", maxWidth: 340, backgroundColor: t.card, borderRadius: 18, borderWidth: 1, borderColor: t.line, padding: 20, gap: 10 }}>
            <Text style={{ color: t.fg, fontSize: 17, fontWeight: "600", textAlign: "center" }}>{req?.title}</Text>
            {req?.message ? <Text style={{ color: t.muted, fontSize: 15, textAlign: "center" }}>{req.message}</Text> : null}
            <View style={{ gap: 8, marginTop: 6 }}>
              {req?.buttons.map((b, i) => (
                <Pressable key={i} onPress={() => close(b)} style={{ height: 46, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: b.style === "destructive" ? t.danger : b.style === "cancel" ? t.input : t.accent, borderWidth: b.style === "cancel" ? t.edge : 0, borderColor: t.line }}>
                  <Text style={{ color: b.style === "cancel" ? t.fg : "#fff", fontSize: 16, fontWeight: "600" }}>{b.text}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </ScaleView>
    </Modal>
  );
}
