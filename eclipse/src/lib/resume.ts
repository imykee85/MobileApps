// Remembers the screen the person was on, so a cold start (iOS closed the app while it was in the background) opens it again instead of the dashboard.
import * as SecureStore from "expo-secure-store";

const KEY = "eclipse-last-route";
// Only app screens are remembered: never the sign-in, welcome or onboarding screens.
// Every app screen is saved, the dashboard too (so the last screen is the one that opens).
export function savable(path: string): boolean {
  if (!path) return false;
  return !/^\/(welcome|sign-in|sign-up|onboarding|paywall)(\/|$)/.test(path);
}
// A fresh start only goes back to a screen other than the dashboard.
export function resumable(href: string): boolean {
  return savable(href) && href !== "/" && href !== "";
}
export async function saveRoute(href: string): Promise<void> {
  try { await SecureStore.setItemAsync(KEY, href.slice(0, 500)); } catch { /* not saved: the app still opens normally */ }
}
export async function readRoute(): Promise<string | null> {
  try { return (await SecureStore.getItemAsync(KEY)) ?? null; } catch { return null; }
}
export async function forgetRoute(): Promise<void> {
  try { await SecureStore.deleteItemAsync(KEY); } catch { /* nothing to forget */ }
}
