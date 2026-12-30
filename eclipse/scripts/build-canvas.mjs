// Bundles the website's the Canvas editor (src/components/shot/studio) into src/generated/canvas-page.ts, so the app can run the same code in a web view.
// Needs the website's source: WEB_REPO=/path/to/CosmosLabs-Eclipse-Studio node scripts/build-shot.mjs (default below). Re-run it when the website's the Canvas changes.
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const WEB0 = process.env.WEB_REPO ?? "/home/user/CosmosLabs-Eclipse-Studio";
const { build } = await import(pathToFileURL(resolve(WEB0, "node_modules/esbuild/lib/main.js")).href);
const WEB = process.env.WEB_REPO ?? "/home/user/CosmosLabs-Eclipse-Studio";
const stubs = {
  "next/link": `import * as React from "react"; export default function Link({ href, children, ...r }: any) { return <a href={typeof href === "string" ? href : "#"} {...r}>{children}</a>; }`,
  "next/navigation": `export const useRouter = () => ({ push() {}, replace() {}, back() {}, refresh() {}, prefetch() {} }); export const useSearchParams = () => new URLSearchParams(location.search); export const usePathname = () => location.pathname;`,
  "next/image": `import * as React from "react"; export default function Image(p: any) { return <img src={p.src} alt={p.alt} />; }`,
};
const stub = (code) => ({ contents: code, loader: "tsx", resolveDir: WEB });
const plug = { name: "stubs", setup(b) {
  b.onResolve({ filter: /^next\// }, (a) => ({ path: a.path, namespace: "stub" }));
  b.onLoad({ filter: /.*/, namespace: "stub" }, (a) => stub(stubs[a.path] ?? "export default {}"));
  b.onResolve({ filter: /@\/lib\/agent-chat$/ }, () => ({ path: "agent-chat", namespace: "stub2" }));
  b.onLoad({ filter: /.*/, namespace: "stub2" }, () => stub(`
    // Atlas on the phone is the app's own panel; this bridge hands it what the editor reports and applies what it proposes.
    const post = (m: unknown) => (window as any).ReactNativeWebView?.postMessage(JSON.stringify(m));
    let host: any = null, timer: any = null;
    const send = () => { if (!host) return; try { const c = host.context(); post({ k: "ctx", ctx: { prompt: c.prompt || "", settings: c.settings || [], message: c.message, screen: c.sceneOutline ? String(c.sceneOutline).split("\\n") : (c.screen || []), tools: c.tools || [] }, options: host.controls ? host.controls.options() : [] }); } catch {} };
    (window as any).__aSetPrompt = (t: string) => host && host.setPrompt(t);
    (window as any).__aApply = (id: string, patch: any) => { try { const r = host && host.controls ? host.controls.apply(patch) : { set: [], refused: ["Nothing to set here."] }; post({ k: "ares", id, r }); } catch { post({ k: "ares", id, r: { set: [], refused: ["That did not work."] } }); } };
    (window as any).__aRun = async (id: string, tool: string, params: any) => { let why = "That tool isn't on this screen."; try { if (host && host.runTool) why = await host.runTool(tool, params || {}); } catch { why = "That did not work."; } post({ k: "tres", id, why: why || "" }); };
    export const useAgentHost = (h: any) => { host = h; if (!timer) { timer = setInterval(send, 900); send(); } };
    export default {};`));
  b.onResolve({ filter: /create\/AgentWidget$/ }, () => ({ path: "agentwidget", namespace: "stub4" }));
  b.onResolve({ filter: /create\/AgentMenu$/ }, () => ({ path: "agentmenu", namespace: "stub5" }));
  // Tapping Atlas on a node opens the app's own panel, where the agent is chosen.
  b.onLoad({ filter: /.*/, namespace: "stub5" }, () => stub(`
    import { useEffect } from "react";
    export default function AgentMenu({ onClose }: { onClose: () => void }) { useEffect(() => { (window as any).ReactNativeWebView?.postMessage(JSON.stringify({ k: "atlas", on: true })); onClose(); }, []); return null; }`));
  // Who writes in a Previs node: his switch there is kept on its own, because the app's Atlas switch here only means that his panel is open.
  b.onResolve({ filter: /lib\/use-agent$/ }, (a) => (a.importer.includes("use-previs-agent") ? { path: "previswriter", namespace: "stub6" } : { path: "useagent", namespace: "stub4" }));
  b.onLoad({ filter: /.*/, namespace: "stub6" }, () => stub(`
    import { useEffect, useState } from "react";
    const KEY = "eclipse-previs-atlas-on", EV = "eclipse-previs-atlas";
    const read = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
    export function useAgent() {
      const [on, set] = useState(read);
      useEffect(() => { const f = () => set(read()); window.addEventListener(EV, f); return () => window.removeEventListener(EV, f); }, []);
      return { agent: "Atlas" as string | null, on, active: on, setAgent: (_n: string | null) => {}, setOn: (v: boolean) => { try { localStorage.setItem(KEY, v ? "1" : "0"); } catch {} window.dispatchEvent(new Event(EV)); } };
    }`));
  b.onLoad({ filter: /.*/, namespace: "stub4" }, (a) => stub(a.path === "useagent" ? `
    import { useEffect, useState } from "react";
    // Atlas on the phone is the app's own panel: the switch on a node posts to the app, which opens it.
    export const AGENT_ON_KEY = "eclipse-agent-on";
    export const takeCue = () => null;
    export const CUE_EVENT = "eclipse-agent-cue";
    export function useAgent() {
      const [on, setOn] = useState(!!(window as any).__ECL?.atlas);
      useEffect(() => { const h = (e: any) => setOn(!!e.detail); window.addEventListener("eclipse-atlas", h); return () => window.removeEventListener("eclipse-atlas", h); }, []);
      const post = (m: unknown) => (window as any).ReactNativeWebView?.postMessage(JSON.stringify(m));
      return { agent: "Atlas" as string | null, on, active: on, setAgent: (_n: string | null) => { post({ k: "atlas", on: true }); }, setOn: (v: boolean) => post({ k: "atlas", on: v }) };
    }` : `export default function Nothing() { return null; }`));
  b.onResolve({ filter: /design\/AtlasChip$/ }, () => ({ path: "atlaschip", namespace: "stub3" }));
  b.onLoad({ filter: /.*/, namespace: "stub3" }, () => stub(`
    import { useEffect, useState } from "react";
    import AgentIcon from "@/components/AgentIcon";
    export default function AtlasChip() {
      const [on, setOn] = useState(!!(window as any).__ECL?.atlas);
      useEffect(() => { const h = (e: any) => setOn(!!e.detail); window.addEventListener("eclipse-atlas", h); return () => window.removeEventListener("eclipse-atlas", h); }, []);
      const toggle = () => (window as any).ReactNativeWebView?.postMessage(JSON.stringify({ k: "atlas", on: !on }));
      return (<div className="cr-grp"><button type="button" className="cr-chip" onClick={() => (window as any).ReactNativeWebView?.postMessage(JSON.stringify({ k: "atlas", on: true }))}><AgentIcon size={14} /> <span className="cr-aname">Atlas</span></button><button type="button" role="switch" aria-checked={on} aria-label="Let Atlas help in the Canvas" className={\`cr-switch \${on ? "is-on" : ""}\`} onClick={toggle}><i /></button></div>);
    }`));
} };
const r = await build({
  entryPoints: [resolve(here, "canvas-entry.tsx")], bundle: true, write: false, outdir: "out", format: "iife", minify: true, jsx: "automatic", target: "es2020",
  alias: { "@": resolve(WEB, "src"), react: resolve(WEB, "node_modules/react"), "react-dom": resolve(WEB, "node_modules/react-dom"), three: resolve(WEB, "node_modules/three") }, nodePaths: [resolve(WEB, "node_modules")], plugins: [plug], logLevel: "error",
  loader: { ".woff2": "dataurl", ".png": "dataurl", ".svg": "dataurl", ".glb": "dataurl" },
  banner: { js: "var process={env:{NODE_ENV:\"production\"},versions:{},browser:true};" },
  define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_SITE_URL": '""', "process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY": '"pk_live_app"' },
});
let js = "", css = "";
for (const f of r.outputFiles) { if (f.path.endsWith(".js")) js = f.text; else if (f.path.endsWith(".css")) css = f.text; }
// Text the same size as the app's dashboard (src/components/AppText.tsx): Apple's 11 and 12 pt, written as CSS of the 570 px page.
const PT = 570 / 428;
css = css.replace(/font-size:\s*([\d.]+)px/g, (m, n) => (Number(n) <= 12.5 ? `font-size:${(11 * PT).toFixed(2)}px` : Number(n) <= 14 ? `font-size:${(12 * PT).toFixed(2)}px` : m));
css += `.cv-wrap .react-flow__node .cv-n{width:300px}`;
css += `.cv-bar .bx-chip,.bx-pop small,.bx-head,.cv-sent{font-size:${(11 * PT).toFixed(2)}px}`; // one width for every node, wide enough for the bigger text
const body = "// GENERATED by scripts/build-shot.mjs from the website's the Canvas code. Do not edit.\nexport const CANVAS_JS = " + JSON.stringify(js.replace(/<\/script/gi, "<\\/script")) + ";\nexport const CANVAS_CSS = " + JSON.stringify(css) + ";\n";
writeFileSync(resolve(here, "../src/generated/canvas-page.ts"), body);
console.log("canvas-page.ts", Math.round(body.length / 1024), "KB");
