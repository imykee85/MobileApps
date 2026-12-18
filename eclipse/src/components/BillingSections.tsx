import { Check, ChevronDown, Clock, CreditCard, Lock, Plus, Trash2 } from "lucide-react-native";
import * as Linking from "expo-linking";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "expo-router";
import { AppState, Pressable, ScrollView, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { BENEFITS, PLAN_RANK, type PlanId } from "@/lib/access-table";
import { errText, useApi } from "@/lib/api";
import { fmtCredits, toLedger } from "@/lib/credit-units";
import { BEST_VALUE_PACK_ID, planSaving, planValue } from "@/lib/plan-copy";
import { CUSTOM_PACK_ID, customPrice, creditPacks, plans } from "@/lib/plans";
import { useAccess } from "@/lib/use-access";
import { buy as iapBuy, iap, packagesOf, restore } from "@/lib/purchases";
import type { PurchasesPackage } from "react-native-purchases";
import { useTheme } from "@/theme";
import { useLocalPrice } from "@/lib/local-price";

// Top up credits, Payment methods and the plan cards of Settings > Billing, laid out as on the website. Checkout and card pages open in the browser.
type Pack = { id: string; name: string; price: number; credits: number };
type Auto = { enabled: boolean; packId: string; credits: number | null; threshold: number; maxPerMonth: number; hasCard: boolean; lastError: string | null; usedThisMonth: number; actionUrl?: string | null };
type Info = { subscribed?: boolean; lockedTopup?: number; custom: { min: number; max: number }; team: { isTeam: boolean; isAdmin: boolean }; packs: Pack[]; paymentsReady: boolean; autoReady: boolean; auto: Auto };

function useStyles() {
  const t = useTheme();
  return {
    t,
    h3: { color: t.fg, fontSize: 16, fontWeight: "600" as const },
    sub: { color: t.muted, fontSize: 15, lineHeight: 22.5 },
    meta: { color: t.muted, fontSize: 14, lineHeight: 21 },
    err: { color: "#e5484d", fontSize: 14, lineHeight: 21 },
    primary: (off: boolean) => ({ height: 46, borderRadius: 999, alignItems: "center" as const, justifyContent: "center" as const, backgroundColor: off ? t.disabled : t.accent }),
  };
}

async function openUrl(u: string) { try { await Linking.openURL(u); } catch { /* no browser */ } }

// The website's switch: a 52 x 30 pill with a round knob.
function Toggle({ on, disabled, onPress }: { on: boolean; disabled?: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on, disabled }} disabled={disabled} onPress={onPress} style={{ width: 52, height: 30, borderRadius: 999, borderWidth: 1, borderColor: on ? t.accent : t.line2, backgroundColor: on ? t.accent : t.input, opacity: disabled ? 0.55 : 1 }}>
      <View style={{ position: "absolute", top: 3, left: 3, width: 22, height: 22, borderRadius: 11, backgroundColor: on ? "#fff" : t.muted, transform: [{ translateX: on ? 22 : 0 }] }} />
    </Pressable>
  );
}

export const PACK_PKG: Record<string, string> = { topup_500: "$rc_custom_credits_50", topup_2000: "$rc_custom_credits_200", topup_6000: "$rc_custom_credits_600", topup_10000: "$rc_custom_credits_900" };

// On iPhone the credit packs are bought in the app (Apple's checkout); a custom amount and automatic top-up are not possible there.
function IapTopUp() {
  const { t, h3, sub, meta, err: errStyle } = useStyles();
  const api = useApi();
  const [info, setInfo] = useState<Info | null>(null);
  const [store, setStore] = useState<PurchasesPackage[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  useEffect(() => { api.get<Info>("/api/billing").then(setInfo).catch(() => {}); packagesOf("credits").then(setStore).catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const gated = info?.subscribed === false;
  async function add(packId: string) {
    const pkg = store.find((p) => p.identifier === PACK_PKG[packId]);
    if (!pkg) { setError("This pack is not available right now. Try again in a moment."); return; }
    setBusy(packId); setError(""); setDone("");
    try { if (await iapBuy(pkg)) { setDone("Thank you. Your credits arrive in a few seconds."); } } catch (e) { setError(errText(e, "The purchase did not go through.")); }
    setBusy("");
  }
  return (
    <View>
      <Text style={[h3, { marginBottom: 16 }]}>Top up credits</Text>
      <Text style={[sub, { marginBottom: 14 }]}>Run out before your plan renews? Choose a pack and keep going.</Text>
      <View style={{ gap: 8, padding: 8, borderWidth: 1, borderColor: t.line2, borderRadius: 22, backgroundColor: t.input }}>
        {creditPacks.map((p) => {
          const pkg = store.find((x) => x.identifier === PACK_PKG[p.id]);
          const off = Boolean(busy) || gated || !pkg;
          return (
            <Pressable key={p.id} disabled={off} onPress={() => add(p.id)} style={{ minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 6, paddingHorizontal: 14, borderRadius: 999, opacity: off ? 0.55 : 1 }}>
              <Text style={{ color: t.fg, fontSize: 15 }}>{p.name}</Text>
              {p.id === BEST_VALUE_PACK_ID ? <Text style={{ color: "#e5484d", backgroundColor: "rgba(229,72,77,.16)", paddingVertical: 2, paddingHorizontal: 8, borderRadius: 999, overflow: "hidden", fontSize: 11, fontWeight: "600" }}>Best value</Text> : null}
              <Text style={{ marginLeft: "auto", color: t.fg2, fontSize: 15, fontWeight: "500" }}>{pkg?.product.priceString ?? `$${p.price}`}</Text>
            </Pressable>
          );
        })}
      </View>
      {gated ? <Text style={[meta, { marginTop: 8 }]}>Top-ups are available with a plan.</Text> : null}
      {done ? <Text style={[meta, { marginTop: 10, color: t.fg2 }]}>{done}</Text> : null}
      {error ? <Text style={[errStyle, { marginTop: 8 }]}>{error}</Text> : null}
    </View>
  );
}

export function TopUp() {
  return iap ? <IapTopUp /> : <WebTopUp />;
}

function WebTopUp() {
  const { t, h3, sub, meta, err: errStyle, primary } = useStyles();
  const api = useApi();
  const [info, setInfo] = useState<Info | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [amount, setAmount] = useState("1000");
  const [amountSet, setAmountSet] = useState(false);
  const [sel, setSel] = useState(CUSTOM_PACK_ID);
  const [open, setOpen] = useState(false);
  const setRef = useRef(false);
  setRef.current = amountSet;
  const load = useCallback(async () => {
    try {
      const data = await api.get<Info>("/api/billing");
      setInfo(data);
      if (!setRef.current) {
        if (data.auto.credits) setAmount(String(data.auto.credits / 10));
        if (data.auto.enabled) setSel(data.auto.packId);
        setAmountSet(true);
      }
    } catch { setFailed(true); }
  }, [api]);
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const s = AppState.addEventListener("change", (st) => { if (st === "active") void load(); }); return () => s.remove(); }, [load]);

  async function checkout(packId: string, credits?: number): Promise<string | null> {
    try {
      const r = await api.post<{ url?: string }>("/api/billing/checkout", { packId, ...(credits ? { credits } : {}) });
      if (typeof r.url === "string") { await openUrl(r.url); return null; }
      return "Could not start the checkout.";
    } catch (e) { return errText(e, "Could not reach the checkout. Try again."); }
  }
  async function buy(packId: string, credits?: number) {
    setBusy(packId); setError("");
    const e = await checkout(packId, credits);
    if (e) setError(e);
    setBusy("");
  }
  async function save(patch: Partial<Pick<Auto, "enabled" | "packId" | "credits" | "threshold" | "maxPerMonth">>) {
    if (!info) return;
    setBusy("auto"); setError("");
    try {
      const data = await api.put<{ auto: Auto }>("/api/billing/auto-topup", patch);
      setInfo({ ...info, auto: data.auto });
      if (patch.enabled && !data.auto.hasCard) {
        setNotice("Complete this purchase to save your card. Auto top-up starts right after it.");
        const e = await checkout(data.auto.packId, data.auto.credits ?? undefined);
        if (e) setError(e);
      }
    } catch (e) { setError(errText(e, "Could not save.")); } finally { setBusy(""); }
  }

  const a = info?.auto;
  const gated = info?.subscribed === false;
  const locked = Boolean(info?.team.isTeam && !info.team.isAdmin);
  const credits = /^\d+$/.test(amount.trim()) ? toLedger(Number(amount)) : NaN;
  const customCost = customPrice(credits);
  const chosenPack = info?.packs.find((p) => p.id === sel);
  const selCredits = sel === CUSTOM_PACK_ID ? credits : chosenPack?.credits ?? NaN;
  const selPrice = sel === CUSTOM_PACK_ID ? customCost : chosenPack?.price ?? null;
  const autoOn = Boolean(a?.enabled && a.packId === sel && (sel !== CUSTOM_PACK_ID || a.credits === credits));
  useEffect(() => {
    if (!info || !a?.enabled || locked || selPrice === null) return;
    if (a.packId === sel && (sel !== CUSTOM_PACK_ID || a.credits === credits)) return;
    const id = setTimeout(() => void save(sel === CUSTOM_PACK_ID ? { packId: CUSTOM_PACK_ID, credits } : { packId: sel }), 900);
    return () => clearTimeout(id);
  }, [sel, credits, a?.enabled, a?.packId, a?.credits]); // eslint-disable-line react-hooks/exhaustive-deps

  const badge = useLocalPrice(selPrice);
  if (failed) return <View><Text style={[h3, { marginBottom: 16 }]}>Top up credits</Text><Text style={meta}>Sign in to a full account to buy credits.</Text></View>;
  if (!info || !a) return null;
  const pack = a.packId === CUSTOM_PACK_ID && a.credits ? { name: `${fmtCredits(a.credits)} credits` } : info.packs.find((p) => p.id === a.packId) ?? info.packs[0];
  const chipLabel = selPrice === null ? "Choose an amount" : `${fmtCredits(selCredits)} credits`;
  const buyOff = Boolean(busy) || locked || gated || selPrice === null;
  return (
    <View>
      <Text style={[h3, { marginBottom: 16 }]}>Top up credits</Text>
      <Text style={[sub, { marginBottom: 14 }]}>Run out before your plan renews? Choose an amount and keep going. Auto top-up buys the same amount again by itself when your credits run low.</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Pressable onPress={() => setOpen((o) => !o)} style={{ flex: 1, height: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.input }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6, flexShrink: 1 }}><Text numberOfLines={1} style={{ color: t.fg, fontSize: 15, fontWeight: "600" }}>{chipLabel}</Text>{selPrice !== null ? <Text style={{ color: t.fg2, fontSize: 15 }}>{`$${selPrice.toFixed(2)}`}</Text> : null}</View>
          <ChevronDown size={18} color={t.fg} style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }} />
        </Pressable>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Text style={{ color: t.fg2, fontSize: 14, fontWeight: "500" }}>Auto top-up</Text>
          <Toggle on={autoOn} disabled={busy === "auto" || !info.autoReady || locked || gated || (!autoOn && selPrice === null)} onPress={() => void save(autoOn ? { enabled: false } : sel === CUSTOM_PACK_ID ? { enabled: true, packId: CUSTOM_PACK_ID, credits } : { enabled: true, packId: sel })} />
        </View>
      </View>
      {open ? (
        <View style={{ gap: 6, marginTop: 8, padding: 8, borderWidth: 1, borderColor: t.line2, borderRadius: 24, backgroundColor: t.input }}>
          <Pressable onPress={() => setSel(CUSTOM_PACK_ID)} style={{ minHeight: 46, flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 12, paddingVertical: 6, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, borderColor: sel === CUSTOM_PACK_ID ? t.accent : "transparent" }}>
            <Text style={{ color: t.fg, fontSize: 15 }}>Your amount</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <TextInput value={amount} keyboardType="number-pad" onFocus={() => setSel(CUSTOM_PACK_ID)} onChangeText={(v) => { setSel(CUSTOM_PACK_ID); setAmount(v.replace(/[^\d]/g, "").slice(0, 5)); }} onSubmitEditing={() => setOpen(false)} style={{ width: 88, height: 40, paddingHorizontal: 12, textAlign: "right", color: t.fg, fontSize: 16, borderWidth: 1, borderColor: t.line2, borderRadius: 14, backgroundColor: t.card }} />
              <Text style={{ color: t.fg2, fontSize: 15, fontWeight: "500" }}>credits</Text>
            </View>
            <Text style={{ marginLeft: "auto", color: customCost === null ? "#e5484d" : t.fg2, fontSize: 15 }}>{customCost === null ? `${fmtCredits(info.custom.min)} to ${fmtCredits(info.custom.max)}` : `$${customCost.toFixed(2)}`}</Text>
          </Pressable>
          {info.packs.map((p) => (
            <Pressable key={p.id} onPress={() => { setSel(p.id); setOpen(false); }} style={{ minHeight: 46, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 6, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, borderColor: sel === p.id ? t.accent : "transparent" }}>
              <Text style={{ color: t.fg, fontSize: 15 }}>{p.name}</Text>
              {p.id === BEST_VALUE_PACK_ID ? <Text style={{ color: "#e5484d", backgroundColor: "rgba(229,72,77,.16)", paddingVertical: 2, paddingHorizontal: 8, borderRadius: 999, overflow: "hidden", fontSize: 11, fontWeight: "600" }}>Best value</Text> : null}
              <Text style={{ marginLeft: "auto", color: t.fg2, fontSize: 15 }}>{`$${p.price}`}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <Pressable disabled={buyOff} onPress={() => buy(sel, sel === CUSTOM_PACK_ID ? credits : undefined)} style={[primary(buyOff), { marginTop: 14 }]}>
        <Text style={{ color: buyOff ? t.muted2 : t.onAccent, fontSize: 15, fontWeight: "500" }}>{gated ? "Subscribe to top up" : selPrice === null ? "Buy credits" : `Buy credits · $${selPrice.toFixed(2)}`}</Text>
      </Pressable>
      {badge ? <View style={{ flexDirection: "row", width: "auto", alignSelf: "flex-start", marginTop: 10 }}><View style={{ paddingVertical: 3, paddingHorizontal: 9, borderWidth: 1, borderColor: t.line2, borderRadius: 999 }}><Text style={{ color: t.fg2, fontSize: 12, fontWeight: "600" }}>{badge}</Text></View></View> : null}
      {a.enabled && pack ? <Text style={[meta, { marginTop: 14 }]}>{`${pack.name} is added by itself when your credits fall below ${fmtCredits(a.threshold)}, at most ${a.maxPerMonth} a month (used ${a.usedThisMonth}). ${a.hasCard ? "Your saved card is charged." : "Your card is saved the first time you buy credits."}`}</Text> : null}
      {a.lastError ? <Text style={[errStyle, { marginTop: 8 }]}>{a.lastError}</Text> : null}
      {a.actionUrl ? <Pressable onPress={() => openUrl(a.actionUrl!)} style={[primary(false), { marginTop: 8 }]}><Text style={{ color: t.onAccent, fontSize: 15, fontWeight: "500" }}>Confirm the payment</Text></Pressable> : null}
      {notice ? <Text style={[meta, { marginTop: 10, color: t.fg2 }]}>{notice}</Text> : null}
      {error ? <Text style={[errStyle, { marginTop: 8 }]}>{error}</Text> : null}
      {gated ? <Text style={[meta, { marginTop: 8 }]}>{info.lockedTopup ? `Your ${fmtCredits(info.lockedTopup)} top-up credits are saved. They unlock as soon as you subscribe to a plan.` : "Top-ups are for subscribers. Choose a plan below to unlock them."}</Text> : null}
      {locked ? <Text style={[meta, { marginTop: 8 }]}>Only a team admin can buy credits for the team.</Text> : null}
      {!info.paymentsReady ? <Text style={[meta, { marginTop: 8 }]}>Payments are not set up yet.</Text> : null}
    </View>
  );
}

type SavedCard = { id: string; brand: string; last4: string; expMonth?: number; expYear?: number; isDefault: boolean };
const brandName = (b: string) => (b ? b.charAt(0).toUpperCase() + b.slice(1).toLowerCase() : "Card");

// On iPhone Apple handles the payment method, so the card list is not shown there.
export function PaymentMethods() {
  return iap ? null : <WebPaymentMethods />;
}

function WebPaymentMethods() {
  const { t, h3, meta, err: errStyle } = useStyles();
  const api = useApi();
  const [cards, setCards] = useState<SavedCard[] | null>(null);
  const [busy, setBusy] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const load = useCallback(async () => {
    try { const d = await api.get<{ cards: SavedCard[] }>("/api/billing/cards"); setLoadError(""); setCards(d.cards); }
    catch (e) { setCards([]); const m = errText(e, ""); setLoadError(/Unauthorized|503/.test(m) ? "Sign in to a full account to save a payment method." : m || "Could not load your cards. Try again in a moment."); }
  }, [api]);
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const s = AppState.addEventListener("change", (st) => { if (st === "active") void load(); }); return () => s.remove(); }, [load]);
  async function add() {
    setBusy("add"); setError("");
    try { const d = await api.post<{ url?: string }>("/api/billing/cards"); if (typeof d.url === "string") await openUrl(d.url); else setError("Could not open the card page."); }
    catch (e) { setError(errText(e, "Could not reach the server. Try again.")); }
    setBusy("");
  }
  async function change(id: string, method: "PUT" | "DELETE") {
    setBusy(id); setError(""); setConfirm("");
    try { const d = method === "PUT" ? await api.put<{ cards: SavedCard[] }>(`/api/billing/cards/${encodeURIComponent(id)}`) : await api.del<{ cards: SavedCard[] }>(`/api/billing/cards/${encodeURIComponent(id)}`); setCards(d.cards); }
    catch (e) { setError(errText(e, "Could not save.")); } finally { setBusy(""); }
  }
  const list = cards ?? [];
  const only = list.length === 1;
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 12 }}>
        <Text style={h3}>Payment methods</Text>
        <Pressable disabled={busy === "add" || cards === null} onPress={add} style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 38, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: t.line2, opacity: busy === "add" || cards === null ? 0.55 : 1 }}><Plus size={15} color={t.fg} /><Text style={{ color: t.fg, fontSize: 14, fontWeight: "500" }}>Add card</Text></Pressable>
      </View>
      {cards === null ? null : list.length === 0 ? <Text style={meta}>{loadError || "No saved cards. The card you pay with first is saved here as your default."}</Text> : (
        <View style={{ gap: 10 }}>
          {list.map((c) => (
            <View key={c.id} style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 12, paddingVertical: 14, paddingHorizontal: 16, borderWidth: 1, borderColor: t.line2, borderRadius: 16, backgroundColor: t.input }}>
              <CreditCard size={20} color={t.fg2} />
              <View style={{ flexGrow: 1, flexBasis: 140, gap: 2, minWidth: 0 }}>
                <Text style={{ color: t.fg, fontWeight: "600", fontSize: 15 }}>{`${brandName(c.brand)} •••• ${c.last4}`}</Text>
                {c.expMonth && c.expYear ? <Text style={meta}>{`Expires ${String(c.expMonth).padStart(2, "0")}/${c.expYear}`}</Text> : null}
              </View>
              {c.isDefault ? <Text style={{ paddingVertical: 4, paddingHorizontal: 14, borderRadius: 999, overflow: "hidden", backgroundColor: t.active, color: t.fg2, fontSize: 14, fontWeight: "500" }}>Default</Text> : <Pressable disabled={busy === c.id} onPress={() => change(c.id, "PUT")}><Text style={{ color: "#ff7b7b", fontSize: 14, fontWeight: "500" }}>Make default</Text></Pressable>}
              <Pressable accessibilityLabel={`Remove ${brandName(c.brand)} ending ${c.last4}`} disabled={busy === c.id || only} onPress={() => (confirm === c.id ? void change(c.id, "DELETE") : setConfirm(c.id))} style={{ flexDirection: "row", alignItems: "center", gap: 4, height: 34, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: confirm === c.id ? t.accent : t.line2, backgroundColor: confirm === c.id ? t.accent : "transparent", opacity: busy === c.id || only ? 0.55 : 1 }}>
                <Trash2 size={15} color={confirm === c.id ? t.onAccent : t.fg2} />{confirm === c.id ? <Text style={{ color: t.onAccent, fontSize: 13, fontWeight: "500" }}>Remove?</Text> : null}
              </Pressable>
            </View>
          ))}
        </View>
      )}
      {only ? <Text style={[meta, { marginTop: 10 }]}>This is your only card. Add another card to be able to remove it.</Text> : null}
      {error ? <Text style={[errStyle, { marginTop: 8 }]}>{error}</Text> : null}
    </View>
  );
}

export function Benefits({ planId }: { planId: PlanId }) {
  const { t } = useStyles();
  const [open, setOpen] = useState(false);
  const list = BENEFITS.filter((b) => !b.soon || planId === "scale");
  const shown = open ? list : list.slice(0, 9);
  return (
    <View style={{ gap: 10, alignSelf: "stretch" }}>
      {shown.map((b) => {
        const has = PLAN_RANK[planId] >= PLAN_RANK[b.min];
        return (
          <View key={b.label} style={{ flexDirection: "row", alignItems: "center", gap: 10, opacity: b.soon ? 0.7 : has ? 1 : 0.45 }}>
            {b.soon ? <Clock size={14} color={t.fg2} /> : has ? <Check size={15} color={t.fg2} /> : <Lock size={14} color={t.fg2} />}
            <Text style={{ color: t.fg2, fontSize: 14, lineHeight: 19, flexShrink: 1 }}>{b.labelAt?.[planId] ?? b.label}</Text>
            {b.soon ? <Text style={{ color: "#ff7b7b", backgroundColor: "rgba(192,7,7,.16)", paddingVertical: 2, paddingHorizontal: 8, borderRadius: 999, overflow: "hidden", fontSize: 11, fontWeight: "600" }}>Soon</Text> : null}
          </View>
        );
      })}
      <Pressable onPress={() => setOpen(!open)} style={{ alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8, paddingVertical: 7, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: t.line2 }}>
        <Text style={{ color: t.fg2, fontSize: 14 }}>{open ? "See less" : "See more"}</Text><ChevronDown size={15} color={t.fg2} style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }} />
      </Pressable>
    </View>
  );
}

export function UpgradePlans({ cardWidth }: { cardWidth: number }) {
  const { t, h3, err: errStyle } = useStyles();
  const api = useApi();
  const { plan } = useAccess();
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  // iPhone: the plans, the Apple terms and Restore live on the paywall panel, opened from this button.
  if (iap) return (
    <View>
      <Text style={[h3, { marginBottom: 16 }]}>Upgrade your plan</Text>
      <Pressable onPress={() => router.push("/paywall")} style={{ height: 52, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: t.accent }}>
        <Text style={{ color: t.onAccent, fontSize: 16, fontWeight: "500" }}>{plan ? "View plans" : "Upgrade your plan"}</Text>
      </Pressable>
    </View>
  );
  return <WebUpgradePlans cardWidth={cardWidth} />;
}

function WebUpgradePlans({ cardWidth }: { cardWidth: number }) {
  const { t, h3, err: errStyle } = useStyles();
  const api = useApi();
  const { plan } = useAccess();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [store, setStore] = useState<PurchasesPackage[]>([]);
  useEffect(() => { if (iap) packagesOf("plans").then(setStore).catch(() => {}); }, []);
  async function go(planId: string) {
    setBusy(planId); setError("");
    if (iap) {
      try {
        const pkg = store.find((p) => p.identifier === `$rc_custom_${planId}`);
        if (!pkg) setError("This plan is not available right now. Try again in a moment.");
        else if (await iapBuy(pkg)) { /* the balance refreshes by itself */ }
      } catch (e) { setError(errText(e, "The purchase did not go through.")); }
      setBusy(""); return;
    }
    try { const r = await api.post<{ url?: string }>("/api/billing/checkout", { planId }); if (typeof r.url === "string") await openUrl(r.url); else setError("Could not start the checkout."); }
    catch (e) { setError(errText(e, "Could not reach the checkout. Try again.")); }
    setBusy("");
  }
  return (
    <View>
      <Text style={[h3, { marginBottom: 16 }]}>Upgrade your plan</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={cardWidth + 16} decelerationRate="fast" contentContainerStyle={{ gap: 16, paddingBottom: 6 }}>
        {plans.map((p) => (
          <View key={p.id} style={{ width: cardWidth, gap: 10, padding: 22, borderWidth: 1, borderColor: t.line2, borderRadius: 24, backgroundColor: t.card }}>
            <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <Text style={{ color: t.fg, fontSize: 20, fontWeight: "700", letterSpacing: -0.4 }}>{p.name}</Text>
              {planSaving(p) > 0 ? <Text style={{ color: "#e5484d", backgroundColor: "rgba(229,72,77,.16)", paddingVertical: 3, paddingHorizontal: 10, borderRadius: 999, overflow: "hidden", fontSize: 12, fontWeight: "600" }}>{`Save ${planSaving(p)}%`}</Text> : null}
            </View>
            <Text style={{ color: t.fg, fontSize: 48, fontWeight: "700", letterSpacing: -1 }}>{iap ? (store.find((x) => x.identifier === `$rc_custom_${p.id}`)?.product.priceString ?? `$${p.price}`) : `$${p.price}`}<Text style={{ color: t.muted, fontSize: 16, fontWeight: "400", letterSpacing: 0 }}>{" /month"}</Text></Text>
            <Text style={{ color: t.fg2, fontSize: 15, fontWeight: "500" }}>{planValue(p)}</Text>
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Check size={15} color="#ff5a5a" /><Text style={{ color: t.fg2, fontSize: 15 }}>{`${fmtCredits(p.credits)} credits every month`}</Text></View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Check size={15} color="#ff5a5a" /><Text style={{ color: t.fg2, fontSize: 15 }}>{`${p.seats} seat${p.seats === 1 ? "" : "s"}`}</Text></View>
            </View>
            <Benefits planId={p.id as PlanId} />
            <Pressable disabled={Boolean(busy) || plan === p.id} onPress={() => go(p.id)} style={{ height: 46, marginTop: 8, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: plan === p.id ? t.disabled : t.accent }}>
              <Text style={{ color: plan === p.id ? t.muted2 : t.onAccent, fontSize: 15, fontWeight: "500" }}>{plan === p.id ? "Current plan" : "Choose plan"}</Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>
      {error ? <Text style={[errStyle, { marginTop: 8 }]}>{error}</Text> : null}
    </View>
  );
}

