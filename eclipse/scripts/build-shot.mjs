// Bundles the website's ShotMap editor (src/components/shot/studio) into src/generated/shot-page.ts, so the app can run the same code in a web view.
// Needs the website's source: WEB_REPO=/path/to/CosmosLabs-Eclipse-Studio node scripts/build-shot.mjs (default below). Re-run it when the website's ShotMap changes.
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
  // Previs is the app's own screen (src/components/PrevisScreen.tsx): its card on ShotMap's start page opens that.
  b.onResolve({ filter: /code\/CodeStudio$/ }, () => ({ path: "previs", namespace: "stub4" }));
  b.onLoad({ filter: /.*/, namespace: "stub4" }, () => stub(`
    import { useEffect } from "react";
    export default function Previs({ onBack }: any) { useEffect(() => { (window as any).ReactNativeWebView?.postMessage(JSON.stringify({ k: "previs" })); onBack(); }, []); return null; }`));
  b.onResolve({ filter: /design\/AtlasChip$/ }, () => ({ path: "atlaschip", namespace: "stub3" }));
  b.onLoad({ filter: /.*/, namespace: "stub3" }, () => stub(`
    import { useEffect, useState } from "react";
    import AgentIcon from "@/components/AgentIcon";
    export default function AtlasChip() {
      const [on, setOn] = useState(!!(window as any).__ECL?.atlas);
      useEffect(() => { const h = (e: any) => setOn(!!e.detail); window.addEventListener("eclipse-atlas", h); return () => window.removeEventListener("eclipse-atlas", h); }, []);
      const toggle = () => (window as any).ReactNativeWebView?.postMessage(JSON.stringify({ k: "atlas", on: !on }));
      return (<div className="cr-grp"><button type="button" className="cr-chip" onClick={() => (window as any).ReactNativeWebView?.postMessage(JSON.stringify({ k: "atlas", on: true }))}><AgentIcon size={14} /> <span className="cr-aname">Atlas</span></button><button type="button" role="switch" aria-checked={on} aria-label="Let Atlas help in ShotMap" className={\`cr-switch \${on ? "is-on" : ""}\`} onClick={toggle}><i /></button></div>);
    }`));
} };
const r = await build({
  entryPoints: [resolve(here, "shot-entry.tsx")], bundle: true, write: false, outdir: "out", format: "iife", minify: true, jsx: "automatic", target: "es2020",
  alias: { "@": resolve(WEB, "src"), react: resolve(WEB, "node_modules/react"), "react-dom": resolve(WEB, "node_modules/react-dom"), three: resolve(WEB, "node_modules/three") }, nodePaths: [resolve(WEB, "node_modules")], plugins: [plug], logLevel: "error",
  loader: { ".woff2": "dataurl", ".png": "dataurl", ".svg": "dataurl", ".glb": "dataurl" },
  banner: { js: "var process={env:{NODE_ENV:\"production\"},versions:{},browser:true};" },
  define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_SITE_URL": '""' },
});
let js = "", css = "";
for (const f of r.outputFiles) { if (f.path.endsWith(".js")) js = f.text; else if (f.path.endsWith(".css")) css = f.text; }
// Text the same size as the app's dashboard (src/components/AppText.tsx): Apple's 11, 12 and 13 pt, written as CSS of the 570 px page.
const PT = 570 / 428;
const bigger = (n) => (n <= 12.5 ? 11 * PT : n <= 14 ? 12 * PT : n);
css = css.replace(/font-size:\s*([\d.]+)px/g, (_, n) => `font-size:${+bigger(Number(n)).toFixed(2)}px`);
css += `.ss-start-top b,.ss-top b{font-size:${(13 * PT).toFixed(2)}px}`; // screen titles, like "Dashboard"
// With the bigger text, tighter spacing keeps "Add keyframe" and redo on one line and the scene's name in view.
css += `.ss-tl-left{gap:4px}.ss-add a.ss-wide{color:inherit;text-decoration:none}.ss-tl-left .ss-pill{padding:0 7px;gap:3px}.ss-tl-left .ss-kind button{padding:5px 7px}.ss-tl-left .ss-toggle{gap:3px}.ss-tl-bar{padding-left:6px;padding-right:6px}`;
css += `.ss-top{gap:4px;padding-left:4px;padding-right:4px}.ss-top .ss-modes button{padding-left:7px;padding-right:7px}.ss-top .ss-use{padding-left:9px;padding-right:9px}.ss-top .ss-crumb b{max-width:none}.ss-top .ss-crumb{gap:2px}`;
css += `.ss-moves-top{flex-wrap:nowrap;justify-content:space-between;gap:3px;padding-left:12px;padding-right:12px}.ss-moves-top .ss-kind button{padding:5px 7px}.ss-moves-top .ss-icon{width:24px;min-width:24px}.ss-moves-top .ss-dur{padding:0 7px}.ss-moves-top .ss-select.is-small{padding:0 4px}.ss-moves-top .cr-grp{gap:2px}.ss-moves-top .cr-grp .cr-chip{padding:0 4px;gap:3px}`;
const body = "// GENERATED by scripts/build-shot.mjs from the website's ShotMap code. Do not edit.\nexport const SHOT_JS = " + JSON.stringify(js.replace(/<\/script/gi, "<\\/script")) + ";\nexport const SHOT_CSS = " + JSON.stringify(css) + ";\n";
writeFileSync(resolve(here, "../src/generated/shot-page.ts"), body);
console.log("shot-page.ts", Math.round(body.length / 1024), "KB");
