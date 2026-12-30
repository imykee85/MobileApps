// Where the Eclipse server lives. Set EXPO_PUBLIC_API_URL in .env to point at a preview deployment; the default is the live site.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || "https://eclipse.cosmoslabsai.com").replace(/\/$/, "");
export const CLERK_KEY = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY || "";
// RevenueCat public SDK key for the Eclipse app (it is meant to ship inside the app).
export const REVENUECAT_IOS_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY || "appl_GowbsRANvnbKufjKQqGTulMBNzl";

/** True only for an address on our own server. The sign-in token goes nowhere else: a look-alike such as `https://our-host.evil.com` or `https://our-host@evil.com` is refused. */
export const isServerUrl = (url: string): boolean => url === API_URL || ["/", "?", "#"].some((c) => url.startsWith(API_URL + c));

/** The full address of a path on our server. A path that would leave the server or climb out of its folder (an id taken from a link, for example) is refused. */
export function serverUrl(path: string): string {
  const folder = path.split(/[?#]/)[0];
  if (!/^\/(?!\/)/.test(folder) || folder.includes("\\") || folder.split("/").some((part) => /^(\.|%2e){1,2}$/i.test(part))) throw new Error("That address is not valid.");
  return `${API_URL}${path}`;
}
