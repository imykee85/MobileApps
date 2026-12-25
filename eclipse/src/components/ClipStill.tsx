import { Image } from "expo-image";
import * as VideoThumbnails from "expo-video-thumbnails";
import { Play } from "lucide-react-native";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { useTheme } from "@/theme";

// A still of one of the person's clips, for lists and attachments. A list can hold a hundred clips: playing them all at once would bring the phone down, so one picture is taken from each,
// two at a time, and kept until the app closes.
const kept = new Map<string, string>();
const line: (() => Promise<void>)[] = [];
let busy = 0;
function next() { while (busy < 2 && line.length) { busy++; void line.shift()!().finally(() => { busy--; next(); }); } }
const still = (id: string, url: string) => new Promise<string>((res) => {
  line.push(async () => {
    if (!kept.has(id)) try { kept.set(id, (await VideoThumbnails.getThumbnailAsync(url, { time: 300, quality: 0.5 })).uri); } catch { /* the play mark stays */ }
    res(kept.get(id) ?? "");
  });
  next();
});

export function ClipStill({ id, url }: { id: string; url?: string | null }) {
  const t = useTheme();
  const [uri, setUri] = useState(kept.get(id) ?? "");
  useEffect(() => {
    if (uri || !url) return;
    let live = true;
    void still(id, url).then((u) => { if (live && u) setUri(u); });
    return () => { live = false; };
  }, [id, url, uri]);
  return (
    <View style={{ width: "100%", height: "100%", alignItems: "center", justifyContent: "center" }}>
      {uri ? <Image source={{ uri }} style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }} contentFit="cover" /> : null}
      <Play size={18} color={uri ? "#fff" : t.muted} />
    </View>
  );
}
