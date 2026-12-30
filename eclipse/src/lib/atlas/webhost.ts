// Atlas inside the website's editors that run in a web view (Canvas, ShotMap, the video editor): what the editor reports is his context, the settings he proposes are applied inside it, and the
// tools it lists (the same ones the website's Atlas has there) run in the page and answer with a plain reason or "".
import type { MutableRefObject } from "react";
import type { ControlPatch, Host } from "@/lib/atlas/store";

type Answer = { set: string[]; refused: string[] };
export type WebCtx = { prompt: string; settings: string[]; screen: string[]; message?: string; tools?: string[] };
export type WebRefs = { ctx: MutableRefObject<WebCtx>; opts: MutableRefObject<string[]>; waits: MutableRefObject<Map<string, (r: Answer) => void>>; tools: MutableRefObject<Map<string, (why: string) => void>> };

export function webHost(page: Host["page"], run: (js: string) => void, r: WebRefs, name: string, generateNote: string): Host {
  const ask = <T,>(map: Map<string, (v: T) => void>, js: (id: string) => string, timeout: T): Promise<T> => new Promise((res) => {
    const id = String(Date.now()) + Math.random();
    map.set(id, res);
    setTimeout(() => { if (map.delete(id)) res(timeout); }, 20000);
    run(js(id));
  });
  return {
    page,
    context: () => ({ prompt: r.ctx.current.prompt, settings: r.ctx.current.settings, screen: r.ctx.current.screen, message: r.ctx.current.message, tools: r.ctx.current.tools }),
    setPrompt: (text) => run(`window.__aSetPrompt(${JSON.stringify(text)})`),
    generate: async () => generateNote,
    controls: { options: () => r.opts.current, apply: (p: ControlPatch) => ask(r.waits.current, (id) => `window.__aApply(${JSON.stringify(id)}, ${JSON.stringify(p)})`, { set: [], refused: [`${name} did not answer.`] }) },
    runTool: (tool, params) => ask(r.tools.current, (id) => `window.__aRun(${JSON.stringify(id)}, ${JSON.stringify(tool)}, ${JSON.stringify(params)})`, `${name} did not answer.`),
  };
}

/** Handles the messages the bridge sends; returns true when it was one of them. */
export function onWebMessage(m: { k: string; ctx?: WebCtx; options?: string[]; id?: string; r?: Answer; why?: string }, r: WebRefs): boolean {
  if (m.k === "ctx" && m.ctx) { r.ctx.current = m.ctx; r.opts.current = m.options ?? []; return true; }
  if (m.k === "ares" && m.id) { const w = r.waits.current.get(m.id); r.waits.current.delete(m.id); w?.(m.r ?? { set: [], refused: [] }); return true; }
  if (m.k === "tres" && m.id) { const w = r.tools.current.get(m.id); r.tools.current.delete(m.id); w?.(m.why ?? ""); return true; }
  return false;
}
