import { Modal, Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { useTheme } from "@/theme";

// Desktop-browser preview stand-in only: the real ShotMap runs in the phone's web view (ShotMapSheet.tsx).
export type ShotUse = { guide: { id: string; url: string; seconds: number }; prompt: string; aspect: string; seconds: number; refs: { type: "upload" | "render"; id: string; label?: string; url: string }[] };
export function ShotMapSheet({ open, onClose }: { open: boolean; onClose: () => void; onUse: (u: ShotUse) => void; projectId?: string | null; model?: { id: string; name: string } | null; film?: string | null }) {
  const t = useTheme();
  return <Modal visible={open} onRequestClose={onClose}><View style={{ flex: 1, backgroundColor: t.bg, alignItems: "center", justifyContent: "center" }}><Pressable onPress={onClose}><Text style={{ color: t.fg, fontSize: 16 }}>ShotMap (phone only). Close</Text></Pressable></View></Modal>;
}
