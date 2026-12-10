import * as Linking from "expo-linking";
import { ExternalLink } from "lucide-react-native";
import { View } from "react-native";
import { Text } from "@/components/AppText";
import { Page } from "@/components/Shell";
import { Card, Muted } from "@/components/kit";
import { Button } from "@/components/ui";
import { API_URL } from "@/lib/config";
import { useTheme } from "@/theme";

// For the big editors that are not in the app yet (Canvas, 3D models, motion graphics...): says so plainly and opens the same screen on the website.
export function OpenOnWeb({ title, path, line }: { title: string; path: string; line: string }) {
  const t = useTheme();
  return (
    <Page title={title}>
      <Card style={{ gap: 12, alignItems: "flex-start" }}>
        <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: t.hover, alignItems: "center", justifyContent: "center" }}><ExternalLink size={22} color={t.fg} /></View>
        <Text style={{ color: t.fg, fontSize: 20, fontWeight: "700" }}>{title}</Text>
        <Muted>{line}</Muted>
        <Muted>This part of Eclipse is not in the app yet. Open it on the website, signed in with the same account; everything you make there shows up here too.</Muted>
        <Button label="Open on the website" onPress={() => Linking.openURL(`${API_URL}${path}`)} />
      </Card>
    </Page>
  );
}
