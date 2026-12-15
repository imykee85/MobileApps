import * as Clipboard from "expo-clipboard";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import * as Linking from "expo-linking";
import { Check, Copy, ExternalLink, Link2, Moon, Plus, Radio, Sun } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { Image, Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { Page } from "@/components/Shell";
import { errText, useApi } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { useSession } from "@/lib/session";
import { useTheme } from "@/theme";

// Copied from the web's PortfolioView: the draft saves to the account as you type; Publish puts it live at /p/<address>.
const SLOTS = ["Cover", "About", "Contact"] as const;
type Draft = { headline: string; tagline: string; theme: "dark" | "light"; slug: string; projectIds: string[]; role: string; location: string; statement: string; about: string; email: string; phone: string; website: string; socials: string; services: string; clients: string; photos: Record<string, string> };
const EMPTY: Draft = { headline: "", tagline: "", theme: "dark", slug: "", projectIds: [], role: "", location: "", statement: "", about: "", email: "", phone: "", website: "", socials: "", services: "", clients: "", photos: {} };
type Media = { id: string; kind: "image" | "video" };
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

export default function Portfolio() {
  const t = useTheme();
  const api = useApi();
  const { projects } = useSession();
  const apiRef = useRef(api); apiRef.current = api;
  const [d, setD] = useState<Draft>(EMPTY);
  const [slot, setSlot] = useState<(typeof SLOTS)[number]>("Cover");
  const [note, setNote] = useState(""), [error, setError] = useState("");
  const [media, setMedia] = useState<Media[]>([]);
  const [published, setPublished] = useState(false);
  const [online, setOnline] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false), [copied, setCopied] = useState(false);
  const dirty = useRef(false);
  const dRef = useRef(d); dRef.current = d;
  const host = API_URL.replace(/^https?:\/\//, "");

  useEffect(() => {
    apiRef.current.get<{ portfolio: (Draft & { published: boolean }) | null; media: Media[] }>("/api/portfolio").then((r) => {
      setOnline(true); setMedia(r.media ?? []);
      if (r.portfolio) { const { published: pub, ...rest } = r.portfolio; setD({ ...EMPTY, ...rest }); setPublished(pub); }
    }).catch(() => setOnline(false));
  }, []);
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
  async function pick() {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) { setError("Allow photo access in Settings to add a photo."); return; }
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1 });
      if (r.canceled || !r.assets[0]) return;
      const a = r.assets[0];
      const out = await ImageManipulator.manipulateAsync(a.uri, [{ resize: a.width >= a.height ? { width: 640 } : { height: 640 } }], { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true });
      set("photos", { ...d.photos, [slot]: `data:image/jpeg;base64,${out.base64}` });
    } catch { setError("That image could not be read."); }
  }
  const copyLink = async () => { await Clipboard.setStringAsync(`${API_URL}/p/${slug}`); setCopied(true); setTimeout(() => setCopied(false), 1800); };
  const chosen = projects.filter((p) => d.projectIds.includes(p.id));

  const card = { gap: 12, padding: 16, borderWidth: 1, borderColor: t.line2, borderRadius: 22, backgroundColor: t.card };
  const input = { color: t.fg, fontSize: 15, paddingVertical: 11, paddingHorizontal: 14, borderWidth: 1, borderColor: t.line2, borderRadius: 14, backgroundColor: t.input };
  const field = (label: string, v: string, k: keyof Draft, ph: string, multi = false, caps = true) => (
    <View style={{ gap: 6 }}>{caps ? <Text style={{ color: t.muted2, fontSize: 12, letterSpacing: 1.2, fontWeight: "500" }}>{label.toUpperCase()}</Text> : <Text style={{ color: t.muted, fontSize: 13 }}>{label}</Text>}
      <TextInput value={v} onChangeText={(x) => set(k, x as never)} placeholder={ph} placeholderTextColor={t.placeholder} multiline={multi} autoCapitalize="none" style={[input, multi && { minHeight: 90, textAlignVertical: "top" }]} /></View>
  );
  const pillBtn = (label: string, on: () => void, o: { primary?: boolean; icon?: React.ReactNode; off?: boolean } = {}) => (
    <Pressable key={label} onPress={on} disabled={o.off} style={{ height: 42, borderRadius: 999, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: o.primary ? t.accent : "transparent", borderWidth: o.primary ? 0 : 1, borderColor: t.line2, opacity: o.off ? 0.45 : 1 }}>
      {o.icon}<Text style={{ color: o.primary ? t.onAccent : t.fg, fontSize: 14, fontWeight: "500" }}>{label}</Text>
    </Pressable>
  );
  const site = d.theme === "dark" ? { bg: "#0b0b0b", fg: "#f2f2f2", mute: "#a0a0a0" } : { bg: "#faf8f5", fg: "#141414", mute: "#6b665f" };
  return (
    <Page title="Portfolio" account>
      <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24, marginTop: -4 }}>Pick your projects. The page builds itself from your finished media and lives at a link you can send anyone.</Text>
      <View style={card}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, backgroundColor: t.input, alignSelf: "stretch" }}><Radio size={14} color={t.muted} /><Text style={{ color: t.muted, fontSize: 13 }}>{published ? "Live" : "Draft · not published"}</Text></View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, borderWidth: 1, borderColor: t.line2, borderRadius: 14, backgroundColor: t.input }}>
          <Link2 size={15} color={t.muted} /><Text style={{ color: t.muted, fontSize: 14 }}>{host}/p/</Text>
          <TextInput value={d.slug} onChangeText={(x) => set("slug", slugify(x))} placeholder={slug} placeholderTextColor={t.placeholder} autoCapitalize="none" style={{ flex: 1, color: t.fg, fontSize: 14, height: 44 }} />
          {d.slug.length > 2 ? <Check size={16} color={t.accent} /> : null}
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {pillBtn(copied ? "Copied" : "Copy link", copyLink, { off: !published, icon: copied ? <Check size={15} color={t.fg} /> : <Copy size={15} color={t.fg} /> })}
          {published ? pillBtn("View", () => Linking.openURL(`${API_URL}/p/${slug}`), { icon: <ExternalLink size={15} color={t.fg} /> }) : null}
          {pillBtn("Save draft", async () => { setError(""); const ok = await save(); setNote(ok ? "Saved." : online ? "" : "Sign in to save your draft."); })}
          {published ? pillBtn("Unpublish", unpublish, { off: busy }) : null}
          {pillBtn(published ? "Update page" : "Publish", publish, { primary: true, off: busy })}
        </View>
        {error ? <Text style={{ color: "#c00707", fontSize: 12.5 }}>{error}</Text> : <Text style={{ color: t.muted, fontSize: 12.5 }}>{note || (online === false ? "Sign in to save and publish your portfolio." : "Your draft saves as you type.")}</Text>}
      </View>

      <View style={card}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.onAccent, fontSize: 13, fontWeight: "700" }}>1</Text></View><Text style={{ color: t.fg, fontSize: 17, fontWeight: "700" }}>About you</Text></View>
        {field("Headline", d.headline, "headline", "Your name or studio")}
        {field("One line about you", d.tagline, "tagline", "Product visuals and short ads for modern brands")}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Text style={{ color: t.muted2, fontSize: 12, letterSpacing: 1.2, fontWeight: "500" }}>PAGE THEME</Text>
          <View style={{ flexDirection: "row", gap: 4, padding: 4, borderWidth: 1, borderColor: t.line2, borderRadius: 999 }}>
            {(["dark", "light"] as const).map((m) => <Pressable key={m} onPress={() => set("theme", m)} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 999, backgroundColor: d.theme === m ? t.active : "transparent" }}>{m === "dark" ? <Moon size={14} color={t.fg} /> : <Sun size={14} color={t.fg} />}<Text style={{ color: t.fg, fontSize: 13, fontWeight: "500" }}>{m === "dark" ? "Dark" : "Light"}</Text></Pressable>)}
          </View>
        </View>
      </View>

      <View style={card}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.onAccent, fontSize: 13, fontWeight: "700" }}>2</Text></View><Text style={{ color: t.fg, fontSize: 17, fontWeight: "700" }}>Projects on the page</Text></View>
        {projects.length === 0 ? <Text style={{ color: t.muted, fontSize: 14 }}>Finish a project first. A portfolio is built from your renders.</Text> : projects.map((p) => {
          const on = d.projectIds.includes(p.id);
          return <Pressable key={p.id} onPress={() => set("projectIds", on ? d.projectIds.filter((x) => x !== p.id) : [...d.projectIds, p.id])} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: t.line2, borderRadius: 14, backgroundColor: t.input }}>
            <View style={{ width: 18, height: 18, borderRadius: 4, borderWidth: 1, borderColor: on ? t.accent : t.line2, backgroundColor: on ? t.accent : "transparent", alignItems: "center", justifyContent: "center" }}>{on ? <Check size={13} color={t.onAccent} /> : null}</View>
            <Text style={{ color: t.fg, fontSize: 15 }}>{p.name}</Text>
          </Pressable>;
        })}
      </View>

      <View style={card}>
        <Text style={{ color: t.fg, fontSize: 17, fontWeight: "700" }}>Your story</Text>
        <Text style={{ color: t.muted, fontSize: 14 }}>Who you are and how to reach you.</Text>
        {field("Role", d.role, "role", "AI creative director", false, false)}
        {field("Location", d.location, "location", "City · Worldwide", false, false)}
        {field("Statement", d.statement, "statement", "I turn ideas into images people remember", false, false)}
        {field("About you", d.about, "about", "A couple of paragraphs. A blank line starts a new one.", true, false)}
        <View style={{ gap: 8 }}>
          <Text style={{ color: t.muted2, fontSize: 12, letterSpacing: 1.2, fontWeight: "500" }}>PHOTOS: PICK A SLOT, THEN A PICTURE</Text>
          <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
            {SLOTS.map((s) => (
              <Pressable key={s} onPress={() => setSlot(s)} style={{ alignItems: "center", gap: 6 }}>
                <View style={{ width: 64, height: 64, borderRadius: 14, borderWidth: 2, borderColor: slot === s ? t.accent : t.line2, backgroundColor: t.input, overflow: "hidden" }}>{d.photos[s] ? <Image source={{ uri: d.photos[s] }} style={{ width: "100%", height: "100%" }} /> : null}</View>
                <Text style={{ color: t.fg2, fontSize: 12 }}>{s}</Text>
              </Pressable>
            ))}
            <Pressable accessibilityLabel={`Upload a photo for ${slot}`} onPress={pick} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><Plus size={17} color={t.fg} /></Pressable>
          </View>
        </View>
        {field("E-mail", d.email, "email", "you@studio.com", false, false)}
        {field("Phone", d.phone, "phone", "+1 212 555 0150", false, false)}
        {field("Website", d.website, "website", "studio.com", false, false)}
        {field("Socials, one per line: Name | link", d.socials, "socials", "Instagram | instagram.com/you", true, false)}
        {field("Services, one per line: Title - what it is", d.services, "services", "Product shots - clean stills for stores and ads", true, false)}
        {field("Clients, one per line", d.clients, "clients", "Brand one", true, false)}
      </View>

      <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 22, overflow: "hidden", backgroundColor: t.card }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, padding: 10, borderBottomWidth: 1, borderBottomColor: t.line }}>
          {["#ef7b72", "#f0c24b", "#5bc65f"].map((c) => <View key={c} style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: c }} />)}
          <Text numberOfLines={1} style={{ color: t.muted, fontSize: 12, marginLeft: 6, flex: 1 }}>{host}/p/{slug}</Text>
        </View>
        {chosen.length === 0 && !d.headline ? (
          <View style={{ padding: 28, alignItems: "center", gap: 6 }}><Text style={{ color: t.fg, fontSize: 17, fontWeight: "600" }}>Your page appears here</Text><Text style={{ color: t.muted, fontSize: 14, textAlign: "center" }}>Pick a project and fill in your details. The page fills as you go.</Text></View>
        ) : (
          <View style={{ padding: 18, gap: 8, backgroundColor: site.bg }}>
            {d.photos.Cover ? <Image source={{ uri: d.photos.Cover }} style={{ width: "100%", height: 120, borderRadius: 12 }} /> : null}
            <Text style={{ color: site.fg, fontSize: 24, fontWeight: "700" }}>{d.headline || "Your name"}</Text>
            {d.tagline ? <Text style={{ color: site.mute, fontSize: 14 }}>{d.tagline}</Text> : null}
            {d.role || d.location ? <Text style={{ color: site.mute, fontSize: 13 }}>{[d.role, d.location].filter(Boolean).join(" · ")}</Text> : null}
            {d.statement ? <Text style={{ color: site.fg, fontSize: 15, fontStyle: "italic" }}>{d.statement}</Text> : null}
            {media.length ? <><Text style={{ color: site.fg, fontSize: 15, fontWeight: "600", marginTop: 6 }}>Work</Text><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>{media.slice(0, 12).map((m) => m.kind === "image" ? <Image key={m.id} source={{ uri: `${API_URL}/api/generations/${m.id}/thumb` }} style={{ width: "32%", aspectRatio: 1, borderRadius: 6 }} /> : <View key={m.id} style={{ width: "32%", aspectRatio: 1, borderRadius: 6, backgroundColor: "#222" }} />)}</View></> : chosen.length ? <><Text style={{ color: site.fg, fontSize: 15, fontWeight: "600", marginTop: 6 }}>Projects</Text>{chosen.map((p) => <Text key={p.id} style={{ color: site.mute, fontSize: 14 }}>{p.name}</Text>)}</> : null}
            {d.about ? <><Text style={{ color: site.fg, fontSize: 15, fontWeight: "600", marginTop: 6 }}>About</Text>{d.about.split(/\n\s*\n/).map((x, i) => <Text key={i} style={{ color: site.mute, fontSize: 14 }}>{x}</Text>)}</> : null}
            {lines(d.services).length ? <><Text style={{ color: site.fg, fontSize: 15, fontWeight: "600", marginTop: 6 }}>Services</Text>{lines(d.services).map((x) => <Text key={x} style={{ color: site.mute, fontSize: 14 }}>{x}</Text>)}</> : null}
            {lines(d.clients).length ? <><Text style={{ color: site.fg, fontSize: 15, fontWeight: "600", marginTop: 6 }}>Clients</Text><Text style={{ color: site.mute, fontSize: 14 }}>{lines(d.clients).join(" · ")}</Text></> : null}
            {d.email || d.phone || d.website ? <><Text style={{ color: site.fg, fontSize: 15, fontWeight: "600", marginTop: 6 }}>Contact</Text><Text style={{ color: site.mute, fontSize: 14 }}>{[d.email, d.phone, d.website].filter(Boolean).join(" · ")}</Text></> : null}
          </View>
        )}
      </View>
    </Page>
  );
}
