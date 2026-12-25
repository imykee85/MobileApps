// Pages the app shows from its own bundled scripts (src/generated): how they are built and what they may do. The component that shows them is src/components/WebPage.tsx.
import { Linking } from "react-native";
import { API_URL, isServerUrl } from "@/lib/config";

/** A value written into a page's <script>. Everything that could end the script or start a tag is escaped, so a person's own text can never run as code. */
export const scriptJson = (value: unknown): string => JSON.stringify(value ?? null).replace(/[<>&\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);

// The app's light fills are white, not the website's beige.
const LIGHT_FILLS = `html[data-app-theme="light"],html[data-app-theme="light"] .a-theme{--a-input:#fff!important;--a-hover:#fff!important;--a-active:#ebebeb!important;--a-disabled:#dcdcdc!important;--a-sel:#ebebeb!important}html[data-app-theme="light"] .ss-view{background:#f1ede7}`; // behind the 3D view stays as it was

/** The source of a page made from a bundled script (src/generated). `data` is what the script reads as its own settings (scripts/web-boot.ts). */
export function bundledPage(o: { js: string; css?: string; data?: { theme?: string; accent?: string } & Record<string, unknown>; /** the page's layout width; the phone's own when left out */ width?: number }) {
  const viewport = o.width ? `width=${o.width},user-scalable=no` : "width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no";
  const theme = o.data?.theme ? ` data-app-theme="${o.data.theme === "light" ? "light" : "dark"}" data-accent="${String(o.data.accent ?? "red").replace(/[^\w-]/g, "")}"` : "";
  return {
    html: `<!doctype html><html${theme}><head><meta name="viewport" content="${viewport}"><style>${o.css ?? ""}${LIGHT_FILLS}</style></head><body><div id="root" class="a-theme"></div><script>window.__ECL=${scriptJson(o.data ?? {})}</script><script>${o.js}</script></body></html>`,
    baseUrl: API_URL,
  };
}
/** Added after the website's own styles in the editors that fill the screen. */
export const EDITOR_BASE_CSS = `html{-webkit-text-size-adjust:100%;text-size-adjust:100%}*{box-sizing:border-box}html,body{margin:0;height:100%;color:var(--a-fg,#fff);font-family:-apple-system,BlinkMacSystemFont,"Inter",system-ui,sans-serif}`;

type LoadRequest = { url: string; isTopFrame?: boolean; navigationType?: string };
/** These pages hold the person's sign-in, so they never go anywhere: a link that is tapped opens in the browser, and everything else is refused. */
export function staysHere({ url, isTopFrame, navigationType }: LoadRequest): boolean {
  const tapped = navigationType === "click";
  if (/^(about|blob|data):/i.test(url)) return !tapped || isTopFrame === false;
  if (isTopFrame === false) return isServerUrl(url);
  if (!tapped && url.replace(/\/?(#.*)?$/, "") === API_URL) return true; // the page itself, as it loads
  if (tapped && /^(https:\/\/|mailto:)/i.test(url)) Linking.openURL(url).catch(() => {});
  return false;
}
