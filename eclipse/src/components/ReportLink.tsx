import { Flag } from "lucide-react-native";
import { useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { ScaleView } from "@/components/ScaleView";
import { errText, useApi } from "@/lib/api";
import { REPORT_REASONS, REPORT_THANKS } from "@/lib/report";
import { useTheme } from "@/theme";

// The Report flag beside anything the app made: pick what is wrong, send, and see that it arrived.
// It opens its own window instead of the shared pop-up, which did not open from the Core chat (build 47).
export function ReportLink({ kind, targetId, note, size = 15, box = 44 }: { kind: "reply" | "audio" | "model3d" | "motion" | "previs" | "upload"; targetId: string; /** The words being reported, so we can read them. */ note?: string; size?: number; box?: number }) {
  const t = useTheme();
  const api = useApi();
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  const close = () => { setOpen(false); setResult(""); };
  async function send(reason: string) {
    if (busy) return;
    setBusy(true);
    try { await api.post("/api/public/report", { kind, targetId, reason, note: note?.slice(0, 900) }); setResult(REPORT_THANKS); }
    catch (e) { setResult(errText(e, "Could not send the report.")); }
    finally { setBusy(false); }
  }
  const button = (label: string, onPress: () => void, quiet = false) => (
    <Pressable key={label} accessibilityRole="button" onPress={onPress} style={{ height: 46, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: quiet ? t.input : t.accent, borderWidth: quiet ? t.edge : 0, borderColor: t.line, opacity: busy ? 0.5 : 1 }}>
      <Text style={{ color: quiet ? t.fg : "#fff", fontSize: 16, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Report" hitSlop={8} onPress={() => setOpen(true)} style={{ width: box, height: box, alignItems: "center", justifyContent: "center" }}>
        <Flag size={size} color={t.muted2} />
      </Pressable>
      {open ? (
        <Modal visible transparent animationType="fade" onRequestClose={close}>
          <ScaleView>
            <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center", padding: 28 }}>
              <View style={{ width: "100%", maxWidth: 340, backgroundColor: t.card, borderRadius: 18, borderWidth: 1, borderColor: t.line, padding: 20, gap: 8 }}>
                <Text style={{ color: t.fg, fontSize: 17, fontWeight: "600", textAlign: "center" }}>{result ? (result === REPORT_THANKS ? "Report sent" : "Not sent") : "Report"}</Text>
                <Text style={{ color: t.muted, fontSize: 15, textAlign: "center", marginBottom: 6 }}>{result || "What is wrong?"}</Text>
                {result ? button("OK", close) : [...REPORT_REASONS.map((r) => button(r, () => void send(r))), button("Cancel", close, true)]}
              </View>
            </View>
          </ScaleView>
        </Modal>
      ) : null}
    </>
  );
}
