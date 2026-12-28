import { folderArt } from "@/lib/folder-art";
import { Alert } from "@/components/AppAlert";
import Svg, { Polygon } from "react-native-svg";
import { GlassTabs } from "@/components/GlassTabs";
import { iap } from "@/lib/purchases";
import { useOrganization, useOrganizationList, useUser } from "@clerk/expo";
import * as Clipboard from "expo-clipboard";
import * as ImageManipulator from "expo-image-manipulator";
import { pickFromDevice } from "@/lib/device-pick";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Check, ChevronDown, Copy, CreditCard, Inbox, KeyRound, Lock, Plus, Trash2, TriangleAlert, Users, Zap } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Image as RNImage, Pressable, Switch, View } from "react-native";
import * as SecureStore from "expo-secure-store";
import { ListRow, Sheet } from "@/components/kit";
import { MenuPick } from "@/components/MenuPick";
import { LANGS } from "@/lib/languages";
import { Text, TextInput } from "@/components/AppText";
import { PaymentMethods, UpgradePlans } from "@/components/BillingSections";
import { vw } from "@/lib/scale";
import { Page } from "@/components/Shell";
import { useSignOut } from "@/lib/account";
import { errText, useApi } from "@/lib/api";
import { ACCENTS, FOLDER_STYLES, setAccent, setFolderStyle, useAppearance } from "@/lib/appearance";
import { API_URL } from "@/lib/config";
import { credits as toCredits } from "@/lib/hooks";
import { PLAN_NAME, useAccess } from "@/lib/use-access";
import { useTheme, useThemePref } from "@/theme";
import { PlusMenu } from "@/components/PlusMenu";
import type { Source } from "@/lib/device-pick";

const TABS = ["Profile", "Appearance", "Billing", "Team", "API/MCP"] as const;
type Tab = (typeof TABS)[number];
const fromParam = (v?: string): Tab => ({ appearance: "Appearance", billing: "Billing", team: "Team", api: "API/MCP" } as Record<string, Tab>)[(v ?? "").toLowerCase()] ?? "Profile";

// Settings, copied from the web: Profile, Appearance, Billing, Team, Security and API/MCP. Payments on iPhone go through Apple.
export default function Settings() {
  const t = useTheme();
  const { tab: p } = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(fromParam(p));
  useEffect(() => { if (p) setTab(fromParam(p)); }, [p]);
  const [round, setRound] = useState(0); // goes up when the screen is pulled down, so the lists inside are read again
  return (
    <Page onRefresh={() => setRound((n) => n + 1)} title="Settings" account>
      <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24, marginTop: 0 }}>Manage your profile, billing and team.</Text>
      <GlassTabs grow padX={12} height={40} size={15} value={tab} onChange={setTab} items={TABS.map((x) => ({ id: x, label: x }))} style={{ marginTop: 11 }} />
      <View style={{ gap: 44, marginTop: 12, paddingVertical: 24, paddingHorizontal: 20, borderWidth: 1, borderColor: t.line, borderRadius: 24, backgroundColor: t.card }}>
        {tab === "Profile" ? <Profile /> : tab === "Appearance" ? <Appearance /> : tab === "Billing" ? <Billing key={round} /> : tab === "Team" ? <Team key={round} /> : <ApiKeys />}
      </View>
    </Page>
  );
}

function useStyles() {
  const t = useTheme();
  return {
    t,
    h2: { color: t.fg, fontSize: 20, fontWeight: "600" as const, letterSpacing: -0.2 },
    h3: { color: t.fg, fontSize: 17, fontWeight: "700" as const },
    sub: { color: t.muted, fontSize: 15, lineHeight: 22.5, marginTop: -6, marginBottom: 10 },
    meta: { color: t.muted, fontSize: 14, lineHeight: 20 },
    label: { color: t.muted2, fontSize: 11, fontWeight: "500" as const, letterSpacing: 2.6, marginBottom: -6 },
    input: { color: t.fg, fontSize: 16, height: 50, paddingHorizontal: 16, borderWidth: 1, borderColor: t.line2, borderRadius: 14, backgroundColor: t.input },
    ghost: { flexDirection: "row" as const, alignItems: "center" as const, gap: 6, alignSelf: "flex-start" as const, paddingVertical: 10, paddingHorizontal: 18, borderRadius: 999, borderWidth: 1, borderColor: t.line2 },
    save: (off: boolean) => ({ alignSelf: "flex-start" as const, height: 46, justifyContent: "center" as const, paddingHorizontal: 26, borderRadius: 999, backgroundColor: off ? t.disabled : t.accent }),
  };
}

function Profile() {
  const { t, h2, h3, sub, label, input, ghost, save } = useStyles();
  const api = useApi();
  const { user } = useUser();
  const signOut = useSignOut();
  const name = user?.fullName ?? "";
  const [value, setValue] = useState(name);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [typed, setTyped] = useState(""), [delBusy, setDelBusy] = useState(false), [delErr, setDelErr] = useState("");
  const [notes, setNotes] = useState<string[] | null>(null);
  const [lang, setLang] = useState("en"), [langOpen, setLangOpen] = useState(false);
  useEffect(() => { SecureStore.getItemAsync("eclipse-lang").then((v) => { if (v) setLang(v); }).catch(() => {}); }, []);
  useEffect(() => setValue(name), [name]);
  const initials = (value || name || "E").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  async function saveName() {
    const clean = value.trim();
    if (!clean || clean === name || !user) return;
    setBusy(true); setNote(null);
    try { await api.post("/api/safety/check", { text: clean }); const [first, ...rest] = clean.split(/\s+/); await user.update({ firstName: first, lastName: rest.join(" ") }); setNote({ ok: true, text: "Saved." }); } catch (e) { setNote({ ok: false, text: errText(e) }); } finally { setBusy(false); }
  }
  async function avatar(src?: Source) {
    if (!user) return;
    setNote(null);
    try {
      // The same iPhone menu as the website's avatar upload.
      const a = await pickFromDevice(src);
      if (!a) return;
      if (a.kind !== "picture") { setNote({ ok: false, text: "Add a picture for your avatar." }); return; }
      setBusy(true);
      const out = await ImageManipulator.manipulateAsync(a.uri, [{ resize: { width: 512 } }], { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG, base64: true });
      await api.post("/api/safety/check", { picture: `data:image/jpeg;base64,${out.base64}` });
      await user.setProfileImage({ file: `data:image/jpeg;base64,${out.base64}` });
      setNote({ ok: true, text: "Avatar updated." });
    } catch (e) { setNote({ ok: false, text: errText(e) }); } finally { setBusy(false); }
  }
  async function del() {
    setDelBusy(true); setDelErr("");
    try { const r = await api.post<{ notes?: string[] }>("/api/account/delete", { confirm: "DELETE" }); if (r.notes?.length) setNotes(r.notes); else await signOut(); } catch (e) { setDelErr(errText(e)); } finally { setDelBusy(false); }
  }
  if (notes) return <View style={{ gap: 12 }}><Text style={h2}>Your account is deleted</Text>{notes.map((n) => <Text key={n} style={sub}>{`• ${n}`}</Text>)}<Pressable onPress={() => void signOut()} style={save(false)}><Text style={{ color: t.onAccent, fontWeight: "500", fontSize: 15 }}>Continue</Text></Pressable></View>;
  return (
    <>
      <View style={{ gap: 14 }}>
        <Text style={h2}>Profile details</Text>
        <Text style={sub}>Your name and avatar are shown on your account and in shared links.</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 20, marginBottom: 14 }}>
          <View style={{ width: 88, height: 88, borderRadius: 44, borderWidth: 1, borderColor: t.line2, backgroundColor: t.input, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
            {user?.hasImage && user.imageUrl ? <RNImage source={{ uri: user.imageUrl }} style={{ width: "100%", height: "100%" }} /> : <Text style={{ color: t.fg, fontSize: 28, fontWeight: "500" }}>{initials}</Text>}
          </View>
          <View style={{ gap: 8 }}>
            <PlusMenu onSelect={(src) => void avatar(src)}><Pressable disabled={busy} style={ghost}><Plus size={15} color={t.fg} /><Text style={{ color: t.fg, fontSize: 15, fontWeight: "500" }}>Change avatar</Text></Pressable></PlusMenu>
            <Text style={{ color: t.muted2, fontSize: 13 }}>PNG, JPEG or WebP · max 15 MB</Text>
          </View>
        </View>
        <Text style={label}>FULL NAME</Text>
        <TextInput value={value} onChangeText={(v) => { setValue(v); setNote(null); }} maxLength={80} style={input} />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Pressable onPress={saveName} disabled={busy || !value.trim() || value.trim() === name} style={save(busy || !value.trim() || value.trim() === name)}><Text style={{ color: busy || !value.trim() || value.trim() === name ? t.muted2 : t.onAccent, fontWeight: "500", fontSize: 15 }}>{busy ? "Saving…" : "Save changes"}</Text></Pressable>
          {note ? <Text style={{ color: note.ok ? t.fg2 : t.danger, fontSize: 14, flex: 1 }}>{note.text}</Text> : null}
        </View>
      </View>
      <View style={{ gap: 14 }}>
        <Text style={h2}>Preferences</Text>
        <Text style={sub}>Choose the language for AI suggestions and the interface.</Text>
        <Text style={label}>LANGUAGE</Text>
        <Pressable onPress={() => setLangOpen(true)} style={[input, { borderRadius: 999, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }]}><Text style={{ color: t.fg, fontSize: 16 }}>{LANGS.find((l) => l.code === lang)?.native ?? "English"}</Text><ChevronDown size={18} color={t.muted} /></Pressable>
        <Sheet open={langOpen} onClose={() => setLangOpen(false)} title="Language">
          <View>
            {LANGS.map((l, i) => <ListRow key={l.code} label={l.native} selected={lang === l.code} last={i === LANGS.length - 1} onPress={() => { setLang(l.code); SecureStore.setItemAsync("eclipse-lang", l.code).catch(() => {}); setLangOpen(false); }} />)}
          </View>
        </Sheet>
      </View>
      <Security />
      <View style={{ gap: 14 }}>
        <Text style={h2}>Delete account</Text>
        <Text style={sub}>Permanently remove your account and everything in it.</Text>
        <View style={{ flexDirection: "row", gap: 12, padding: 14, borderWidth: 1, borderColor: "#7a1f1f", borderRadius: 14, backgroundColor: "rgba(192,7,7,0.08)" }}>
          <TriangleAlert size={20} color="#ff6b6b" />
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={{ color: "#ff6b6b", fontWeight: "700", fontSize: 13, letterSpacing: 0.6 }}>WARNING: THIS CANNOT BE UNDONE</Text>
            <Text style={{ color: t.fg2, fontSize: 15, lineHeight: 21 }}>Deleting your account removes, for good:</Text>
            {["all your projects, images, videos, voice takes, canvases, uploads and memory", "your credits, balance and history. Any credits you have left are lost", "your portfolio and certificates. Their public links stop working", "your connected apps, API keys and saved agents, skills and tools"].map((x) => <Text key={x} style={{ color: t.fg2, fontSize: 15, lineHeight: 21 }}>{`• ${x}`}</Text>)}
            <Text style={{ color: t.fg2, fontSize: 15, lineHeight: 21 }}>If you have a subscription we try to end it for you; check your payment account afterwards. Download anything you want to keep first.</Text>
          </View>
        </View>
        <Text style={label}>TYPE DELETE TO CONFIRM</Text>
        <TextInput value={typed} onChangeText={(v) => { setTyped(v); setDelErr(""); }} autoCapitalize="characters" autoCorrect={false} placeholder="DELETE" placeholderTextColor={t.placeholder} style={input} />
        <Pressable onPress={del} disabled={delBusy || typed !== "DELETE"} style={{ alignSelf: "flex-start", paddingVertical: 12, paddingHorizontal: 22, borderRadius: 999, backgroundColor: delBusy || typed !== "DELETE" ? t.disabled : "#c62828" }}><Text style={{ color: delBusy || typed !== "DELETE" ? t.muted2 : "#fff", fontWeight: "500", fontSize: 15 }}>{delBusy ? "Deleting…" : "Delete my account permanently"}</Text></Pressable>
        {delErr ? <Text style={{ color: t.danger, fontSize: 14 }}>{delErr}</Text> : null}
        <Text style={h3}> </Text>
      </View>
    </>
  );
}

function Appearance() {
  const { t, h2, sub } = useStyles();
  const { pref, setPref } = useThemePref();
  const { folder, accent } = useAppearance();
  const site = (p: string) => `${API_URL}${p}`;
  return (
    <>
      <View style={{ gap: 12 }}>
        <Text style={h2}>Mode</Text>
        <Text style={sub}>System follows your device.</Text>
        <GlassTabs equal height={40} size={15} value={pref} onChange={setPref} items={[{ id: "dark", label: "Dark" }, { id: "light", label: "Light" }, { id: "system", label: "System" }]} />
      </View>
      <View style={{ gap: 12 }}>
        <Text style={h2}>Project folders</Text>
        <Text style={sub}>Choose how your projects look on the dashboard.</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {FOLDER_STYLES.map((f) => (
            <Pressable key={f.id} onPress={() => setFolderStyle(f.id)} style={{ width: "30.5%", gap: 6, padding: 8, borderWidth: 1, borderColor: folder === f.id ? t.accent : t.line2, borderRadius: 16 }}>
              <RNImage source={folderArt(f.id)} style={{ width: "100%", aspectRatio: 1.155 }} resizeMode="contain" />
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>{f.name}</Text>{folder === f.id ? <Check size={14} color={t.fg} /> : null}</View>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={{ gap: 12 }}>
        <Text style={h2}>Accent colour</Text>
        <Text style={sub}>Each pick is two colours: the top-left colour is used in light mode, the bottom-right colour in dark mode.</Text>
        {/* The website's pill of swatches: each is a round colour split on the diagonal (light colour top-left, dark colour bottom-right), with a ring on the chosen one. */}
        <View accessibilityRole="radiogroup" accessibilityLabel="Accent colour" style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignSelf: "center", maxWidth: "100%", gap: 10, paddingVertical: 8, paddingHorizontal: 10, marginTop: 12, borderWidth: 1, borderColor: t.line2, borderRadius: 999, backgroundColor: t.input }}>
          {ACCENTS.map((a) => {
            const on = accent === a.id;
            return (
              <Pressable key={a.id} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={a.name} onPress={() => setAccent(a.id)} hitSlop={4} style={{ width: 38, height: 38 }}>
                <View style={{ width: 38, height: 38, borderRadius: 19, overflow: "hidden", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(128,128,128,.35)" }}>
                  <Svg width={38} height={38} viewBox="0 0 38 38" style={{ position: "absolute" }}>
                    <Polygon points="0,0 38,0 0,38" fill={a.light} />
                    <Polygon points="38,0 38,38 0,38" fill={a.dark} />
                  </Svg>
                  {on ? <Check size={16} color="#fff" /> : null}
                </View>
                {on ? <View pointerEvents="none" style={{ position: "absolute", left: -5, top: -5, width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: t.fg }} /> : null}
              </Pressable>
            );
          })}
        </View>
      </View>
    </>
  );
}

type Grant = { source: string; remaining: number; grantedAt: string; expiresAt: string | null };
type Cr = { balance: number; lockedTopup?: number; freeImages?: number; expiring?: { amount: number; at: string } | null; grants?: Grant[]; history: { id: string; delta: number; reason: string; note?: string | null; createdAt: string }[] };
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

// iPhone subscriptions are managed through Apple, so the app has no cancel button there.
function CancelPlan() { return iap ? null : <CancelPlanWeb />; }
function CancelPlanWeb() {
  const { t, meta, ghost } = useStyles();
  const api = useApi();
  const [st, setSt] = useState<{ cancellable: boolean; cancelling: boolean } | null>(null);
  const [ask, setAsk] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  useEffect(() => { api.get<{ plan?: { cancellable: boolean; cancelling: boolean } }>("/api/billing").then((d) => d.plan && setSt(d.plan)).catch(() => {}); }, [api]);
  if (!st || (!st.cancellable && !st.cancelling)) return null;
  if (st.cancelling) return <Text style={meta}>Your plan is set to end at the end of the period you have already paid for. You keep it until then.</Text>;
  async function cancel() {
    setBusy(true); setErr("");
    try { await api.post("/api/billing/cancel", {}); setSt({ cancellable: false, cancelling: true }); } catch (e) { setErr(errText(e)); } finally { setBusy(false); setAsk(false); }
  }
  return (
    <View style={{ gap: 12 }}>
      {!ask ? <Pressable onPress={() => setAsk(true)} style={ghost}><Text style={{ color: t.fg, fontSize: 15, fontWeight: "500" }}>Cancel plan</Text></Pressable> : (
        <>
          <Text style={meta}>Cancel your plan? You keep it until the end of the period you have already paid for, and no further payment is taken.</Text>
          <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
            <Pressable disabled={busy} onPress={cancel} style={ghost}><Text style={{ color: t.danger, fontSize: 15, fontWeight: "500" }}>{busy ? "Cancelling…" : "Yes, cancel my plan"}</Text></Pressable>
            <Pressable disabled={busy} onPress={() => setAsk(false)} style={ghost}><Text style={{ color: t.fg, fontSize: 15, fontWeight: "500" }}>Keep my plan</Text></Pressable>
          </View>
        </>
      )}
      {err ? <Text style={{ color: t.danger, fontSize: 14 }}>{err}</Text> : null}
    </View>
  );
}

function Billing() {
  const { t, h2, h3, sub, meta } = useStyles();
  const api = useApi();
  const { plan } = useAccess();
  const [c, setC] = useState<Cr | null>(null);
  useEffect(() => { api.get<Cr>("/api/credits").then(setC).catch(() => {}); }, [api]);
  const fmt = (n: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(toCredits(n));
  const describe = (e: Cr["history"][number]) => e.note ? e.note : e.reason === "EXPIRE" ? "Credits expired" : e.reason === "CHARGE" ? "Image" : e.reason === "PURCHASE" ? "Plan purchase" : e.reason === "REFUND" ? "Refund" : "Credits added";
  return (
    <>
      <View style={{ gap: 14 }}>
        <Text style={h2}>Billing & credits</Text>
        <Text style={sub}>Manage your subscription and view credit history.</Text>
        <View style={{ gap: 24, padding: 24, borderWidth: 1, borderColor: t.line2, borderRadius: 24, backgroundColor: t.input }}>
          <View style={{ gap: 6 }}><View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><CreditCard size={14} color={t.muted2} /><Text style={{ color: t.muted2, fontSize: 12, fontWeight: "500", letterSpacing: 1.7 }}>CURRENT PLAN</Text></View><Text style={{ color: t.fg, fontSize: 26, fontWeight: "600", letterSpacing: -0.5 }}>{plan ? PLAN_NAME[plan] : "Free"}</Text></View>
          <View style={{ gap: 6 }}><View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Zap size={14} color={t.muted2} /><Text style={{ color: t.muted2, fontSize: 12, fontWeight: "500", letterSpacing: 1.7 }}>CREDITS</Text></View><Text style={{ color: t.fg, fontSize: 26, fontWeight: "600", letterSpacing: -0.5 }}>{c ? fmt(c.balance) : "0"}</Text></View>
        </View>
        {c?.freeImages ? <Text style={meta}>{c.freeImages} free image generations left</Text> : null}
        {c?.expiring ? <Text style={meta}>{`${fmt(c.expiring.amount)} credits expire on ${day(c.expiring.at)}.`}</Text> : null}
        {(c?.lockedTopup ?? 0) > 0 ? <Text style={meta}>{`${fmt(c!.lockedTopup!)} more top-up credits are saved. They unlock when you subscribe to a plan.`}</Text> : null}
        <Text style={meta}>Plan credits renew monthly and do not roll over. Top-up credits last 90 days and can be used while you are subscribed.</Text>
        {(c?.grants ?? []).filter((g) => g.expiresAt).map((g, i) => (
          <View key={i} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 10, borderTopWidth: 1, borderTopColor: t.line }}><View><Text style={{ color: t.fg, fontSize: 15 }}>{g.source === "plan" ? "Plan credits" : "Top-up credits"}</Text><Text style={{ color: t.muted2, fontSize: 13 }}>{`Added ${day(g.grantedAt)} · expire ${day(g.expiresAt!)}`}</Text></View><Text style={{ color: t.fg, fontWeight: "600" }}>{fmt(g.remaining)}</Text></View>
        ))}
        <CancelPlan />
      </View>
      <PaymentMethods />
      <UpgradePlans cardWidth={Math.round((vw() - 36 - 40) * 0.78)} />
      <View style={{ gap: 10 }}>
        <Text style={h3}>Credit history</Text>
        {c && c.history.length > 0 ? <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 18, overflow: "hidden" }}>{c.history.map((e, i) => (
          <View key={e.id} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderTopColor: t.line }}>
            <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontSize: 15 }}>{describe(e)}</Text><Text style={{ color: t.muted2, fontSize: 13 }}>{new Date(e.createdAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</Text></View>
            <Text style={{ color: e.delta > 0 ? "#3ecf8e" : t.fg2, fontWeight: "600" }}>{e.delta > 0 ? "+" : "-"}{fmt(Math.abs(e.delta))}</Text>
          </View>
        ))}</View> : (
          <View style={{ alignItems: "center", gap: 8, paddingVertical: 28 }}><Inbox size={44} strokeWidth={1.4} color={t.muted2} /><Text style={{ color: t.fg, fontSize: 17, fontWeight: "600" }}>No transactions yet</Text><Text style={meta}>Credit activity will appear here.</Text></View>
        )}
      </View>
    </>
  );
}

function Team() {
  const api = useApi();
  const { t, h2, h3, sub, meta, label, input, ghost, save } = useStyles();
  const { organization, membership, isLoaded } = useOrganization();
  const { userMemberships, setActive, createOrganization } = useOrganizationList({ userMemberships: { infinite: false } });
  const { plan } = useAccess();
  const [name, setName] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const [email, setEmail] = useState(""), [note, setNote] = useState("");
  type Mem = { id: string; name: string; role: string; me: boolean; m: { update: (a: { role: string }) => Promise<unknown>; destroy: () => Promise<unknown> } };
  const [members, setMembers] = useState<Mem[]>([]);
  const [invites, setInvites] = useState<{ id: string; email: string; revoke: () => Promise<unknown> }[]>([]);
  const [sure, setSure] = useState<"" | "leave" | "delete" | string>("");
  const { user } = useUser();
  const router = useRouter();
  const loadMembers = useCallback(() => {
    if (!organization) { setMembers([]); setInvites([]); return; }
    organization.getMemberships().then((r) => setMembers(r.data.map((m) => ({ id: m.id, name: [m.publicUserData?.firstName, m.publicUserData?.lastName].filter(Boolean).join(" ") || m.publicUserData?.identifier || "Member", role: m.role, me: m.publicUserData?.userId === user?.id, m })))).catch(() => {});
    if (membership?.role === "org:admin") organization.getInvitations({ status: ["pending"] }).then((r) => setInvites(r.data.map((i) => ({ id: i.id, email: i.emailAddress, revoke: () => i.revoke() })))).catch(() => {});
    else setInvites([]);
  }, [organization, membership?.role, user?.id]);
  const isAdmin = membership?.role === "org:admin";
  useEffect(() => { loadMembers(); }, [loadMembers]);
  const inATeam = (userMemberships?.count ?? 0) > 0 || !!organization;
  async function create() {
    if (!createOrganization || name.trim().length < 2) return;
    setBusy(true); setErr("");
    try { await api.post("/api/safety/check", { text: name.trim() }); const o = await createOrganization({ name: name.trim() }); await setActive?.({ organization: o.id }); setName(""); } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  }
  async function invite() {
    if (!organization || !email.trim()) return;
    setBusy(true); setErr(""); setNote("");
    try { await organization.inviteMember({ emailAddress: email.trim(), role: "org:member" }); setEmail(""); setNote("Invitation sent."); loadMembers(); } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  }
  async function act(fn: () => Promise<unknown>, done?: () => void) {
    setBusy(true); setErr(""); setNote("");
    try { await fn(); setSure(""); done?.(); loadMembers(); } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  }
  /** Blocking: nothing is shared between you any more (an admin removes them; anyone else leaves the team), and we are told. */
  async function block(m: Mem) {
    void api.post("/api/public/report", { kind: "member", targetId: `${organization?.id}:${m.id}`, reason: "Bullying or harassment", note: `Blocked ${m.name}` }).catch(() => {});
    await act(() => (isAdmin ? m.m.destroy() : membership!.destroy()), () => { if (!isAdmin) void setActive?.({ organization: null }); Alert.alert("Blocked", isAdmin ? `${m.name} was removed and can no longer see anything in this team. We received your report.` : `You left the team, so you and ${m.name} no longer see each other's work. We received your report.`); });
  }
  if (plan === "free" && isLoaded && !inATeam) {
    return (
      <View style={{ gap: 12 }}>
        <Text style={h2}>Team</Text>
        <Text style={sub}>Work together in a shared workspace. Everyone in a team uses the same credits, projects and Library.</Text>
        <View style={{ alignItems: "center", gap: 8, paddingVertical: 28 }}><Users size={46} strokeWidth={1.4} color={t.muted2} /><Text style={{ color: t.fg, fontSize: 17, fontWeight: "600", textAlign: "center" }}>Teams are part of every paid plan</Text><Text style={[meta, { textAlign: "center" }]}>Subscribe to create a team and share credits, projects and the Library.</Text><Pressable onPress={() => router.push("/paywall")} style={save(false)}><Text style={{ color: t.onAccent, fontWeight: "500", fontSize: 15 }}>Create a team</Text></Pressable></View>
      </View>
    );
  }
  return (
    <>
      <View style={{ gap: 12 }}>
        <Text style={h2}>Team</Text>
        <Text style={sub}>Work together in a shared workspace. Everyone in a team uses the same credits, projects and Library.</Text>
        <Text style={label}>WORKSPACE</Text>
        <Pressable onPress={() => setActive?.({ organization: null })} style={[ghost, { alignSelf: "stretch", borderColor: !organization ? t.accent : t.line2 }]}><Text style={{ color: t.fg, fontSize: 15 }}>Personal account</Text></Pressable>
        {(userMemberships?.data ?? []).map((m) => (
          <Pressable key={m.id} onPress={() => setActive?.({ organization: m.organization.id })} style={[ghost, { alignSelf: "stretch", borderColor: organization?.id === m.organization.id ? t.accent : t.line2 }]}><Text style={{ color: t.fg, fontSize: 15 }}>{m.organization.name}</Text></Pressable>
        ))}
        {isLoaded ? <Text style={meta}>{organization ? `You are working in the team "${organization.name}"${isAdmin ? " as an admin" : ""}.` : "You are working in your personal workspace."}</Text> : null}
        <TextInput value={name} onChangeText={setName} maxLength={60} placeholder="Name a new team" placeholderTextColor={t.placeholder} style={input} />
        <Pressable onPress={create} disabled={busy || name.trim().length < 2} style={save(busy || name.trim().length < 2)}><Text style={{ color: busy || name.trim().length < 2 ? t.muted2 : t.onAccent, fontWeight: "500", fontSize: 15 }}>Create team</Text></Pressable>
        {err ? <Text style={{ color: t.danger, fontSize: 14 }}>{err}</Text> : null}
        <View style={{ gap: 6, marginTop: 6 }}>
          <Text style={label}>SHARED IN A TEAM</Text>
          {["Credits: one balance for the whole team", "Projects, Gallery and the Library", "Uploads, voice takes and canvases", "Billing is handled by team admins"].map((x) => <Text key={x} style={meta}>{`• ${x}`}</Text>)}
          <Text style={[label, { marginTop: 8 }]}>STAYS PERSONAL</Text>
          {["Core chats, memory and connected apps", "API keys, portfolio and certificates", "Your profile and account"].map((x) => <Text key={x} style={meta}>{`• ${x}`}</Text>)}
        </View>
      </View>
      {organization ? (
        <View style={{ gap: 10 }}>
          <Text style={h3}>Members</Text>
          {members.map((m) => (
            <View key={m.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, borderTopWidth: 1, borderTopColor: t.line }}>
              <Text numberOfLines={1} style={{ color: t.fg, fontSize: 17, flex: 1 }}>{m.name}{m.me ? " (you)" : ""}</Text>
              {isAdmin && !m.me ? (
                <>
                  <MenuPick options={[{ id: "org:admin", label: "Admin" }, { id: "org:member", label: "Member" }]} value={m.role} onChange={(r) => void act(() => m.m.update({ role: r }))}><Text style={{ color: t.fg2, fontSize: 15, textDecorationLine: "underline" }}>{m.role === "org:admin" ? "Admin" : "Member"}</Text></MenuPick>
                  <Pressable accessibilityLabel={`Remove ${m.name}`} disabled={busy} onPress={() => (sure === m.id ? void act(() => m.m.destroy()) : setSure(m.id))} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 6 }}><Text style={{ color: t.danger, fontSize: 15 }}>{sure === m.id ? "Tap again" : "Remove"}</Text></Pressable>
                </>
              ) : <Text style={{ color: t.muted, fontSize: 15 }}>{m.role === "org:admin" ? "Admin" : "Member"}</Text>}
              {!m.me ? <Pressable accessibilityLabel={`Block ${m.name}`} disabled={busy} onPress={() => (sure === `block-${m.id}` ? void block(m) : setSure(`block-${m.id}`))} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 6 }}><Text style={{ color: t.danger, fontSize: 15 }}>{sure === `block-${m.id}` ? "Tap again" : "Block"}</Text></Pressable> : null}
            </View>
          ))}
          {isAdmin && invites.length ? (
            <View style={{ gap: 0 }}>
              <Text style={label}>PENDING INVITATIONS</Text>
              {invites.map((i) => (
                <View key={i.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, borderTopWidth: 1, borderTopColor: t.line }}>
                  <Text numberOfLines={1} style={{ color: t.fg, fontSize: 17, flex: 1 }}>{i.email}</Text>
                  <Pressable accessibilityLabel={`Revoke ${i.email}`} disabled={busy} onPress={() => void act(() => i.revoke())} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 6 }}><Text style={{ color: t.danger, fontSize: 15 }}>Revoke</Text></Pressable>
                </View>
              ))}
            </View>
          ) : null}
          {isAdmin ? (
            <>
              <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="Invite by e-mail" placeholderTextColor={t.placeholder} style={input} />
              <Pressable onPress={invite} disabled={busy || !email.trim()} style={save(busy || !email.trim())}><Text style={{ color: busy || !email.trim() ? t.muted2 : t.onAccent, fontWeight: "500", fontSize: 15 }}>Send invitation</Text></Pressable>
              {note ? <Text style={meta}>{note}</Text> : null}
            </>
          ) : null}
          {err ? <Text style={{ color: t.danger, fontSize: 15 }}>{err}</Text> : null}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 6 }}>
            <Pressable disabled={busy} onPress={() => (sure === "leave" ? void act(() => membership!.destroy(), () => void setActive?.({ organization: null })) : setSure("leave"))} style={ghost}><Text style={{ color: t.fg, fontSize: 15, fontWeight: "500" }}>{sure === "leave" ? "Tap again to leave" : "Leave team"}</Text></Pressable>
            {isAdmin ? <Pressable disabled={busy} onPress={() => (sure === "delete" ? void act(() => organization!.destroy(), () => void setActive?.({ organization: null })) : setSure("delete"))} style={ghost}><Text style={{ color: t.danger, fontSize: 15, fontWeight: "500" }}>{sure === "delete" ? "Tap again to delete the team" : "Delete team"}</Text></Pressable> : null}
          </View>
        </View>
      ) : null}
    </>
  );
}

function Security() {
  const { t, h2, h3, sub, label, input, save } = useStyles();
  const { user } = useUser();
  const [current, setCurrent] = useState(""), [next, setNext] = useState(""), [again, setAgain] = useState("");
  const [others, setOthers] = useState(true), [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const has = Boolean(user?.passwordEnabled);
  async function submit() {
    if (!user) return;
    if (next.length < 8) { setNote({ ok: false, text: "Use at least 8 characters." }); return; }
    if (next !== again) { setNote({ ok: false, text: "The two new passwords do not match." }); return; }
    setBusy(true); setNote(null);
    try { await user.updatePassword({ newPassword: next, ...(has ? { currentPassword: current } : {}), signOutOfOtherSessions: others }); setCurrent(""); setNext(""); setAgain(""); setNote({ ok: true, text: has ? "Password changed." : "Password set." }); } catch (e) { setNote({ ok: false, text: errText(e) }); }
    setBusy(false);
  }
  return (
    <View style={{ gap: 14 }}>
      <Text style={h2}>Security</Text>
      <Text style={sub}>Keep your account safe with a strong password.</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Lock size={16} color={t.fg} /><Text style={h3}>{has ? "Change password" : "Set a password"}</Text></View>
      {has ? <><Text style={label}>CURRENT PASSWORD</Text><TextInput value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" style={input} /></> : null}
      <Text style={label}>NEW PASSWORD</Text><TextInput value={next} onChangeText={setNext} secureTextEntry autoComplete="new-password" style={input} />
      <Text style={label}>REPEAT NEW PASSWORD</Text><TextInput value={again} onChangeText={setAgain} secureTextEntry autoComplete="new-password" style={input} />
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Text style={{ color: t.fg2, fontSize: 15, flex: 1 }}>Sign me out of my other devices</Text><Switch value={others} onValueChange={setOthers} trackColor={{ true: t.accent }} /></View>
      <Pressable onPress={submit} disabled={busy} style={save(busy)}><Text style={{ color: busy ? t.muted2 : t.onAccent, fontWeight: "500", fontSize: 15 }}>{busy ? "Saving..." : has ? "Change password" : "Set password"}</Text></Pressable>
      {note ? <Text style={{ color: note.ok ? t.fg2 : "#e5484d", fontSize: 14 }}>{note.text}</Text> : null}
    </View>
  );
}

type Key = { id: string; name: string; prefix: string; createdAt: string; lastUsedAt: string | null };
type App = { id: string; name: string; connectedAt: string; lastUsedAt: string | null };
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "never");

function Code({ text }: { text: string }) {
  const { t } = useStyles();
  const [copied, setCopied] = useState(false);
  return (
    <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 18, backgroundColor: t.input }}>
      <Text selectable style={{ color: t.fg, fontSize: 14, lineHeight: 21.6, fontFamily: "Courier", paddingVertical: 18, paddingLeft: 20, paddingRight: 64 }}>{text}</Text>
      <Pressable accessibilityLabel="Copy" onPress={() => { Clipboard.setStringAsync(text); setCopied(true); setTimeout(() => setCopied(false), 1800); }} style={{ position: "absolute", top: 12, right: 12, width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, alignItems: "center", justifyContent: "center" }}>{copied ? <Check size={16} color={t.fg} /> : <Copy size={16} color={t.fg} />}</Pressable>
    </View>
  );
}

function ApiKeys() {
  const { t, h2, h3, sub, meta, input, ghost } = useStyles();
  const api = useApi();
  const [keys, setKeys] = useState<Key[] | null>(null), [apps, setApps] = useState<App[]>([]);
  const [name, setName] = useState(""), [fresh, setFresh] = useState<string | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [confirming, setConfirming] = useState<string | null>(null);
  const load = useCallback(async () => {
    try { const d = await api.get<{ keys?: Key[] }>("/api/keys"); setKeys(d.keys ?? []); } catch (e) { setError(errText(e)); setKeys([]); }
    try { const d = await api.get<{ apps?: App[] }>("/api/oauth/grants"); setApps(d.apps ?? []); } catch { setApps([]); }
  }, [api]);
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function create() {
    if (busy) return;
    setBusy(true); setError(""); setFresh(null);
    try { const d = await api.post<{ key: string }>("/api/keys", { name: name.trim() || "My key" }); setFresh(d.key); setName(""); await load(); } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }
  async function revoke(id: string, grant = false) { setConfirming(null); try { await api.del(grant ? `/api/oauth/grants/${id}` : `/api/keys/${id}`); } catch { setError("Could not remove that."); } await load(); }
  const row = (id: string, title: string, small: string, danger: string) => (
    <View key={id} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: t.line }}>
      <KeyRound size={16} color={t.muted} /><View style={{ flex: 1 }}><Text style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>{title}</Text><Text style={{ color: t.muted2, fontSize: 13 }}>{small}</Text></View>
      {confirming === id ? <Pressable onPress={() => revoke(id, danger === "Disconnect")} style={[ghost, { borderColor: t.danger }]}><Text style={{ color: t.danger, fontSize: 14 }}>{danger}</Text></Pressable> : <Pressable accessibilityLabel={`${danger} ${title}`} onPress={() => setConfirming(id)} hitSlop={8}><Trash2 size={15} color={t.muted} /></Pressable>}
    </View>
  );
  const key = fresh ?? "YOUR_KEY";
  const claude = `claude mcp add --transport http eclipse ${API_URL}/api/mcp \\\n  --header "Authorization: Bearer ${key}"`;
  const json = JSON.stringify({ mcpServers: { eclipse: { type: "http", url: `${API_URL}/api/mcp`, headers: { Authorization: `Bearer ${key}` } } } }, null, 2);
  return (
    <View style={{ gap: 14 }}>
      <Text style={h2}>API keys · MCP</Text>
      <Text style={sub}>Connect Eclipse to your AI tools, Cursor or any MCP client, or call it from your own code. Keys act as your account and spend your regular credits.</Text>
      <TextInput value={name} onChangeText={setName} maxLength={60} onSubmitEditing={create} placeholder="Key name, for example Laptop" placeholderTextColor={t.placeholder} style={[input, { height: 44, borderRadius: 999 }]} />
      <Pressable onPress={create} disabled={busy} style={[ghost, { alignSelf: "stretch", justifyContent: "center" }]}><Plus size={15} color={t.fg} /><Text style={{ color: t.fg, fontSize: 15, fontWeight: "500" }}>Create key</Text></Pressable>
      {fresh ? <View style={{ gap: 8 }}><Text style={{ color: t.fg, fontWeight: "700", fontSize: 14 }}>Copy your key now. It is shown only once.</Text><Code text={fresh} /></View> : null}
      {error ? <Text style={{ color: t.danger, fontSize: 14 }}>{error}</Text> : null}
      {keys === null ? <Text style={meta}>Loading…</Text> : keys.length === 0 ? <Text style={meta}>No active keys yet.</Text> : keys.map((k) => row(k.id, k.name, `${k.prefix}… · made ${when(k.createdAt)} · last used ${when(k.lastUsedAt)}`, "Revoke"))}
      <Text style={[h3, { marginTop: 24 }]}>Connect from Claude</Text>
      <Text style={[meta, { fontSize: 13, color: t.muted2 }]}>In Claude, open Settings, Connectors, add a custom connector, and enter this address. Claude asks you to sign in to Eclipse and allow it. No key is needed.</Text>
      <Code text={`${API_URL}/api/mcp`} />
      {apps.map((a) => row(a.id, a.name, `Connected ${when(a.connectedAt)} · last used ${when(a.lastUsedAt)}`, "Disconnect"))}
      <Text style={[h3, { marginTop: 24 }]}>Connect from the command line</Text>
      <Code text={claude} />
      <Text style={[h3, { marginTop: 24 }]}>Other MCP clients</Text>
      <Code text={json} />
      <Text style={[meta, { fontSize: 13, color: t.muted2 }]}>{`Streamable HTTP at ${API_URL}/api/mcp. Tools: list_models, generate_image, generate_video, get_render, list_renders, get_credits, ask_atlas, ask_core, list_agents, ask_agent. Core needs the Growth plan; Atlas is included from Starter with a daily allowance, and your own agents (made on the Agents page) can be called by name with ask_agent, or by starting a message with @ and their name. Commands: image, video, atlas, storyboard, core, balance, agent (in Claude Code they are /mcp__eclipse__image and so on).`}</Text>
    </View>
  );
}
