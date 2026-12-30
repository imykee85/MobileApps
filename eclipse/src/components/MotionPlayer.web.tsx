import { forwardRef, useImperativeHandle } from "react";
import { View } from "react-native";
import { Text } from "@/components/AppText";
import { useTheme } from "@/theme";
import type { PlayerApi, PlayerProps } from "./MotionPlayer";

// Desktop-browser preview stand-in only: the real player runs in the phone's web view (MotionPlayer.tsx).
export type { PlayerApi, PlayerSpec } from "./MotionPlayer";
export const MotionPlayer = forwardRef<PlayerApi, PlayerProps>(function MotionPlayer(_p, ref) {
  const t = useTheme();
  useImperativeHandle(ref, () => ({ play: () => {}, pause: () => {}, seek: () => {}, setLoop: () => {}, exportMp4: () => {}, cancelExport: () => {} }));
  return <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.muted, fontSize: 14 }}>Motion preview</Text></View>;
});
