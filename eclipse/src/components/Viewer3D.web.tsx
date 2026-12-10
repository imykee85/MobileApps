import { forwardRef, useImperativeHandle } from "react";
import { View } from "react-native";
import { Text } from "@/components/AppText";
import { useTheme } from "@/theme";

// Preview in a desktop browser only: the real viewer runs in the phone's web view (Viewer3D.tsx).
export type Bg = "dark" | "light" | "studio";
export type ModelInfo = { faces: number; parts: number; w: number; h: number; d: number };
export type Format = "glb" | "obj" | "stl" | "usdz";
export const FORMATS = [["glb", "GLB", "Textures and colours kept"], ["obj", "OBJ", "Shape only, no colours"], ["stl", "STL", "Shape only, for 3D printing"], ["usdz", "USDZ", "For Apple AR"]] as const;
export type ViewerApi = { still: () => void; download: (f: Format) => void };
export const Viewer3D = forwardRef<ViewerApi, { path: string; label: string; wire?: boolean; grid?: boolean; bg?: Bg; bright?: boolean; token: string; b64?: string; onInfo?: (i: ModelInfo | null) => void; onNote?: (t: string) => void }>(function Viewer3D({ label }, ref) {
  const t = useTheme();
  useImperativeHandle(ref, () => ({ still: () => {}, download: () => {} }));
  return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#16161a" }}><Text style={{ color: t.muted, fontSize: 14 }}>3D model: {label}</Text></View>;
});
