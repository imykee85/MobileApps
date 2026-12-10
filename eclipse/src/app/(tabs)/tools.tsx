import { useRouter } from "expo-router";
import { Image } from "expo-image";
import { Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { Page } from "@/components/Shell";
import { Heading, Muted } from "@/components/kit";
import { TOOLS } from "@/lib/catalog";
import { API_URL } from "@/lib/config";
import { useTheme } from "@/theme";

export default function Tools() {
  const t = useTheme();
  const router = useRouter();
  return (
    <Page title="Tools">
      <Muted>Small tools for one job each.</Muted>
      <Heading>What do you want to build?</Heading>
      <Pressable onPress={() => router.push("/core")} style={{ borderWidth: 1, borderColor: t.line2, backgroundColor: t.input, borderRadius: 20, padding: 14 }}><Text style={{ color: t.placeholder, fontSize: 16 }}>Describe a tool, for example: turn my product photo into a lookbook</Text></Pressable>
      {TOOLS.map((x) => (
        <View key={x.id} style={{ gap: 8 }}>
          <View style={{ height: 210, borderRadius: 20, overflow: "hidden", borderWidth: 1, borderColor: t.line }}>
            <Image source={{ uri: `${API_URL}${x.image}` }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
            <View style={{ position: "absolute", inset: 0, backgroundColor: "rgba(0,0,0,.35)", alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#fff", fontSize: 28, fontWeight: "800", textTransform: "uppercase" }}>{x.name}</Text></View>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontSize: 17, fontWeight: "600" }}>{x.name}</Text><Muted>{x.blurb}</Muted></View>
            <Pressable onPress={() => router.push({ pathname: "/core", params: { start: x.start } })} style={{ backgroundColor: t.accent, borderRadius: 20, paddingHorizontal: 20, minHeight: 40, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.onAccent, fontWeight: "600" }}>Open</Text></Pressable>
          </View>
        </View>
      ))}
    </Page>
  );
}
