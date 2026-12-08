import { useRouter, type Href } from "expo-router";
import { ArrowUpRight, Box, Clapperboard, Image as ImageIcon, Mic } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { Image } from "expo-image";
import { Page } from "@/components/Shell";
import { Heading, Muted } from "@/components/kit";
import { API_URL } from "@/lib/config";
import { useTheme } from "@/theme";

const CARDS: { n: string; title: string; line: string; href: Href; pic: string; icon: typeof Mic }[] = [
  { n: "01", title: "Image Studio", line: "Campaign-grade stills from a single prompt.", href: "/image", pic: "/dashboard/product-1.jpg", icon: ImageIcon },
  { n: "02", title: "Video Studio", line: "Cinematic clips with motion, sound and story.", href: "/video", pic: "/dashboard/motion-card-poster.jpg", icon: Clapperboard },
  { n: "03", title: "Audio Studio", line: "Voices, sound effects, music and transcripts.", href: "/audio", pic: "/dashboard/portrait-2.jpg", icon: Mic },
  { n: "04", title: "Design Studio", line: "3D models and motion graphics.", href: "/design", pic: "/dashboard/product-3.jpg", icon: Box },
];

export default function Create() {
  const t = useTheme();
  const router = useRouter();
  return (
    <Page title="Eclipse Studio">
      <Text style={{ color: t.accent, fontSize: 12, fontWeight: "700", letterSpacing: 1.4 }}>CREATE</Text>
      <Heading>What are we creating?</Heading>
      <Muted>Choose a studio. Everything you make is saved to your gallery.</Muted>
      {CARDS.map((c) => (
        <Pressable key={c.n} onPress={() => router.push(c.href)} style={{ height: 190, borderRadius: 22, overflow: "hidden", borderWidth: 1, borderColor: t.line }}>
          <Image source={{ uri: `${API_URL}${c.pic}` }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
          <View style={{ position: "absolute", inset: 0, backgroundColor: "rgba(0,0,0,0.45)" }} />
          <View style={{ position: "absolute", right: 14, top: 14, width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" }}><ArrowUpRight size={20} color="#fff" /></View>
          <View style={{ position: "absolute", left: 18, bottom: 16, right: 18, gap: 3 }}>
            <Text style={{ color: "#ffffffcc", fontSize: 13, letterSpacing: 1.2 }}>{c.n}</Text>
            <Text style={{ color: "#fff", fontSize: 24, fontWeight: "700" }}>{c.title}</Text>
            <Text style={{ color: "#ffffffcc", fontSize: 15 }}>{c.line}</Text>
          </View>
        </Pressable>
      ))}
      <Pressable onPress={() => router.push("/treatment")} style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 18, padding: 16 }}><Text style={{ color: t.fg, fontSize: 16, fontWeight: "600" }}>Plan first with Treatment</Text><Muted>Shape the idea before you make it.</Muted></Pressable>
    </Page>
  );
}
