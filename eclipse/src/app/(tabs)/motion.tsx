import * as Clipboard from "expo-clipboard";
import { useEvent } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import { Check, Copy, Pause, Play } from "lucide-react-native";
import { memo, useMemo, useState } from "react";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/AppText";
import { LoopClip } from "@/components/LoopClip";
import { PremiumLock } from "@/components/PremiumLock";
import { Page } from "@/components/Shell";
import { Sheet } from "@/components/kit";
import { MOTION_TAGS, motionPrompts, postUrl, tagCount, type MotionPrompt, type MotionTag } from "@/lib/motion-catalog";
import { motionPromptText } from "@/lib/motion-catalog-prompts";
import { sidePad, vw } from "@/lib/scale";
import { useAccess } from "@/lib/use-access";
import { useTheme } from "@/theme";

// Motion graphics, copied from the website's MotionView: a count, a sort, a play/pause for the previews, topic chips with counts, then the videos in two columns (pages of 24 with Show more).
// A card is just the clip; tapping it opens the full clip with its details and the prompt.
const PAGE = 24;
const SORTS = [["popular", "Popular"], ["newest", "Newest"], ["title", "Title"]] as const;
const ratio = (r: string) => { const m = r.match(/(\d+)\s*\/\s*(\d+)/); return m ? Number(m[1]) / Number(m[2]) : 1; };

const Card = memo(function Card({ p, w, paused, onOpen }: { p: MotionPrompt; w: number; paused: boolean; onOpen: (p: MotionPrompt) => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={() => onOpen(p)} style={{ width: w, marginBottom: 10 }}>
      <LoopClip src={p.preview} poster={p.poster} hold={paused} style={{ width: w, height: w / ratio(p.ratio), borderRadius: 16, backgroundColor: t.card }} />
    </Pressable>
  );
});

function Full({ uri, ratio: r }: { uri: string; ratio: number }) {
  const player = useVideoPlayer(uri, (p) => { p.loop = true; p.play(); });
  useEvent(player, "playingChange", { isPlaying: player.playing });
  return <VideoView player={player} style={{ width: "100%", aspectRatio: r, borderRadius: 14, backgroundColor: "#000" }} nativeControls contentFit="contain" />;
}

export default function Motion() {
  const t = useTheme();
  const { below } = useAccess();
  const [tag, setTag] = useState<MotionTag | null>(null);
  const [sort, setSort] = useState<"popular" | "newest" | "title">("popular");
  const [paused, setPaused] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<MotionPrompt | null>(null);
  const [copied, setCopied] = useState(false);
  const items = useMemo(() => {
    const list = motionPrompts.filter((p) => !tag || p.tags.includes(tag));
    if (sort === "title") return [...list].sort((a, b) => a.title.localeCompare(b.title));
    if (sort === "newest") return [...list].reverse();
    return list;
  }, [tag, sort]);
  const gap = 10, w = Math.floor((vw() - sidePad() * 2 - gap) / 2);
  const cols = useMemo(() => {
    const c: MotionPrompt[][] = [[], []], h = [0, 0];
    items.slice(0, shown).forEach((p) => { const k = h[0] <= h[1] ? 0 : 1; c[k].push(p); h[k] += 1 / ratio(p.ratio); });
    return c;
  }, [items, shown]);
  if (below("growth")) return <PremiumLock title="Motion graphics" />;
  const chip = (label: string, on: boolean, onPress: () => void, count?: number) => (
    <Pressable key={label} onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 9, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: on ? t.accent : t.line2, backgroundColor: on ? "rgba(192,7,7,0.14)" : "transparent" }}>
      <Text style={{ color: on ? t.fg : t.muted, fontSize: 14, fontWeight: "500" }}>{label}</Text>
      {count != null ? <Text style={{ color: t.muted2, fontSize: 12 }}>{count}</Text> : null}
    </Pressable>
  );
  const prompt = open ? motionPromptText[open.id] : undefined;
  return (
    <Page title="Motion graphics" back pad={false}>
      <View style={{ paddingHorizontal: sidePad(), gap: 14 }}>
        <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24 }}>Motion videos made with AI, with the prompts behind them.</Text>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={{ color: t.muted, fontSize: 15 }}>{items.length} {items.length === 1 ? "video" : "videos"}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {SORTS.map(([id, label]) => <Pressable key={id} onPress={() => { setSort(id); setShown(PAGE); }}><Text style={{ color: sort === id ? t.fg : t.muted, fontSize: 14, fontWeight: sort === id ? "700" : "500", paddingHorizontal: 6 }}>{label}</Text></Pressable>)}
            <Pressable accessibilityLabel={paused ? "Play previews" : "Pause previews"} onPress={() => setPaused((v) => !v)} style={{ width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}>{paused ? <Play size={16} color={t.fg} /> : <Pause size={16} color={t.fg} />}</Pressable>
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {chip("All", tag === null, () => { setTag(null); setShown(PAGE); }, motionPrompts.length)}
          {MOTION_TAGS.map((x) => chip(x, tag === x, () => { setTag(tag === x ? null : x); setShown(PAGE); }, tagCount(x)))}
        </ScrollView>
      </View>
      {items.length === 0 ? <Text style={{ color: t.muted, padding: sidePad(), textAlign: "center" }}>Nothing under this topic yet.</Text> : (
        <View style={{ paddingHorizontal: sidePad(), flexDirection: "row", gap }}>
          {cols.map((c, i) => <View key={i} style={{ width: w }}>{c.map((p) => <Card key={p.id} p={p} w={w} paused={paused} onOpen={(m) => { setOpen(m); setCopied(false); }} />)}</View>)}
        </View>
      )}
      {shown < items.length ? <Pressable onPress={() => setShown((n) => n + PAGE)} style={{ alignSelf: "center", paddingVertical: 12, paddingHorizontal: 24, borderRadius: 999, borderWidth: 1, borderColor: t.line2 }}><Text style={{ color: t.fg, fontSize: 15, fontWeight: "500" }}>Show more ({items.length - shown} left)</Text></Pressable> : null}
      <Sheet open={!!open} onClose={() => setOpen(null)} tall>
        {open ? (
          <View style={{ gap: 14 }}>
            <Full uri={open.video} ratio={ratio(open.ratio)} />
            <Text style={{ color: t.fg, fontSize: 24, fontWeight: "700", letterSpacing: -0.4 }}>{open.title}</Text>
            {([["Model", open.model], ["Tries", open.tries], ["Topics", open.tags.join(", ")], ["Posted", open.posted]] as const).map(([k, v]) => <View key={k} style={{ flexDirection: "row", justifyContent: "space-between", gap: 16 }}><Text style={{ color: t.muted }}>{k}</Text><Text style={{ color: t.fg, flexShrink: 1, textAlign: "right" }}>{v}</Text></View>)}
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 16 }}><Text style={{ color: t.muted }}>By</Text><Pressable onPress={() => Linking.openURL(postUrl(open))}><Text style={{ color: t.fg, textDecorationLine: "underline" }}>{open.name} (@{open.handle})</Text></Pressable></View>
            {prompt ? (
              <>
                <Text style={{ color: t.muted2, fontSize: 12, fontWeight: "700", letterSpacing: 1.1 }}>PROMPT</Text>
                <Text style={{ color: t.fg2, fontSize: 15, lineHeight: 22 }} selectable>{prompt}</Text>
                <Pressable onPress={async () => { await Clipboard.setStringAsync(prompt); setCopied(true); setTimeout(() => setCopied(false), 1800); }} style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, height: 42, paddingHorizontal: 20, borderRadius: 21, borderWidth: 1, borderColor: t.line2 }}>
                  {copied ? <Check size={15} color={t.fg} /> : <Copy size={15} color={t.fg} />}<Text style={{ color: t.fg, fontSize: 15, fontWeight: "500" }}>{copied ? "Copied" : "Copy prompt"}</Text>
                </Pressable>
              </>
            ) : null}
          </View>
        ) : null}
      </Sheet>
    </Page>
  );
}
