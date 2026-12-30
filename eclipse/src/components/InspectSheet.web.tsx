import { Modal, Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import type { PrevisFilm, PrevisScene } from "@/lib/previs";
import { useTheme } from "@/theme";

// Desktop-browser preview stand-in only: the real one runs in the phone's web view (InspectSheet.tsx).
export function InspectSheet({ scene, onBack }: { film: PrevisFilm; scene: PrevisScene; atlas: boolean; onBack: () => void; onFilm: (f: PrevisFilm) => void }) {
  const t = useTheme();
  return <Modal visible onRequestClose={onBack}><View style={{ flex: 1, backgroundColor: t.bg, alignItems: "center", justifyContent: "center" }}><Pressable onPress={onBack}><Text style={{ color: t.fg, fontSize: 16 }}>{`Inspect: ${scene.title} (phone only). Close`}</Text></Pressable></View></Modal>;
}
