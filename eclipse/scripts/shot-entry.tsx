// The phone's ShotMap page: the website's own ShotStudio, bundled for the app's web view (see scripts/build-shot.mjs). Same-origin requests carry the app's sign-in token.
import "./web-save";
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

async function boot() {
  let addModel: { key: string; name: string } | undefined;
  if (E.modelB64) {
    // a 3D file opened from the device: the bytes come with the page
    try { const bin = atob(E.modelB64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); addModel = { key: await putModel(E.modelName ?? "Model", bytes.buffer), name: E.modelName ?? "Model" }; } catch { /* the scene opens without it */ }
  } else if (E.model) {
    try { const r = await fetch(`/api/design/3d/${E.model}/file?view=1`); if (r.ok) addModel = { key: await putModel(E.modelName ?? "Model", await r.arrayBuffer()), name: E.modelName ?? "Model" }; } catch { /* the scene opens without it */ }
  }
  createRoot(document.getElementById("root")!).render(<ShotStudio projectId={E.project} addModel={addModel} onUse={(u) => post({ k: "use", u })} onClose={() => post({ k: "close" })} />);
}
void boot();
