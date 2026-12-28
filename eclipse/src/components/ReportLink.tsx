import { Flag } from "lucide-react-native";
import { Pressable } from "react-native";
import { Alert } from "@/components/AppAlert";
import { errText, useApi } from "@/lib/api";
import { REPORT_REASONS, REPORT_THANKS } from "@/lib/report";
import { useTheme } from "@/theme";

// The Report flag beside anything the app made: pick what is wrong, send, and see that it arrived.
export function ReportLink({ kind, targetId, note, size = 15, box = 44 }: { kind: "reply" | "audio" | "model3d" | "motion" | "previs" | "upload"; targetId: string; /** The words being reported, so we can read them. */ note?: string; size?: number; box?: number }) {
  const t = useTheme();
  const api = useApi();
  async function send(reason: string) {
    try { await api.post("/api/public/report", { kind, targetId, reason, note: note?.slice(0, 900) }); Alert.alert("Report sent", REPORT_THANKS); }
    catch (e) { Alert.alert("Not sent", errText(e, "Could not send the report.")); }
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Report" hitSlop={8} onPress={() => Alert.alert("Report", "What is wrong?", [...REPORT_REASONS.map((r) => ({ text: r, onPress: () => void send(r) })), { text: "Cancel", style: "cancel" as const }])} style={{ width: box, height: box, alignItems: "center", justifyContent: "center" }}>
      <Flag size={size} color={t.muted2} />
    </Pressable>
  );
}
