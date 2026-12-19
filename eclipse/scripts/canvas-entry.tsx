// The phone's Canvas editor: the website's own CanvasView, bundled for the app's web view (see scripts/build-canvas.mjs). Same-origin requests carry the app's sign-in token.
import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import CanvasView from "@/components/canvas/CanvasView";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { loadCanvasDoc, restoreCanvas, type CanvasDoc, type CanvasMeta } from "@/lib/canvas-store";
import "@/components/app-theme.css";
import interUrl from "@/app/fonts/Inter-latin.woff2";
declare module "*.woff2";

type Ecl = { token: string; theme: string; project: string; canvas: string; atlas?: boolean };
const E = ((window as unknown as { __ECL?: Ecl }).__ECL ?? {}) as Ecl;
const post = (m: unknown) => (window as unknown as { ReactNativeWebView?: { postMessage: (s: string) => void } }).ReactNativeWebView?.postMessage(JSON.stringify(m));
document.documentElement.dataset.appTheme = E.theme === "light" ? "light" : "dark";
// the web's preview-mode helpers read the open project from the browser
try { localStorage.setItem("eclipse-project", JSON.stringify({ id: E.project, name: "" })); } catch {}

// Full screen: the app covers the whole phone (its header and tab bar too) when the editor goes full screen, so tell the app when the editor's full-screen state changes.
{ let lastFull = false; const check = () => { const on = !!document.querySelector(".cv-wrap.is-full"); if (on !== lastFull) { lastFull = on; post({ k: "full", on }); } }; new MutationObserver(check).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"], childList: true }); }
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
  const back = () => post({ k: "close" });
  if (state === null) return <div className="cv-loading">Loading canvas...</div>;
  if (state === "missing") return <div className="cv-loading cv-lost"><p>This canvas could not be found. It may have been deleted for good.</p><button type="button" className="cv-btn" onClick={back}><ArrowLeft size={14} /> Back to your canvases</button></div>;
  // Opened while it sits in Recently deleted: offer to restore it rather than silently editing a deleted canvas (as the website does).
  if (state.meta.deletedAt) return (
    <div className="cv-loading cv-lost">
      <p>&ldquo;{state.meta.name}&rdquo; is in Recently deleted.</p>
      <div className="cv-lost-btns">
        <button type="button" className="cv-go" onClick={async () => { try { await restoreCanvas(E.project, E.canvas); setState({ ...state, meta: { ...state.meta, deletedAt: null } }); } catch {} }}><RotateCcw size={14} /> Restore it</button>
        <button type="button" className="cv-btn" onClick={back}><ArrowLeft size={14} /> Back to your canvases</button>
      </div>
    </div>
  );
  return <CanvasView projectId={E.project} canvasId={E.canvas} meta={state.meta} doc={state.doc} onBack={back} />;
}
// Apple's text sizes: the page is drawn at 570 px for a 428 pt screen (x0.75), so the website's 10 to 14 px labels would show at 8 to 10 pt. Every text is scaled up once
// (x1.3, never below 15 px = 11 pt, body text lands near 17 pt); inputs and menus follow. The size is kept on the element so it is only changed once.
const st = document.createElement("style");
st.textContent = `@font-face{font-family:"Inter";font-weight:100 900;font-style:normal;src:url(${interUrl}) format("woff2")}html,body,button,input,textarea,select{font-family:"Inter",-apple-system,system-ui,sans-serif!important}` + ".cv-wrap :has(> .cv-chip){flex-wrap:wrap!important;row-gap:6px}.cv-blank{width:min(340px,calc(100% - 32px))!important;max-width:calc(100% - 32px)!important;box-sizing:border-box!important;white-space:normal!important;overflow-wrap:anywhere}.cv-blank div{flex-wrap:wrap!important} .cv-chip{height:auto!important;min-height:36px;flex-shrink:0} .cv-chip.cv-sel select{min-height:34px} .cv-wrap *:not(textarea):not(.cv-disp-text):not(svg):not(svg *){white-space:nowrap!important} .cv-wrap [role=dialog] *:not(svg):not(svg *),[role=dialog] *:not(svg):not(svg *){white-space:normal!important;overflow-wrap:anywhere} .cv-wrap .cv-blank,.cv-wrap .cv-blank p,.cv-wrap .cv-blank b{white-space:normal!important;overflow-wrap:anywhere;max-width:100%} .cv-wrap textarea::placeholder{white-space:nowrap;overflow:hidden;text-overflow:ellipsis} .cv-wrap :is(span,b,p,label,small,em,h1,h2,h3,button,a):not(.cv-chip *):not(.cv-go *){text-overflow:ellipsis}";
document.head.appendChild(st);
const SKIP = "svg, svg *, .react-flow__minimap, .react-flow__attribution";
function enlarge(root: ParentNode) {
  const els = root instanceof Element ? [root, ...Array.from(root.querySelectorAll("*"))] : Array.from(root.querySelectorAll("*"));
  // measure everything first, then change it, so a child that inherits its size is not scaled twice
  const todo: [HTMLElement, number][] = [];
  for (const el of els as HTMLElement[]) {
    if (!el.style || el.dataset.ap || el.matches?.(SKIP)) continue;
    const tag = el.tagName;
    const direct = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON" || Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent ?? "").trim());
    if (!direct) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    if (fs) todo.push([el, fs]);
  }
  for (const [el, fs] of todo) { el.dataset.ap = "1"; el.style.setProperty("font-size", `${Math.max(15, Math.round(fs * 1.3 * 10) / 10)}px`, "important"); }
}
let queued = false;
const pending = new Set<Node>();
new MutationObserver((ms) => {
  for (const m of ms) m.addedNodes.forEach((n) => { if (n.nodeType === 1) pending.add(n); });
  if (queued || !pending.size) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; const list = Array.from(pending); pending.clear(); list.forEach((n) => enlarge(n as Element)); });
}).observe(document.documentElement, { childList: true, subtree: true });

createRoot(document.getElementById("root")!).render(<Editor />);
