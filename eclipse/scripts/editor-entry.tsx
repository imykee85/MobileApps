// The phone's video editor: the website's own VideoEditor, bundled for the app's web view (see scripts/build-editor.mjs). Same-origin requests carry the app's sign-in token.
import "./web-save";
import { createRoot } from "react-dom/client";
import VideoEditor from "@/components/generate/VideoEditor";
import "@/components/app-theme.css";
import "@/components/create/create.css";
import "@/components/workspace/workspace.css";

type Ecl = { token: string; theme: string; project: string; video: { id: string; fileName?: string | null; durationSec?: number | null; aspectRatio?: string | null } };
const E = ((window as unknown as { __ECL?: Ecl }).__ECL ?? {}) as Ecl;
const post = (m: unknown) => (window as unknown as { ReactNativeWebView?: { postMessage: (s: string) => void } }).ReactNativeWebView?.postMessage(JSON.stringify(m));
document.documentElement.dataset.appTheme = E.theme === "light" ? "light" : "dark";
try { localStorage.setItem("eclipse-project", JSON.stringify({ id: E.project, name: "" })); } catch {}

const sameOrigin = (u: string) => u.startsWith("/") || u.startsWith(location.origin);
const orig = window.fetch.bind(window);
window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof Request ? input.url : String(input);
  if (!sameOrigin(url)) return orig(input, init);
  const h = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
  h.set("Authorization", `Bearer ${(window as unknown as { __ECL: Ecl }).__ECL.token}`);
  return orig(input, { ...init, headers: h });
};
const xo = XMLHttpRequest.prototype.open, xs = XMLHttpRequest.prototype.send;
XMLHttpRequest.prototype.open = function (this: XMLHttpRequest & { __u?: string }, m: string, u: string | URL, ...r: unknown[]) { this.__u = String(u); return (xo as (...a: unknown[]) => void).call(this, m, u, ...r); } as typeof xo;
XMLHttpRequest.prototype.send = function (this: XMLHttpRequest & { __u?: string }, b?: Document | XMLHttpRequestBodyInit | null) { if (this.__u && sameOrigin(this.__u)) this.setRequestHeader("Authorization", `Bearer ${(window as unknown as { __ECL: Ecl }).__ECL.token}`); return xs.call(this, b); };

createRoot(document.getElementById("root")!).render(<VideoEditor video={E.video} projectId={E.project} onClose={() => post({ k: "close" })} onSaved={(id) => post({ k: "saved", id })} />);
