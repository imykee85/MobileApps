import * as Clipboard from "expo-clipboard";
import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Check, Copy, Crown } from "lucide-react-native";
import { Text } from "@/components/AppText";
import { Sheet } from "@/components/kit";
import { LoopClip } from "@/components/LoopClip";
import { PremiumLock } from "@/components/PremiumLock";
import { Page } from "@/components/Shell";
import { errText, useApi } from "@/lib/api";
import { art } from "@/lib/art";
import { findCollection, itemsOf, type PremiumItem } from "@/lib/premium";
import { sidePad, vw } from "@/lib/scale";
import { useAccess } from "@/lib/use-access";
import { useTheme } from "@/theme";

const ratioOf = (r?: string) => { const [a, b] = (r ?? "4 / 5").split("/").map(Number); return a && b ? a / b : 0.8; };

// A premium collection, laid out like Motion graphics: two columns of pictures and clips; a tap opens the item with the prompt behind it.
export default function Collection() {
  const t = useTheme();
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  const { below } = useAccess();
  const [open, setOpen] = useState<PremiumItem | null>(null);
  const c = findCollection(String(slug ?? ""));
  useEffect(() => { setOpen(null); }, [slug]);
  if (below("growth")) return <PremiumLock title={c?.name ?? "Collection"} />;
  const items = c ? itemsOf(c.slug) : [];
  const gap = 10, w = Math.floor((vw() - 2 * sidePad() - gap) / 2);
  const cols: PremiumItem[][] = [[], []], tall = [0, 0];
  for (const it of items) { const k = tall[0] <= tall[1] ? 0 : 1; cols[k].push(it); tall[k] += 1 / ratioOf(it.ratio); }
  return (
    <Page title={c?.name ?? "Collection"} back pad={false}>
      <View style={{ paddingHorizontal: sidePad(), gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 4 }}>
          <Text style={{ color: t.fg, fontSize: 31, fontWeight: "700", letterSpacing: -1 }}>{c?.name ?? "Collection"}</Text>
          <Crown size={20} color="#e8b923" fill="#f4c430" />
        </View>
        <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24 }}>{c?.blurb ?? "This collection could not be found."}</Text>
      </View>
      {items.length === 0 ? <Text style={{ color: t.muted, fontSize: 15, textAlign: "center", paddingVertical: 40 }}>Nothing here yet.</Text> : (
        <View style={{ paddingHorizontal: sidePad(), flexDirection: "row", gap }}>
          {cols.map((col, i) => (
            <View key={i} style={{ width: w, gap }}>
              {col.map((it) => (
                <Pressable key={it.id} accessibilityLabel={`Open ${it.title}`} onPress={() => setOpen(it)} style={{ width: w, height: Math.round(w / ratioOf(it.ratio)), borderRadius: 14, overflow: "hidden", backgroundColor: t.card }}>
                  {it.kind === "video"
                    ? <View pointerEvents="none" style={{ flex: 1 }}><LoopClip src={it.src} poster={it.poster} style={{ flex: 1 }} /></View>
                    : <Image source={art(it.src)} style={{ flex: 1 }} contentFit="cover" />}
                </Pressable>
              ))}
            </View>
          ))}
        </View>
      )}
      <Sheet open={!!open} onClose={() => setOpen(null)} tall>
        {open && c ? <Detail key={`${c.slug}/${open.id}`} slug={c.slug} name={c.name} item={open} /> : null}
      </Sheet>
    </Page>
  );
}

function Detail({ slug, name, item }: { slug: string; name: string; item: PremiumItem }) {
  const t = useTheme();
  const api = useApi();
  const [prompt, setPrompt] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let live = true;
    api.get<{ prompt?: string }>(`/api/premium/${slug}/${item.id}`).then((r) => { if (live) setPrompt(r.prompt ?? ""); }).catch((e) => { if (live) setError(errText(e, "The prompt could not be loaded.")); });
    return () => { live = false; };
  }, [api, slug, item.id]);
  const r = ratioOf(item.ratio), h = Math.min(420, Math.round((vw() - 40) / r)), w = Math.round(h * r);
  return (
    <View style={{ gap: 14 }}>
      <View style={{ width: w, height: h, alignSelf: "center", borderRadius: 14, overflow: "hidden" }}>
        {item.kind === "video" ? <LoopClip src={item.src} poster={item.poster} style={{ flex: 1 }} /> : <Image source={art(item.src)} style={{ flex: 1 }} contentFit="cover" />}
      </View>
      <Text style={{ color: t.fg, fontSize: 24, fontWeight: "700", letterSpacing: -0.4 }}>{item.title}</Text>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 16 }}><Text style={{ color: t.muted }}>Collection</Text><Text style={{ color: t.fg }}>{name}</Text></View>
      <Text style={{ color: t.muted2, fontSize: 12, fontWeight: "700", letterSpacing: 1.1 }}>PROMPT</Text>
      {prompt ? (
        <>
          <Text style={{ color: t.fg2, fontSize: 15, lineHeight: 22 }} selectable>{prompt}</Text>
          <Pressable onPress={async () => { await Clipboard.setStringAsync(prompt); setCopied(true); setTimeout(() => setCopied(false), 1800); }} style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, height: 42, paddingHorizontal: 18, borderRadius: 999, borderWidth: 1, borderColor: t.line2 }}>
            {copied ? <Check size={15} color={t.fg} /> : <Copy size={15} color={t.fg} />}<Text style={{ color: t.fg, fontSize: 15, fontWeight: "500" }}>{copied ? "Copied" : "Copy prompt"}</Text>
          </Pressable>
        </>
      ) : error ? <Text style={{ color: t.muted, fontSize: 15 }}>{error}</Text> : <ActivityIndicator style={{ alignSelf: "flex-start" }} />}
    </View>
  );
}
