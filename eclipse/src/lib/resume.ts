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
// Words carried into a prompt box once (from Treatment, Atlas or a link) are not part of the screen: opening it again with them would replace what the person has typed since.
const CARRIED = new Set(["start", "attach", "handoff", "prompt"]);
/** The address of a screen with its options. One that is too long to keep is kept without them. */
export function routeOf(path: string, params: Record<string, string | string[] | undefined>): string {
  const q = Object.entries(params).filter(([k, v]) => typeof v === "string" && !CARRIED.has(k)).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v as string)}`).join("&");
  return q && path.length + q.length < 500 ? `${path}?${q}` : path;
}
export async function saveRoute(href: string): Promise<void> {
  try { await SecureStore.setItemAsync(KEY, href); } catch { /* not saved: the app still opens normally */ }
}
export async function readRoute(): Promise<string | null> {
  try { return (await SecureStore.getItemAsync(KEY)) ?? null; } catch { return null; }
}
export async function forgetRoute(): Promise<void> {
  try { await SecureStore.deleteItemAsync(KEY); } catch { /* nothing to forget */ }
}
