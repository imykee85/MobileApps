// The media upload agreement. Every upload from the phone asks first; the upload only goes ahead after "I agree, continue".
// Wording follows Eclipse's own terms (the four points are the same promises as the Higgsfield-style dialog, in Eclipse's words).
import { useEffect, useState } from "react";
import { Modal, Pressable, View } from "react-native";
import * as SecureStore from "expo-secure-store";
import { Text } from "@/components/AppText";
import { ScaleView } from "@/components/ScaleView";
import { useTheme } from "@/theme";

type Ask = (answer: boolean) => void;
const hosts: ((resolve: Ask) => void)[] = []; // newest last
// Once the person has agreed on this phone, the agreement is not shown again for any upload.
const KEY = "eclipse-rights-agreed";

// Resolves true when the person agrees (or agreed before), false when they cancel. Call it right before an upload.
export async function askRights(): Promise<boolean> {
  if (await SecureStore.getItemAsync(KEY).catch(() => null)) return true;
  return new Promise((resolve) => {
    const open = hosts.at(-1);
    if (!open) { resolve(false); return; }
    open((agreed) => {
      if (agreed) SecureStore.setItemAsync(KEY, "1").catch(() => {});
      resolve(agreed);
    });
  });
}

export function RightsGateHost() {
  const t = useTheme();
  const [pending, setPending] = useState<Ask | null>(null);
  useEffect(() => {
    // A screen shown in its own window (Previs) carries a second host, because the phone cannot open this one behind that window. The newest one answers; the earlier one comes back after it.
    const ask = (resolve: Ask) => setPending(() => resolve);
    hosts.push(ask);
    return () => { const i = hosts.indexOf(ask); if (i >= 0) hosts.splice(i, 1); };
  }, []);
  function answer(agreed: boolean) {
    const r = pending;
    setPending(null);
    // The picker that follows waits for this pop-up to be gone, or an iPhone silently does not open it.
    setTimeout(() => r?.(agreed), 450);
  }
  const points = [
    "The media I upload is mine, or I have permission to use it.",
    "People in my pictures, videos and voices have given their consent.",
    "I will not use uploads to deceive anyone or to copy someone's likeness or voice without permission.",
    "I understand that generations made with these files use Eclipse credits.",
  ];
  return (
    <Modal visible={!!pending} transparent animationType="fade" onRequestClose={() => answer(false)}>
      <ScaleView>
        <Pressable accessibilityLabel="Cancel" style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "rgba(0,0,0,0.66)" }} onPress={() => answer(false)} />
        <View pointerEvents="box-none" style={{ flex: 1, justifyContent: "center", padding: 16 }}>
          <View accessibilityViewIsModal style={{ gap: 16, padding: 24, borderWidth: 1, borderColor: t.line2, borderRadius: 28, backgroundColor: t.bg }}>
            <Text style={{ color: t.fg, fontSize: 22, fontWeight: "700" }}>Media upload agreement</Text>
            <View style={{ gap: 12 }}>
              {points.map((p) => (
                <View key={p} style={{ flexDirection: "row", gap: 10 }}>
                  <Text style={{ color: t.accent, fontSize: 15, fontWeight: "700" }}>•</Text>
                  <Text style={{ flex: 1, color: t.fg2, fontSize: 15, lineHeight: 21 }}>{p}</Text>
                </View>
              ))}
            </View>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
              <Pressable accessibilityRole="button" onPress={() => answer(false)} style={{ flex: 1, minHeight: 46, borderRadius: 999, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: t.fg, fontSize: 16, fontWeight: "600" }}>Cancel</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => answer(true)} style={{ flex: 1.4, minHeight: 46, borderRadius: 999, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: t.onAccent, fontSize: 16, fontWeight: "600" }}>I agree, continue</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </ScaleView>
    </Modal>
  );
}
