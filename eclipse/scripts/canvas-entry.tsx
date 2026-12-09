// The phone's Canvas editor: the website's own CanvasView, bundled for the app's web view (see scripts/build-canvas.mjs). Same-origin requests carry the app's sign-in token.
import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import CanvasView from "@/components/canvas/CanvasView";
import { loadCanvasDoc, type CanvasDoc, type CanvasMeta } from "@/lib/canvas-store";
import "@/components/app-theme.css";

type Ecl = { token: string; theme: string; project: string; canvas: string; atlas?: boolean };
const E = ((window as unknown as { __ECL?: Ecl }).__ECL ?? {}) as Ecl;
const post = (m: unknown) => (window as unknown as { ReactNativeWebView?: { postMessage: (s: string) => void } }).ReactNativeWebView?.postMessage(JSON.stringify(m));
document.documentElement.dataset.appTheme = E.theme === "light" ? "light" : "dark";
// the web's preview-mode helpers read the open project from the browser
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

function Editor() {
  const [state, setState] = useState<{ meta: CanvasMeta; doc: CanvasDoc } | "missing" | null>(null);
  useEffect(() => { loadCanvasDoc(E.project, E.canvas).then((r) => setState(r ?? "missing")).catch(() => setState("missing")); }, []);
  if (state === null) return <div className="cv-loading">Loading canvas...</div>;
  if (state === "missing" || state.meta.deletedAt) return <div className="cv-loading cv-lost"><p>This canvas could not be found. It may have been deleted.</p><button type="button" className="cv-btn" onClick={() => post({ k: "close" })}>Back to your canvases</button></div>;
  return <CanvasView projectId={E.project} canvasId={E.canvas} meta={state.meta} doc={state.doc} onBack={() => post({ k: "close" })} />;
}
createRoot(document.getElementById("root")!).render(<Editor />);
