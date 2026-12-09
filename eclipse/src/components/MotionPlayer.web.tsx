import { forwardRef, useImperativeHandle } from "react";
import { View } from "react-native";
import { Text } from "@/components/AppText";
import type { MotionAspect, MotionAudio } from "@/lib/motion-spec";
import { useTheme } from "@/theme";

// Desktop-browser preview stand-in only: the real player runs in the phone's web view (MotionPlayer.tsx).
export type PlayerSpec = { code: string; aspect: MotionAspect; duration: number; loop: boolean; palette: { bg: string; fg: string; accent: string; colors: string[] }; images: { type: "upload" | "render"; id: string; label?: string }[] };
export type PlayerApi = { play: () => void; pause: () => void; seek: (t: number) => void; setLoop: (v: boolean) => void; exportMp4: (o: { short: 1080 | 2160; fps: 24 | 30 | 60; blur: boolean; name: string; keep: (uri: string, name: string) => Promise<void> }) => void; cancelExport: () => void };
export const MotionPlayer = forwardRef<PlayerApi, { spec: PlayerSpec | null; audio?: MotionAudio | null; token: string; onTime?: (t: number) => void; onPlaying?: (p: boolean) => void; onError?: (m: string | null) => void; onProgress?: (p: number) => void; onExportDone?: (msg: string | null, err?: string) => void }>(function MotionPlayer(_p, ref) {
  const t = useTheme();
  useImperativeHandle(ref, () => ({ play: () => {}, pause: () => {}, seek: () => {}, setLoop: () => {}, exportMp4: () => {}, cancelExport: () => {} }));
  return <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.muted, fontSize: 14 }}>Motion preview</Text></View>;
});
