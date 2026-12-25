// A web view cannot download: a browser-style download would open the file in place of the screen. Every download the website's code starts is handed to the app
// instead (src/lib/save.ts). Import this first in a bundled screen.
const post = (m: unknown) => (window as unknown as { ReactNativeWebView?: { postMessage: (s: string) => void } }).ReactNativeWebView?.postMessage(JSON.stringify(m));
const blobs = new Map<string, Blob>(); // the screens revoke their links right after clicking, so the bytes are kept here
const make = URL.createObjectURL.bind(URL);
URL.createObjectURL = (o: Blob | MediaSource) => { const u = make(o); if (o instanceof Blob) blobs.set(u, o); return u; };

function hand(a: HTMLAnchorElement) {
  const href = a.href, name = a.download;
  const blob = blobs.get(href);
  if (!blob && !href.startsWith("data:")) { post({ k: "saveUrl", url: href, name }); return; }
  const done = (dataUrl: string) => post({ k: "save", name: name || `eclipse.${(blob?.type ?? dataUrl.slice(5, dataUrl.indexOf(";"))).split("/")[1] || "bin"}`, data: dataUrl.slice(dataUrl.indexOf(",") + 1) });
  if (!blob) { done(href); return; }
  const r = new FileReader(); r.onload = () => done(String(r.result)); r.onerror = () => post({ k: "saveFailed" }); r.readAsDataURL(blob);
}
const isDownload = (a: HTMLAnchorElement) => a.hasAttribute("download") || /[?&]download=1/.test(a.getAttribute("href") ?? "");
const click = HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) { if (isDownload(this)) hand(this); else click.call(this); };
document.addEventListener("click", (e) => { const a = (e.target as HTMLElement).closest?.("a"); if (a && isDownload(a)) { e.preventDefault(); hand(a); } }, true);
export {};
