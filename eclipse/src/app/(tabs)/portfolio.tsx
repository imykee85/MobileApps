import * as Clipboard from "expo-clipboard";
import * as ImageManipulator from "expo-image-manipulator";
import * as Linking from "expo-linking";
import { useVideoPlayer, VideoView } from "expo-video";
import { Check, Copy, ExternalLink, Link2, Monitor, Moon, Plus, Radio, Smartphone, Sun } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { Image, Pressable, View, type ViewStyle } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { Page } from "@/components/Shell";
import { pickFromDevice } from "@/lib/device-pick";
import { errText, useApi } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { useSession } from "@/lib/session";
import { useTheme } from "@/theme";
import { PlusMenu } from "@/components/PlusMenu";
import type { Source } from "@/lib/device-pick";

// Ported from the website's PortfolioView (src/components/portfolio). The draft saves to the account as you type (and is kept on this phone); Publish puts it live at /p/<address>.
const SLOTS = ["Cover", "About", "Contact"] as const;
type Draft = {
  headline: string; tagline: string; theme: "dark" | "light"; slug: string; projectIds: string[];
  role: string; location: string; statement: string; about: string;
  email: string; phone: string; website: string; socials: string; services: string; clients: string;
  photos: Record<string, string>;
};
const EMPTY: Draft = {
  headline: "", tagline: "", theme: "dark", slug: "", projectIds: [],
  role: "", location: "", statement: "", about: "",
  email: "", phone: "", website: "", socials: "", services: "", clients: "", photos: {},
};
type Media = { id: string; kind: "image" | "video"; width: number | null; height: number | null };
type Work = { id: string; kind: "image" | "video"; url: string };
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

export default function Portfolio() {
  const t = useTheme();
  const api = useApi();
  const { projects } = useSession();
  const apiRef = useRef(api); apiRef.current = api;
  const [d, setD] = useState<Draft>(EMPTY);
  const [slot, setSlot] = useState<(typeof SLOTS)[number]>("Cover");
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const [note, setNote] = useState(""), [error, setError] = useState("");
  const [media, setMedia] = useState<Media[]>([]);
  const [work, setWork] = useState<Work[]>([]);
  const [published, setPublished] = useState(false);
  const [online, setOnline] = useState<boolean | null>(null); // null while checking; false without sign-in: the draft stays on this phone
  const [busy, setBusy] = useState(false), [copied, setCopied] = useState(false);
  const dirty = useRef(false);
  const dRef = useRef(d); dRef.current = d;
  const host = API_URL.replace(/^https?:\/\//, "");

  useEffect(() => {
    let local: Draft | null = null;
    apiRef.current.get<{ portfolio: (Draft & { published: boolean }) | null; media: Media[] }>("/api/portfolio").then((r) => {
      setOnline(true); setMedia(r.media ?? []);
      if (r.portfolio) { const { published: pub, ...rest } = r.portfolio; setD({ ...EMPTY, ...rest }); setPublished(pub); }
      else if (local) dirty.current = true;
    }).catch(() => setOnline(false));
  }, []);

  // The finished pictures and videos of the chosen projects, with fresh links (a link made earlier expires).
  useEffect(() => {
    let live = true;
    void Promise.all(media.slice(0, 12).map((m) => apiRef.current.get<{ imageUrl?: string | null }>(`/api/generations/${m.id}`)
      .then((r) => (r.imageUrl ? { id: m.id, kind: m.kind, url: r.imageUrl } : null)).catch(() => null)))
      .then((l) => { if (live) setWork(l.filter((x): x is Work => !!x)); });
    return () => { live = false; };
  }, [media]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => { dirty.current = true; setD((p) => ({ ...p, [k]: v })); setNote(""); setError(""); };
  const slug = d.slug || slugify(d.headline) || "your-name";
  const save = useCallback(async (): Promise<boolean> => {
    if (!online) return false;
    dirty.current = false;
    try {
      const r = await apiRef.current.put<{ portfolio?: { slug?: string; published?: boolean }; media?: Media[] }>("/api/portfolio", { ...dRef.current, slug: dRef.current.slug || slugify(dRef.current.headline) });
      setMedia(r.media ?? []); setPublished(Boolean(r.portfolio?.published));
      if (r.portfolio?.slug && r.portfolio.slug !== dRef.current.slug) setD((p) => ({ ...p, slug: r.portfolio!.slug! }));
      return true;
    } catch (e) { setError(errText(e)); dirty.current = true; return false; }
  }, [online]);
  // Autosave a moment after the last change.
  useEffect(() => {
    if (!online || !dirty.current) return;
    const id = setTimeout(() => { void save().then((ok) => { if (ok) setNote("Saved."); }); }, 900);
    return () => clearTimeout(id);
  }, [d, online, save]);

  async function publish() {
    if (!online) { setError("Publishing needs a signed-in account."); return; }
    setBusy(true); setError(""); setNote("");
    try { if (!(await save())) return; await apiRef.current.post("/api/portfolio", { action: "publish" }); setPublished(true); setNote("Your page is live."); } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }
  async function unpublish() {
    setBusy(true); setError(""); setNote("");
    try { await apiRef.current.post("/api/portfolio", { action: "unpublish" }); setPublished(false); setNote("Your page is no longer public."); } catch { setError("Could not take the page down."); } finally { setBusy(false); }
  }
  async function pick(src?: Source) {
    try {
      // The same iPhone menu as the website's photo upload.
      const a = await pickFromDevice(src);
      if (!a) return;
      if (a.kind !== "picture") { setError("Add a photo here."); return; }
      const out = await ImageManipulator.manipulateAsync(a.uri, [{ resize: (a.width ?? 0) >= (a.height ?? 0) ? { width: 640 } : { height: 640 } }], { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true });
      set("photos", { ...d.photos, [slot]: `data:image/jpeg;base64,${out.base64}` });
    } catch { setError("That image could not be read."); }
  }
  const copyLink = async () => { await Clipboard.setStringAsync(`${API_URL}/p/${slug}`); setCopied(true); setTimeout(() => setCopied(false), 1800); };
  const chosen = projects.filter((p) => d.projectIds.includes(p.id));
  const dark = d.theme === "dark";

  const card = { gap: 14, padding: 22, borderWidth: 1, borderColor: t.line2, borderRadius: 30, backgroundColor: t.card } as const;
  const label = { color: t.muted, fontSize: 12, letterSpacing: 1.7, fontWeight: "500" } as const;
  const inputStyle = { color: t.fg, fontSize: 15, paddingVertical: 14, paddingHorizontal: 18, borderWidth: 1, borderColor: t.line2, borderRadius: 18, backgroundColor: t.input } as const;
  const field = (text: string, v: string, k: keyof Draft, ph: string, rows = 0) => (
    <View style={{ gap: 8 }}>
      <Text style={label}>{text}</Text>
      <TextInput value={v} onChangeText={(x) => set(k, x as never)} placeholder={ph} placeholderTextColor={t.placeholder} multiline={rows > 0} autoCapitalize="none"
        style={[inputStyle, rows > 0 && { minHeight: 22 + rows * 22, textAlignVertical: "top" }]} />
    </View>
  );
  const btn = (text: string, on: () => void, o: { primary?: boolean; off?: boolean; icon?: React.ReactNode } = {}) => (
    <Pressable key={text} onPress={on} disabled={o.off} style={({ pressed }) => ({ height: 44, borderRadius: 999, paddingHorizontal: 20, flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: o.primary ? t.accent : "transparent", borderWidth: o.primary ? 0 : 1, borderColor: t.line2, opacity: o.off ? 0.45 : pressed && o.primary ? 0.85 : 1 })}>
      {o.icon}<Text style={{ color: o.primary ? t.onAccent : t.fg, fontSize: 15, fontWeight: "500" }}>{text}</Text>
    </Pressable>
  );
  const num = (n: string) => <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.onAccent, fontSize: 13, fontWeight: "600" }}>{n}</Text></View>;
  const site = dark ? { bg: "#0b0b0b", fg: "#f2f2f2" } : { bg: "#faf8f5", fg: "#141414" };
  const phone = device === "phone";
  const siteBox: ViewStyle = { padding: 26, borderRadius: 18, backgroundColor: site.bg, width: "100%", maxWidth: phone ? 320 : undefined, alignSelf: "center" };
  const h4 = { color: site.fg, opacity: 0.6, fontSize: 12, fontWeight: "600", letterSpacing: 1.9, marginTop: 20, marginBottom: 6 } as const;
  const body = { color: site.fg, fontSize: 14, lineHeight: 22, opacity: 0.9 } as const;

  return (
    <Page title="Portfolio" account>
      <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24, marginTop: -4 }}>Pick your projects. The page builds itself from your finished media and lives at a link you can send anyone.</Text>

      <View style={card}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", paddingVertical: 9, paddingHorizontal: 14, borderRadius: 999, backgroundColor: t.input }}>
          <Radio size={14} color={t.muted} /><Text style={{ color: t.muted, fontSize: 13 }}>{published ? "Live" : "Draft · not published"}</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 46, paddingHorizontal: 16, borderWidth: 1, borderColor: t.line2, borderRadius: 999, backgroundColor: t.input }}>
          <Link2 size={15} color={t.muted} /><Text numberOfLines={1} style={{ color: t.muted, fontSize: 14, flexShrink: 1 }}>{host}/p/</Text>
          <TextInput value={d.slug} onChangeText={(x) => set("slug", slugify(x))} placeholder={slug} placeholderTextColor={t.placeholder} autoCapitalize="none" accessibilityLabel="Page address" style={{ flex: 1, minWidth: 0, color: t.fg, fontSize: 14, fontWeight: "500", height: 44 }} />
          {d.slug.length > 2 ? <Check size={16} color="#4cc26b" /> : null}
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {btn(copied ? "Copied" : "Copy link", copyLink, { off: !published, icon: copied ? <Check size={15} color={t.fg} /> : <Copy size={15} color={t.fg} /> })}
          {published ? btn("View", () => Linking.openURL(`${API_URL}/p/${slug}`), { icon: <ExternalLink size={15} color={t.fg} /> }) : null}
          {btn("Save draft", async () => { setError(""); const ok = await save(); setNote(ok ? "Saved." : online ? "" : "Sign in to save your draft."); })}
          {published ? btn("Unpublish", unpublish, { off: busy }) : null}
          {btn(published ? "Update page" : "Publish", publish, { primary: true, off: busy })}
        </View>
        {error ? <Text role="alert" style={{ color: t.accent, fontSize: 13 }}>{error}</Text> : <Text style={{ color: t.muted, fontSize: 13 }}>{note || (online === false ? "Your draft is saved on this device. Sign in to publish." : "Your draft saves as you type.")}</Text>}
      </View>

      <View style={card}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>{num("1")}<Text style={{ color: t.fg, fontSize: 18, fontWeight: "600" }}>About you</Text></View>
        {field("HEADLINE", d.headline, "headline", "Your name or studio")}
        {field("ONE LINE ABOUT YOU", d.tagline, "tagline", "Product visuals and short ads for modern brands")}
        <View style={{ gap: 10 }}>
          <Text style={label}>PAGE THEME</Text>
          <View style={{ flexDirection: "row", alignSelf: "flex-start", gap: 2, padding: 4, borderWidth: 1, borderColor: t.line2, borderRadius: 999, backgroundColor: t.input }} accessibilityRole="radiogroup">
            {(["dark", "light"] as const).map((m) => (
              <Pressable key={m} onPress={() => set("theme", m)} accessibilityRole="radio" accessibilityState={{ selected: d.theme === m }} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, backgroundColor: d.theme === m ? t.active : "transparent" }}>
                {m === "dark" ? <Moon size={14} color={d.theme === m ? t.fg : t.muted} /> : <Sun size={14} color={d.theme === m ? t.fg : t.muted} />}
                <Text style={{ color: d.theme === m ? t.fg : t.muted, fontSize: 14, fontWeight: "500" }}>{m === "dark" ? "Dark" : "Light"}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>

      <View style={card}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>{num("2")}<Text style={{ color: t.fg, fontSize: 18, fontWeight: "600" }}>Projects on the page</Text></View>
        {projects.length === 0 ? <Text style={{ color: t.muted, fontSize: 14, lineHeight: 21 }}>Finish a project first. A portfolio is built from your renders.</Text> : projects.map((p) => {
          const on = d.projectIds.includes(p.id);
          return (
            <Pressable key={p.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => set("projectIds", on ? d.projectIds.filter((x) => x !== p.id) : [...d.projectIds, p.id])} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 16, borderWidth: 1, borderColor: t.line2, borderRadius: 16, backgroundColor: t.input }}>
              <View style={{ width: 18, height: 18, borderRadius: 4, borderWidth: 1.5, borderColor: on ? t.accent : t.line2, backgroundColor: on ? t.accent : "transparent", alignItems: "center", justifyContent: "center" }}>{on ? <Check size={13} color={t.onAccent} /> : null}</View>
              <Text style={{ color: t.fg, fontSize: 15, flexShrink: 1 }}>{p.name}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={card}>
        <Text style={{ color: t.fg, fontSize: 18, fontWeight: "600" }}>Your story</Text>
        <Text style={{ color: t.muted, fontSize: 14, lineHeight: 21 }}>Who you are and how to reach you.</Text>
        {field("Role", d.role, "role", "AI creative director")}
        {field("Location", d.location, "location", "City · Worldwide")}
        {field("Statement", d.statement, "statement", "I turn ideas into images people remember")}
        {field("About you", d.about, "about", "A couple of paragraphs. A blank line starts a new one.", 5)}
        <View style={{ gap: 10 }}>
          <Text style={label}>PHOTOS: PICK A SLOT, THEN A PICTURE</Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {SLOTS.map((s) => (
              <Pressable key={s} onPress={() => setSlot(s)} accessibilityRole="button" accessibilityState={{ selected: slot === s }} style={{ flex: 1, gap: 8, padding: 8, paddingBottom: 10, borderWidth: 1, borderColor: slot === s ? t.accent : t.line2, borderRadius: 18, backgroundColor: slot === s ? t.active : "transparent" }}>
                <View style={{ aspectRatio: 1, borderRadius: 12, backgroundColor: t.active, overflow: "hidden" }}>{d.photos[s] ? <Image source={{ uri: d.photos[s] }} style={{ width: "100%", height: "100%" }} /> : null}</View>
                <Text style={{ color: t.fg, fontSize: 14, textAlign: "center" }}>{s}</Text>
              </Pressable>
            ))}
          </View>
          <PlusMenu onSelect={(src) => void pick(src)}><Pressable accessibilityLabel={`Upload a photo for ${slot}`} style={{ alignSelf: "flex-start", width: 52, height: 48, borderRadius: 14, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><Plus size={17} color={t.fg} /></Pressable></PlusMenu>
        </View>
        {field("E-mail", d.email, "email", "you@studio.com")}
        {field("Phone", d.phone, "phone", "+1 212 555 0150")}
        {field("Website", d.website, "website", "studio.com")}
        {field("Socials, one per line: Name | link", d.socials, "socials", "Instagram | instagram.com/you\nLinkedIn | linkedin.com/in/you", 3)}
        {field("Services, one per line: Title - what it is", d.services, "services", "Product shots - clean stills for stores and ads", 3)}
        {field("Clients, one per line", d.clients, "clients", "Brand one\nBrand two", 3)}
      </View>

      <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 30, overflow: "hidden", backgroundColor: t.card }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 14, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: t.line }}>
          {["#ef7b72", "#f0c24b", "#5bc65f"].map((c) => <View key={c} style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: c }} />)}
          <Text numberOfLines={1} style={{ flex: 1, marginHorizontal: 6, paddingVertical: 8, paddingHorizontal: 14, borderWidth: 1, borderColor: t.line2, borderRadius: 999, backgroundColor: t.input, color: t.muted, fontSize: 13, textAlign: "center", overflow: "hidden" }}>{host}/p/{slug}</Text>
          <View style={{ flexDirection: "row", gap: 2, padding: 4, borderWidth: 1, borderColor: t.line2, borderRadius: 999, backgroundColor: t.input }}>
            {(["desktop", "phone"] as const).map((k) => (
              <Pressable key={k} onPress={() => setDevice(k)} accessibilityLabel={k === "desktop" ? "Desktop preview" : "Phone preview"} accessibilityState={{ selected: device === k }} style={{ width: 34, height: 30, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: device === k ? t.active : "transparent" }}>
                {k === "desktop" ? <Monitor size={15} color={device === k ? t.fg : t.muted} /> : <Smartphone size={15} color={device === k ? t.fg : t.muted} />}
              </Pressable>
            ))}
          </View>
        </View>
        <View style={{ minHeight: 360, padding: 18, backgroundColor: t.input, justifyContent: "center" }}>
          {chosen.length === 0 && !d.headline ? (
            <View style={{ alignItems: "center", gap: 8, paddingHorizontal: 12 }}>
              <Text style={{ color: t.fg, fontSize: 20, fontWeight: "600" }}>Your page appears here</Text>
              <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22, textAlign: "center" }}>Pick a project and fill in your details. The page fills as you go.</Text>
            </View>
          ) : (
            <View style={siteBox}>
              {d.photos.Cover ? <View style={{ aspectRatio: 16 / 9, borderRadius: 12, marginBottom: 18, overflow: "hidden", backgroundColor: "#888" }}><Image source={{ uri: d.photos.Cover }} style={{ width: "100%", height: "100%" }} /></View> : null}
              <Text style={{ color: site.fg, fontSize: 26, fontWeight: "700", letterSpacing: -0.5 }}>{d.headline || "Your name"}</Text>
              {d.tagline ? <Text style={{ color: site.fg, opacity: 0.8, fontSize: 14, lineHeight: 22, marginTop: 4 }}>{d.tagline}</Text> : null}
              {(d.role || d.location) ? <Text style={{ color: site.fg, opacity: 0.6, fontSize: 13, marginTop: 2 }}>{[d.role, d.location].filter(Boolean).join(" · ")}</Text> : null}
              {d.statement ? <View style={{ marginTop: 14, paddingLeft: 14, borderLeftWidth: 2, borderLeftColor: t.accent }}><Text style={{ color: site.fg, fontSize: 16, fontWeight: "500", lineHeight: 23 }}>{d.statement}</Text></View> : null}
              {media.length > 0 ? (
                <>
                  <Text style={h4}>WORK</Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
                    {work.map((w) => <WorkTile key={w.id} item={w} width="32.6%" />)}
                  </View>
                </>
              ) : chosen.length > 0 ? <><Text style={h4}>PROJECTS</Text>{chosen.map((p) => <Text key={p.id} style={body}>{p.name}</Text>)}</> : null}
              {d.about ? <><Text style={h4}>ABOUT</Text>{d.about.split(/\n\s*\n/).map((x, i) => <Text key={i} style={{ ...body, marginBottom: 8 }}>{x}</Text>)}</> : null}
              {lines(d.services).length ? <><Text style={h4}>SERVICES</Text>{lines(d.services).map((x) => <Text key={x} style={body}>• {x}</Text>)}</> : null}
              {lines(d.clients).length ? <><Text style={h4}>CLIENTS</Text><Text style={body}>{lines(d.clients).join(" · ")}</Text></> : null}
              {(d.email || d.phone || d.website) ? <><Text style={h4}>CONTACT</Text><Text style={body}>{[d.email, d.phone, d.website].filter(Boolean).join(" · ")}</Text></> : null}
            </View>
          )}
        </View>
      </View>
    </Page>
  );
}

// One finished picture or video of the page: a square, cropped to fill, like the website's work grid.
function WorkTile({ item, width }: { item: Work; width: `${number}%` }) {
  const player = useVideoPlayer(item.kind === "video" ? item.url : null, (p) => { p.loop = true; p.muted = true; p.play(); });
  return (
    <View style={{ width, aspectRatio: 1, borderRadius: 4, overflow: "hidden", backgroundColor: "#222" }}>
      {item.kind === "video"
        ? <VideoView player={player} style={{ width: "100%", height: "100%" }} contentFit="cover" nativeControls={false} />
        : <Image source={{ uri: item.url }} style={{ width: "100%", height: "100%" }} />}
    </View>
  );
}
