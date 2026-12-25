import { forwardRef, useImperativeHandle } from "react";
import { View } from "react-native";
import { Text } from "@/components/AppText";
import { useTheme } from "@/theme";
import type { ViewerApi, ViewerProps } from "./Viewer3D";

// Preview in a desktop browser only: the real viewer runs in the phone's web view (Viewer3D.tsx).
export type { Bg, Format, ModelInfo, ViewerApi } from "./Viewer3D";
export const FORMATS = [["glb", "GLB", "Textures and colours kept"], ["obj", "OBJ", "Shape only, no colours"], ["stl", "STL", "Shape only, for 3D printing"], ["usdz", "USDZ", "For Apple AR"]] as const;
export const Viewer3D = forwardRef<ViewerApi, ViewerProps>(function Viewer3D({ label }, ref) {
  const t = useTheme();
  useImperativeHandle(ref, () => ({ still: () => {}, download: () => {} }));
  return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#16161a" }}><Text style={{ color: t.muted, fontSize: 14 }}>3D model: {label}</Text></View>;
});
