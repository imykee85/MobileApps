import { useAuth } from "@clerk/expo";
import { useEffect } from "react";
import { Platform } from "react-native";
import Purchases, { type PurchasesPackage } from "react-native-purchases";
import { REVENUECAT_IOS_KEY } from "@/lib/config";

// In-app purchases through RevenueCat (iPhone only). The purchaser is the signed-in account, so the server can credit the right person.
// Offerings: "plans" ($rc_custom_starter, _growth, _scale) and "credits" ($rc_custom_credits_50, _200, _600, _900).
export const iap = Platform.OS === "ios";
let configured = false;
let purchaser: string | null = null; // the account every purchase must belong to

/** Links purchases to the signed-in account. Throws when it cannot, so nothing is ever bought for somebody else. */
async function link(): Promise<void> {
  if (!purchaser) throw new Error("Sign in again to buy.");
  if (!configured) { Purchases.configure({ apiKey: REVENUECAT_IOS_KEY, appUserID: purchaser }); configured = true; }
  if ((await Purchases.getAppUserID()) !== purchaser) await Purchases.logIn(purchaser);
}

export function usePurchases() {
  const { userId } = useAuth();
  useEffect(() => {
    if (!iap || !userId) return;
    purchaser = userId;
    link().catch(() => { /* tried again before every purchase */ });
  }, [userId]);
}
/** Called when signing out. */
export async function forgetPurchaser(): Promise<void> {
  purchaser = null;
  if (configured) await Purchases.logOut().catch(() => {});
}

export async function packagesOf(offering: "plans" | "credits"): Promise<PurchasesPackage[]> {
  await link();
  return (await Purchases.getOfferings()).all[offering]?.availablePackages ?? [];
}

/** Buys one package; returns false when the person cancels. */
export async function buy(pkg: PurchasesPackage): Promise<boolean> {
  await link();
  try { await Purchases.purchasePackage(pkg); return true; }
  catch (e) { if ((e as { userCancelled?: boolean }).userCancelled) return false; throw e; }
}

export async function restore(): Promise<void> { await link(); await Purchases.restorePurchases(); }
