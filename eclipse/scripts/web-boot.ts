// First thing every bundled page of the app runs: the bridge to the app, the sign-in on calls to our own server, saving through the app, and a clean store for each person.
import "./web-save";

type Boot = { token: string; user?: string };
const boot = () => (window as unknown as { __ECL?: Boot }).__ECL;

/** What the app gave this page (see WebPage.tsx in the app). */
export const given = <T,>() => (boot() ?? {}) as T;
export const post = (m: unknown) => (window as unknown as { ReactNativeWebView?: { postMessage: (s: string) => void } }).ReactNativeWebView?.postMessage(JSON.stringify(m));

// What a page keeps on the phone belongs to one person: another account on the same phone starts empty.
const OWNER = "eclipse-app-user";
try {
  const user = boot()?.user, before = localStorage.getItem(OWNER);
  if (user && before && before !== user) { localStorage.clear(); indexedDB.deleteDatabase("eclipse-shot-models"); }
  if (user) localStorage.setItem(OWNER, user);
} catch { /* storage is off: nothing was kept */ }

// The sign-in goes with calls to our own server only. The address is compared as a parsed origin, never by its first letters.
const ours = (u: string) => { try { return new URL(u, location.href).origin === location.origin; } catch { return false; } };
const bearer = () => `Bearer ${boot()?.token ?? ""}`;
const plainFetch = window.fetch.bind(window);
window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
  const url = input instanceof Request ? input.url : String(input);
  if (!ours(url)) return plainFetch(input, init);
  const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
  headers.set("Authorization", bearer());
  return plainFetch(input, { ...init, headers });
};
type Xhr = XMLHttpRequest & { __ours?: boolean };
const open = XMLHttpRequest.prototype.open, send = XMLHttpRequest.prototype.send;
XMLHttpRequest.prototype.open = function (this: Xhr, method: string, url: string | URL, ...rest: unknown[]) { this.__ours = ours(String(url)); return (open as (...a: unknown[]) => void).call(this, method, url, ...rest); } as typeof open;
XMLHttpRequest.prototype.send = function (this: Xhr, body?: Document | XMLHttpRequestBodyInit | null) { if (this.__ours) this.setRequestHeader("Authorization", bearer()); return send.call(this, body); };

// A picture, clip or sound tag asks for its file without the sign-in, so our own addresses were refused and showed as broken. The file is fetched here with the sign-in and the tag is given the copy.
const copies = new Map<string, Promise<string>>();
const copyOf = (path: string) => {
  let c = copies.get(path);
  if (!c) {
    c = window.fetch(path).then(async (r) => { if (!r.ok) throw new Error(String(r.status)); return URL.createObjectURL(await r.blob()); });
    copies.set(path, c);
    c.catch(() => { copies.delete(path); }); // asked again the next time it is shown
  }
  return c;
};
const wants = new WeakMap<Element, string>();
const needsCopy = (u: unknown): u is string => { if (typeof u !== "string" || !u || /^(blob|data):/.test(u) || !ours(u)) return false; return new URL(u, location.href).pathname.startsWith("/api/"); };
const plainSet = Element.prototype.setAttribute;
function give(el: Element, url: string) {
  wants.set(el, url);
  const [path, part] = url.split("#");
  copyOf(path).then((u) => { if (wants.get(el) === url) plainSet.call(el, "src", part ? `${u}#${part}` : u); }, () => { if (wants.get(el) === url) el.dispatchEvent(new Event("error")); });
}
for (const C of [HTMLImageElement, HTMLMediaElement, HTMLSourceElement]) {
  C.prototype.setAttribute = function (this: Element, name: string, value: string) { if (name.toLowerCase() === "src") { if (needsCopy(value)) { give(this, value); return; } wants.delete(this); } plainSet.call(this, name, value); };
  const src = Object.getOwnPropertyDescriptor(C.prototype, "src")!;
  Object.defineProperty(C.prototype, "src", { ...src, set(this: Element, value: string) { if (needsCopy(value)) { give(this, value); return; } wants.delete(this); src.set!.call(this, value); } });
}
