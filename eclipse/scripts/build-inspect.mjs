// Bundles the website's scene studio ("Inspect" in Previs, src/components/previs) into src/generated/inspect-page.ts, so the app runs the same code in a web view.
// Needs the website's source: WEB_REPO=/path/to/CosmosLabs-Eclipse-Studio node scripts/build-inspect.mjs (default below). Re-run it when the website's src/components/previs or src/lib/previs/studio changes.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const WEB = process.env.WEB_REPO ?? "/home/user/CosmosLabs-Eclipse-Studio";
const { build } = await import(pathToFileURL(resolve(WEB, "node_modules/esbuild/lib/main.js")).href);
const { snap } = createRequire(import.meta.url)(resolve(WEB, "scripts/postcss-phone-type.js"));
const stub = (code) => ({ contents: code, loader: "tsx", resolveDir: WEB });
const plug = { name: "stubs", setup(b) {
  b.onResolve({ filter: /@\/lib\/agent-chat$/ }, () => ({ path: "agent-chat", namespace: "chat" }));
  b.onLoad({ filter: /.*/, namespace: "chat" }, () => stub(`
    // Atlas on the phone is the app's own panel. This bridge hands it what the scene reports, shows him its pictures, and carries out his steps in the scene.
    import { cleanSteps } from "@/lib/previs/studio/steps";
    const post = (m: unknown) => (window as any).ReactNativeWebView?.postMessage(JSON.stringify(m));
    let host: any = null, timer: any = null;
    const send = () => { if (!host) return; try { const c = host.context(); post({ k: "ctx", ctx: { prompt: "", settings: c.settings || [], message: c.message, screen: [], sceneOutline: c.sceneOutline, ratio: c.ratio, tools: c.tools || [] }, options: [] }); } catch {} };
    const w = window as any;
    w.__aRun = async (id: string, tool: string, params: any) => { let why = "That tool isn't on this screen."; try { if (host?.runTool) why = await host.runTool(tool, params || {}); } catch { why = "That did not work."; } post({ k: "tres", id, why: why || "" }); };
    w.__aLook = async (id: string) => { let r = {}; try { r = (await host?.attach?.()) || {}; } catch {} post({ k: "seen", id, r }); };
    w.__aSteps = async (id: string, raw: unknown) => { let r: any = { done: [], failed: ["the scene could not take it"] }; try { const list = cleanSteps(raw); r = list.length ? await host.steps(list) : { done: [], failed: [] }; } catch {} send(); post({ k: "steps", id, r }); };
    export const useAgentHost = (h: any) => { host = h; if (!timer) { timer = setInterval(send, 900); send(); } };`));
  b.onResolve({ filter: /design\/AtlasChip$/ }, () => ({ path: "atlaschip", namespace: "chip" }));
  b.onLoad({ filter: /.*/, namespace: "chip" }, () => stub(`
    import { useEffect, useState } from "react";
    import AgentIcon from "@/components/AgentIcon";
    const post = (m: unknown) => (window as any).ReactNativeWebView?.postMessage(JSON.stringify(m));
    export default function AtlasChip() {
      const [on, setOn] = useState(!!(window as any).__ECL?.atlas);
      useEffect(() => { const h = (e: any) => setOn(!!e.detail); window.addEventListener("eclipse-atlas", h); return () => window.removeEventListener("eclipse-atlas", h); }, []);
      return (<div className="cr-grp"><button type="button" className="cr-chip" onClick={() => post({ k: "atlas", on: true, open: true })}><AgentIcon size={14} /> <span className="cr-aname">Atlas</span></button><button type="button" role="switch" aria-checked={on} aria-label="Let Atlas help in this scene" className={\`cr-switch \${on ? "is-on" : ""}\`} onClick={() => post({ k: "atlas", on: !on })}><i /></button></div>);
    }`));
} };
const r = await build({
  entryPoints: [resolve(here, "inspect-entry.tsx")], bundle: true, write: false, outdir: "out", format: "iife", minify: true, jsx: "automatic", target: "es2020",
  alias: { "@": resolve(WEB, "src"), react: resolve(WEB, "node_modules/react"), "react-dom": resolve(WEB, "node_modules/react-dom"), three: resolve(WEB, "node_modules/three") }, nodePaths: [resolve(WEB, "node_modules")], plugins: [plug], logLevel: "error",
  loader: { ".woff2": "dataurl", ".png": "dataurl", ".svg": "dataurl" },
  banner: { js: "var process={env:{NODE_ENV:\"production\"},versions:{},browser:true};" },
  define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_SITE_URL": '""' },
});
let js = "", css = "";
for (const f of r.outputFiles) { if (f.path.endsWith(".js")) js = f.text; else if (f.path.endsWith(".css")) css = f.text; }
// The website's own phone sizes (its postcss step and src/app/phone.css), so a scene looks the same in both.
css = css.replace(/font-size:\s*([\d.]+)px/g, (_, n) => `font-size:${snap(Number(n))}px`);
css += readFileSync(resolve(WEB, "src/app/phone.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").split("\n").map((l) => l.trim()).join("\n");
css += ":root .sx-panel .ss-wide.is-strong{font-size:15.98px}:is(.cr-chip,.ss-icon,.ss-wide,.sx-round,.sx-key,select):is(:focus,:focus-visible){outline:0!important}*{-webkit-tap-highlight-color:transparent}";
const body = "// GENERATED by scripts/build-inspect.mjs from the website's scene studio. Do not edit.\nexport const INSPECT_JS = " + JSON.stringify(js.replace(/<\/script/gi, "<\\/script")) + ";\nexport const INSPECT_CSS = " + JSON.stringify(css) + ";\n";
writeFileSync(resolve(here, "../src/generated/inspect-page.ts"), body);
console.log("inspect-page.ts", Math.round(body.length / 1024), "KB");
