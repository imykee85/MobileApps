import { Play } from "lucide-react-native";
import { CloseButton } from "@/components/CloseButton";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useState } from "react";
import { Image } from "expo-image";
import { File as FsFile, Paths } from "expo-file-system";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/AppText";
import { HomePage } from "@/components/HomePage";
import { ScaleView } from "@/components/ScaleView";
import { API_URL } from "@/lib/config";
import { SCALE } from "@/lib/scale";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const u = (n: number) => Math.round(n * SCALE * 10) / 10; // sizes drawn on the website's 760-unit layout, shown at their real size

const FILM_URL = `${API_URL}/landing/why-eclipse.mp4`;
const FILM_POSTER = `${API_URL}/landing/why-eclipse-poster.jpg`;
// The film is downloaded as soon as the welcome screen opens, so tapping the button plays it at once.
const film = new FsFile(Paths.cache, "why-eclipse.mp4");
let filmReady: Promise<string | null> | null = null;
function fetchFilm(): Promise<string | null> {
  if (!filmReady) filmReady = FsFile.downloadFileAsync(FILM_URL, film).then((f) => f.uri).catch(() => null);
  return filmReady;
}

// The "Why Eclipse?" button of the website's hero: an outlined pill with a play icon that opens the film in a pop-up and plays it.
function Film({ onClose }: { onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const [src, setSrc] = useState(FILM_URL);
  useEffect(() => { let live = true; fetchFilm().then((uri) => { if (live && uri) setSrc(uri); }); return () => { live = false; }; }, []);
  const [sy, setSy] = useState(0);
  const [vh, setVh] = useState(0);
  const player = useVideoPlayer(src, (p) => { p.play(); });
  return (
    <ScaleView insets>
      <View style={{ flex: 1, backgroundColor: "#f0ede8" }}>
        <ScrollView scrollEventThrottle={50} onScroll={(e) => setSy(e.nativeEvent.contentOffset.y)} onLayout={(e) => setVh(e.nativeEvent.layout.height)} showsVerticalScrollIndicator={false} contentContainerStyle={{ backgroundColor: "#f0ede8" }}>
          {/* the screen starts with the One canvas section: the film sits inside it, above its heading, on the section's own background */}
          <View style={{ height: insets.top + 32 }} />
          <HomePage scrollY={sy - (insets.top + 32)} viewH={vh} film={<View style={{ flex: 1 }}><Image source={{ uri: FILM_POSTER }} style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }} contentFit="cover" /><VideoView player={player} style={{ width: "100%", height: "100%" }} contentFit="cover" nativeControls /></View>} />
          {/* two empty lines under the last section so its text does not run into the edge of the phone */}
          <View style={{ height: 64 }} />
        </ScrollView>
        <CloseButton onPress={onClose} colors={{ bg: "rgba(17,17,17,0.06)", border: "rgba(17,17,17,0.18)", icon: "#111111" }} style={{ position: "absolute", top: insets.top + 8, right: 16, zIndex: 5 }} />
      </View>
    </ScaleView>
  );
}

// Called when the app launches: the film and its poster are downloaded and kept on the phone, so the pop-up opens without waiting.
export function warmWhyEclipse() {
  void fetchFilm();
  void Image.prefetch(FILM_POSTER).catch(() => {});
}

export function WhyEclipse() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={{ flexDirection: "row", alignItems: "center", gap: u(10), height: u(64), paddingHorizontal: u(30), borderRadius: u(32), borderWidth: 1, borderColor: "rgba(255,255,255,0.4)", backgroundColor: "rgba(0,0,0,0.25)" }}>
        <Play size={u(18)} color="#fff" fill="#fff" strokeWidth={0} />
        <Text style={{ color: "#fff", fontSize: u(23), fontFamily: "Inter_500Medium" }}>Why Eclipse?</Text>
      </Pressable>
      <Modal visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>{open ? <Film onClose={() => setOpen(false)} /> : null}</Modal>
    </>
  );
}
