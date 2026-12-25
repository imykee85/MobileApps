// The phone's Canvas editor: the website's own CanvasView, bundled for the app's web view (see scripts/build-canvas.mjs). Same-origin requests carry the app's sign-in token.
import { given, post } from "./web-boot";
import "./web-swipe";
import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import CanvasView from "@/components/canvas/CanvasView";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { loadCanvasDoc, restoreCanvas, type CanvasDoc, type CanvasMeta } from "@/lib/canvas-store";
import "@/components/app-theme.css";
import interUrl from "@/app/fonts/Inter-latin.woff2";
declare module "*.woff2";

type Ecl = { theme: string; project: string; canvas: string; atlas?: boolean };
const E = given<Ecl>();
document.documentElement.dataset.appTheme = E.theme === "light" ? "light" : "dark";
// the web's preview-mode helpers read the open project from the browser
try { localStorage.setItem("eclipse-project", JSON.stringify({ id: E.project, name: "" })); } catch {}

// Full screen: the app covers the whole phone (its header and tab bar too) when the editor goes full screen, so tell the app when the editor's full-screen state changes.
{ let lastFull = false; const check = () => { const on = !!document.querySelector(".cv-wrap.is-full"); if (on !== lastFull) { lastFull = on; post({ k: "full", on }); } }; new MutationObserver(check).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"], childList: true }); }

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
// Text sizes: the dashboard's (scripts/build-canvas.mjs raises the website's small ones); the few fixed ones below match.
const st = document.createElement("style");
st.textContent = `@font-face{font-family:"Inter";font-weight:100 900;font-style:normal;src:url(${interUrl}) format("woff2")}html,body,button,input,textarea,select{font-family:"Inter",-apple-system,system-ui,sans-serif!important}` + ".cv-wrap :has(> .cv-chip){flex-wrap:wrap!important;row-gap:6px}.cv-blank{width:min(340px,calc(100% - 32px))!important;max-width:calc(100% - 32px)!important;box-sizing:border-box!important;white-space:normal!important;overflow-wrap:anywhere}.cv-blank div{flex-wrap:wrap!important} .cv-chip{height:auto!important;min-height:36px;flex-shrink:0} .cv-chip.cv-sel select{min-height:34px} .cv-wrap *:not(textarea):not(.cv-disp-text):not(svg):not(svg *){white-space:normal!important;overflow-wrap:anywhere;max-width:100%}.cv-wrap button,.cv-wrap .cv-chip{white-space:nowrap!important}.cv-blank p{font-size:14.65px!important;line-height:1.45}.cv-blank b{font-size:17.31px!important}.cv-wrap .cv-chip.cv-chip *{white-space:nowrap!important;max-width:none!important}.cv-set b{font-size:15.98px!important}.cv-set small{font-size:14.65px!important;line-height:1.4} .cv-wrap [role=dialog] *:not(svg):not(svg *),[role=dialog] *:not(svg):not(svg *){white-space:normal!important;overflow-wrap:anywhere} .cv-wrap .cv-blank,.cv-wrap .cv-blank p,.cv-wrap .cv-blank b{white-space:normal!important;overflow-wrap:anywhere;max-width:100%} .cv-wrap textarea::placeholder{white-space:pre-wrap}.cv-port-label{display:none!important}.cv-wrap :is(input,textarea){-webkit-user-select:text!important;user-select:text!important}.rp-item img{overflow:hidden;color:transparent}.rp-dialog .lib-roles button.is-active{background:var(--a-active)}.rp-dialog .ws-add{height:44px;border:0;border-radius:999px;background:var(--accent,#c00707);color:var(--on-accent,#fff);font-size:16px;font-weight:600}.cv-wrap .cv-n-title.cv-n-title,.cv-wrap .cv-n-title.cv-n-title *:not(svg):not(svg *){white-space:nowrap!important;max-width:none!important} .cv-wrap :is(span,b,p,label,small,em,h1,h2,h3,button,a):not(.cv-chip *):not(.cv-go *){text-overflow:ellipsis}";
document.head.appendChild(st);
createRoot(document.getElementById("root")!).render(<Editor />);
