import { Play, X } from "lucide-react-native";
import { useEvent } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { Page } from "@/components/Shell";
import { Sheet } from "@/components/kit";
import { API_URL } from "@/lib/config";
import { courses, lessons, type Lesson } from "@/lib/academy";
import { useTheme } from "@/theme";

// The Academy, copied from the website's tutorial page: three short lessons, then longer courses. A Watch button with no video yet carries a Soon tag and says so.
const TONES = [["#3a1a1a", "#7a1d1d"], ["#1a2a3a", "#1d4a7a"], ["#2a1a3a", "#4d1d7a"]];

function Player({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => { p.play(); });
  useEvent(player, "playingChange", { isPlaying: player.playing });
  return <VideoView player={player} style={{ width: "100%", aspectRatio: 16 / 9, borderRadius: 14, backgroundColor: "#000" }} nativeControls contentFit="contain" />;
}

export default function Academy() {
  const t = useTheme();
  const [playing, setPlaying] = useState<Lesson | null>(null);
  const [notReady, setNotReady] = useState("");
  const card = (key: string, tag: string, title: string, i: number, video: string | undefined, line?: string) => (
    <View key={key} style={{ gap: 12, padding: 22, borderRadius: 24, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card }}>
      <Text style={{ color: t.muted2, fontSize: 12, fontWeight: "600", letterSpacing: 1.2 }}>{tag}</Text>
      <Text style={{ color: t.fg, fontSize: 20, fontWeight: "700", letterSpacing: -0.3 }}>{title}</Text>
      {line ? <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22 }}>{line}</Text> : null}
      <View style={{ height: 150, borderRadius: 16, backgroundColor: TONES[i % 3][1], alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
        <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" }}><Play size={22} color="#fff" fill="#fff" /></View>
      </View>
      <Pressable onPress={() => (video ? setPlaying({ title, video }) : setNotReady(title))} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 46, borderRadius: 23, borderWidth: 1, borderColor: t.line2 }}>
        <Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>Watch</Text>
        {!video ? <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}><Text style={{ color: t.muted, fontSize: 10, fontWeight: "600", letterSpacing: 0.6 }}>SOON</Text></View> : null}
      </Pressable>
      {notReady === title && !video ? <Text style={{ color: t.muted, fontSize: 14 }}>This video is not ready yet.</Text> : null}
    </View>
  );
  return (
    <Page title="Academy" back>
      <Text style={{ color: t.fg, fontSize: 31, fontWeight: "700", letterSpacing: -1 }}>Eclipse tutorial</Text>
      <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24 }}>Three short lessons on getting from an idea to a finished image. Watch them in order, or jump straight to the one you need.</Text>
      {lessons.map((l, i) => card(l.title, `${i + 1} · LESSON`, l.title, i, l.video))}
      <Text style={{ color: t.fg, fontSize: 26, fontWeight: "700", letterSpacing: -0.6, marginTop: 14 }}>Academy</Text>
      <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24 }}>Longer courses for when you want to go further.</Text>
      {courses.map((c, i) => card(c.title, "COURSE", c.title, i, c.video, c.line))}
      <Sheet open={!!playing} onClose={() => setPlaying(null)} tall>
        {playing?.video ? <View style={{ gap: 12 }}><Player uri={playing.video.startsWith("http") ? playing.video : `${API_URL}${playing.video}`} /><Text style={{ color: t.fg, fontSize: 16, fontWeight: "600" }}>{playing.title}</Text></View> : null}
      </Sheet>
    </Page>
  );
}
