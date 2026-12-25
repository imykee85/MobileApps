import { Linking, Pressable, View } from "react-native";
import { useEffect, useState } from "react";
import type { PurchasesPackage } from "react-native-purchases";
import { Text } from "@/components/AppText";
import { Benefits, PACK_PKG } from "@/components/BillingSections";
import { errText } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { fmtCredits } from "@/lib/credit-units";
import { planValue , BEST_VALUE_PACK_ID } from "@/lib/plan-copy";
import { creditPacks, plans } from "@/lib/plans";
import { buy, packagesOf, restore } from "@/lib/purchases";
import { forgetAccess, useAccess } from "@/lib/use-access";
import type { PlanId } from "@/lib/access-table";
import { useTheme } from "@/theme";

// The paywall: every plan with its App Store price, what it includes, Restore purchases, and the subscription terms Apple requires.
// Opened from Settings > Billing. Purchases go through Apple; nothing here opens a web checkout.
export function PaywallPanel() {
  const t = useTheme();
  const { plan } = useAccess();
  const [store, setStore] = useState<PurchasesPackage[]>([]);
  const [packStore, setPackStore] = useState<PurchasesPackage[]>([]);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  useEffect(() => { packagesOf("credits").then(setPackStore).catch(() => {}); }, []);
  useEffect(() => { packagesOf("plans").then(setStore).catch(() => setError("The plans could not be loaded. Check your connection and try again.")); }, []);

  async function choose(planId: string) {
    setBusy(planId); setError(""); setNote("");
    try {
      const pkg = store.find((p) => p.identifier === `$rc_custom_${planId}`);
      if (!pkg) { setError("This plan is not available right now. Try again in a moment."); return; }
      if (await buy(pkg)) { setNote("Thank you. Your credits arrive in a few seconds."); for (const ms of [5_000, 20_000]) setTimeout(forgetAccess, ms); } // the plan's features open as soon as the store has told the server
    } catch (e) { setError(errText(e, "The purchase did not go through.")); }
    finally { setBusy(""); }
  }
  async function buyPack(packId: string) {
    setBusy(packId); setError(""); setNote("");
    try {
      const pkg = packStore.find((p) => p.identifier === PACK_PKG[packId]);
      if (!pkg) { setError("This pack is not available right now. Try again in a moment."); return; }
      if (await buy(pkg)) setNote("Thank you. Your credits arrive in a few seconds.");
    } catch (e) { setError(errText(e, "The purchase did not go through.")); }
    finally { setBusy(""); }
  }
  async function doRestore() {
    setBusy("restore"); setError(""); setNote("");
    try { await restore(); setNote("Your purchases are restored."); }
    catch (e) { setError(errText(e, "Restoring did not work. Try again.")); }
    finally { setBusy(""); }
  }

  return (
    <View style={{ gap: 18 }}>
      <Text style={{ color: t.fg2, fontSize: 15, lineHeight: 22 }}>Choose a monthly plan. Each plan renews every month until you cancel.</Text>
      {plans.map((p) => {
        const price = store.find((x) => x.identifier === `$rc_custom_${p.id}`)?.product.priceString;
        const current = plan === p.id;
        return (
          <View key={p.id} style={{ gap: 12, padding: 20, borderWidth: 1, borderColor: t.line2, borderRadius: 24, backgroundColor: t.card }}>
            <Text style={{ color: t.fg, fontSize: 20, fontWeight: "700", letterSpacing: -0.4 }}>{p.name}</Text>
            <Text style={{ color: t.fg, fontSize: 40, fontWeight: "700", letterSpacing: -1 }}>{price ?? "…"}<Text style={{ color: t.muted, fontSize: 16, fontWeight: "400" }}>{" per month"}</Text></Text>
            <Text style={{ color: t.fg2, fontSize: 15, fontWeight: "500" }}>{`${fmtCredits(p.credits)} credits every month`}</Text>
            <Text style={{ color: t.fg2, fontSize: 14 }}>{planValue(p)}</Text>
            <Benefits planId={p.id as PlanId} />
            <Pressable disabled={!!busy || current || !price} onPress={() => choose(p.id)} style={{ height: 50, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: current ? t.disabled : t.accent }}>
              <Text style={{ color: current ? t.muted2 : t.onAccent, fontSize: 16, fontWeight: "500" }}>{busy === p.id ? "Working…" : current ? "Current plan" : `Subscribe for ${price ?? "…"} a month`}</Text>
            </Pressable>
          </View>
        );
      })}
      <View style={{ gap: 12 }}>
        <Text style={{ color: t.fg, fontSize: 20, fontWeight: "700", letterSpacing: -0.4 }}>Top up credits</Text>
        <Text style={{ color: t.fg2, fontSize: 15, lineHeight: 22 }}>Run out before your plan renews? Buy a pack and keep going. Top-up credits last 90 days and can be used while you are subscribed.</Text>
        <View style={{ gap: 8, padding: 8, borderWidth: 1, borderColor: t.line2, borderRadius: 22, backgroundColor: t.input }}>
          {creditPacks.map((p) => {
            const price = packStore.find((x) => x.identifier === PACK_PKG[p.id])?.product.priceString;
            return (
              <Pressable key={p.id} disabled={!!busy || !price} onPress={() => buyPack(p.id)} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 14, paddingHorizontal: 14, gap: 10 }}>
                <Text style={{ color: t.fg, fontSize: 16 }}>{p.name}</Text>
                {p.id === BEST_VALUE_PACK_ID ? <Text style={{ color: "#ff7b7b", backgroundColor: "rgba(192,7,7,.16)", paddingVertical: 2, paddingHorizontal: 8, borderRadius: 999, overflow: "hidden", fontSize: 12, fontWeight: "600" }}>Best value</Text> : null}
                <Text style={{ marginLeft: "auto", color: t.fg2, fontSize: 16 }}>{busy === p.id ? "Working…" : price ?? "…"}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <Pressable disabled={!!busy} onPress={doRestore} style={{ height: 50, borderRadius: 999, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: t.fg, fontSize: 16, fontWeight: "500" }}>{busy === "restore" ? "Restoring…" : "Restore purchases"}</Text>
      </Pressable>
      {note ? <Text style={{ color: t.fg2, fontSize: 14 }}>{note}</Text> : null}
      {error ? <Text style={{ color: "#e5484d", fontSize: 14 }}>{error}</Text> : null}
      <View style={{ gap: 10 }}>
        <Text style={{ color: t.muted, fontSize: 13, lineHeight: 19 }}>Payment is charged to your Apple ID when you confirm the purchase. The subscription renews automatically every month at the price shown until you cancel. Your account is charged for renewal within 24 hours before the end of the current period. You can cancel at any time in your iPhone&apos;s Settings, under your name, Subscriptions. Plan credits do not roll over. Top-up credits last 90 days.</Text>
        <Pressable onPress={() => Linking.openURL(`${API_URL}/terms`)}><Text style={{ color: t.fg, fontSize: 14, textDecorationLine: "underline" }}>Terms of Use</Text></Pressable>
        <Pressable onPress={() => Linking.openURL(`${API_URL}/privacy`)}><Text style={{ color: t.fg, fontSize: 14, textDecorationLine: "underline" }}>Privacy Policy</Text></Pressable>
      </View>
    </View>
  );
}
