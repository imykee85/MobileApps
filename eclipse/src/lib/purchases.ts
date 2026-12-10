import { useAuth } from "@clerk/expo";
import { useEffect } from "react";
import { Platform } from "react-native";
import Purchases, { type PurchasesPackage } from "react-native-purchases";
import { REVENUECAT_IOS_KEY } from "@/lib/config";

// In-app purchases through RevenueCat (iPhone only). The purchaser is the signed-in account, so the server can credit the right person.
// Offerings: "plans" ($rc_custom_starter, _growth, _scale) and "credits" ($rc_custom_credits_40, _155, _430, _730).
export const iap = Platform.OS === "ios";
let ready = false;

export function usePurchases() {
  const { userId, isSignedIn } = useAuth();
  useEffect(() => {
    if (!iap) return;
    if (!ready) { Purchases.configure({ apiKey: REVENUECAT_IOS_KEY, appUserID: isSignedIn ? userId ?? undefined : undefined }); ready = true; }
    else if (isSignedIn && userId) void Purchases.logIn(userId).catch(() => {});
    else void Purchases.logOut().catch(() => {});
  }, [isSignedIn, userId]);
}

export async function packagesOf(offering: "plans" | "credits"): Promise<PurchasesPackage[]> {
  const all = await Purchases.getOfferings();
  return all.all[offering]?.availablePackages ?? [];
}

/** Buys one package; returns false when the person cancels. */
export async function buy(pkg: PurchasesPackage): Promise<boolean> {
  try { await Purchases.purchasePackage(pkg); return true; }
  catch (e) { if ((e as { userCancelled?: boolean }).userCancelled) return false; throw e; }
}

export async function restore(): Promise<void> { await Purchases.restorePurchases(); }
