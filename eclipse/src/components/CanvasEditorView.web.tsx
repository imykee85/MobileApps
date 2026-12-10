import { Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { useTheme } from "@/theme";

// Desktop-browser preview stand-in only: the real canvas runs in the phone's web view (CanvasEditorView.tsx).
export function CanvasEditorView({ onClose }: { projectId: string; canvasId: string; onClose: () => void }) {
  const t = useTheme();
  return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 12 }}><Text style={{ color: t.muted }}>The canvas editor runs on the phone.</Text><Pressable onPress={onClose}><Text style={{ color: t.accent }}>Back</Text></Pressable></View>;
}
