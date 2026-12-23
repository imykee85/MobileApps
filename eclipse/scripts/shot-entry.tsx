// The phone's ShotMap page: the website's own ShotStudio, bundled for the app's web view (see scripts/build-shot.mjs). Same-origin requests carry the app's sign-in token.
import { createRoot } from "react-dom/client";
import ShotStudio from "@/components/shot/studio/ShotStudio";
import { putModel } from "@/lib/shot/world-store";
import "@/components/app-theme.css";
import "@/components/create/create.css";
// @ts-expect-error bundled as a data address by the build
import CAMERA_GLB from "@/../public/shot-models/camera.glb";

type Ecl = { token: string; theme: string; project: string | null; model: string | null; modelName: string | null; modelB64?: string | null };
const E = ((window as unknown as { __ECL?: Ecl }).__ECL ?? {}) as Ecl;
const post = (m: unknown) => (window as unknown as { ReactNativeWebView?: { postMessage: (s: string) => void } }).ReactNativeWebView?.postMessage(JSON.stringify(m));
document.documentElement.dataset.appTheme = E.theme === "light" ? "light" : "dark";

const sameOrigin = (u: string) => u.startsWith("/") || u.startsWith(location.origin);
const orig = window.fetch.bind(window);
window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof Request ? input.url : String(input);
  if (!sameOrigin(url)) return orig(input, init);
  const h = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
  h.set("Authorization", `Bearer ${(window as unknown as { __ECL: Ecl }).__ECL.token}`);
  return orig(input, { ...init, headers: h });
};
// the DSLR camera model is carried inside the page, so it always shows
const fetchAuth = window.fetch;
window.fetch = (input: RequestInfo | URL, init?: RequestInit) => (String(input instanceof Request ? input.url : input).includes("/shot-models/camera.glb") ? orig(CAMERA_GLB as string) : fetchAuth(input, init));
const xo = XMLHttpRequest.prototype.open, xs = XMLHttpRequest.prototype.send;
XMLHttpRequest.prototype.open = function (this: XMLHttpRequest & { __u?: string }, m: string, u: string | URL, ...r: unknown[]) { this.__u = String(u); return (xo as (...a: unknown[]) => void).call(this, m, u, ...r); } as typeof xo;
XMLHttpRequest.prototype.send = function (this: XMLHttpRequest & { __u?: string }, b?: Document | XMLHttpRequestBodyInit | null) { if (this.__u && sameOrigin(this.__u)) this.setRequestHeader("Authorization", `Bearer ${(window as unknown as { __ECL: Ecl }).__ECL.token}`); return xs.call(this, b); };

// A web view cannot download: the browser-style download would open the file in place of the editor. The file goes to the app instead, which offers the share sheet.
async function save(href: string, name: string) {
  try {
    const r = await window.fetch(href);
    if (!r.ok) throw new Error();
    const blob = await r.blob();
    const data = await new Promise<string>((ok, no) => { const f = new FileReader(); f.onload = () => ok(String(f.result).split(",")[1] ?? ""); f.onerror = () => no(f.error); f.readAsDataURL(blob); });
    post({ k: "save", name: name || `eclipse.${blob.type.split("/")[1] || "bin"}`, data });
  } catch { post({ k: "saveFailed" }); }
}
const isDownload = (a: HTMLAnchorElement) => a.hasAttribute("download") || /[?&]download=1/.test(a.getAttribute("href") ?? "");
const click = HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) { if (isDownload(this)) void save(this.href, this.download); else click.call(this); };
document.addEventListener("click", (e) => { const a = (e.target as HTMLElement).closest?.("a"); if (a && isDownload(a)) { e.preventDefault(); void save(a.href, a.download); } }, true);

async function boot() {
  let addModel: { key: string; name: string } | undefined;
  if (E.modelB64) {
    // a 3D file opened from the device: the bytes come with the page
    try { const bin = atob(E.modelB64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); addModel = { key: await putModel(E.modelName ?? "Model", bytes.buffer), name: E.modelName ?? "Model" }; } catch { /* the scene opens without it */ }
  } else if (E.model) {
    try { const r = await fetch(`/api/design/3d/${E.model}/file`); if (r.ok) addModel = { key: await putModel(E.modelName ?? "Model", await r.arrayBuffer()), name: E.modelName ?? "Model" }; } catch { /* the scene opens without it */ }
  }
  createRoot(document.getElementById("root")!).render(<ShotStudio projectId={E.project} addModel={addModel} onUse={(u) => post({ k: "use", u })} onClose={() => post({ k: "close" })} />);
}
void boot();
