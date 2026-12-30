// Atlas inside the website's editors that run in a web view (Canvas, ShotMap, the video editor): what the editor reports is his context, the settings he proposes are applied inside it, and the
// tools it lists (the same ones the website's Atlas has there) run in the page and answer with a plain reason or "".
import type { MutableRefObject } from "react";
import type { ControlPatch, Host, SceneLook, StepsDone } from "@/lib/atlas/store";

type Answer = { set: string[]; refused: string[] };
export type WebCtx = { prompt: string; settings: string[]; screen: string[]; message?: string; tools?: string[]; /** A Previs scene in words, and its aspect ratio. */ sceneOutline?: string; ratio?: string };
export type WebRefs = { ctx: MutableRefObject<WebCtx>; opts: MutableRefObject<string[]>; waits: MutableRefObject<Map<string, (r: Answer) => void>>; tools: MutableRefObject<Map<string, (why: string) => void>>; /** Answers of an open scene. */ scene?: Map<string, (r: never) => void> };
export const newWebRefs = (): WebRefs => ({ ctx: { current: { prompt: "", settings: [], screen: [] } }, opts: { current: [] }, waits: { current: new Map() }, tools: { current: new Map() }, scene: new Map() });

/** Sends a question into the page and waits for its answer, or `late` when none comes. */
const askPage = <T,>(run: (js: string) => void, map: Map<string, (v: T) => void>, js: (id: string) => string, late: T, wait = 20_000): Promise<T> => new Promise((res) => {
  const id = String(Date.now()) + Math.random();
  map.set(id, res);
  setTimeout(() => { if (map.delete(id)) res(late); }, wait);
  run(js(id));
});

/** Atlas inside one scene of a film (Inspect): he sees its pictures and what is in it, and his steps are done there at once, with one Undo. */
export function sceneHost(run: (js: string) => void, r: WebRefs): Host {
  const map = r.scene as unknown as Map<string, (v: unknown) => void>;
  return {
    page: "scene",
    context: () => { const c = r.ctx.current; return { prompt: "", ratio: c.ratio, sceneOutline: c.sceneOutline ?? "The scene is still opening.", settings: c.settings, message: c.message, tools: c.tools }; },
    attach: async () => (r.ctx.current.sceneOutline === undefined ? {} : askPage(run, map, (id) => `window.__aLook(${JSON.stringify(id)})`, {}, 30_000) as Promise<SceneLook>),
    steps: (list) => askPage(run, map, (id) => `window.__aSteps(${JSON.stringify(id)}, ${JSON.stringify(list)})`, { done: [], failed: ["the scene did not answer"] }, 60_000) as Promise<StepsDone>,
    setPrompt: () => {},
    generate: async () => "Use this version in the Film tab sends this scene to be filmed.",
    runTool: (tool, params) => askPage(run, r.tools.current, (id) => `window.__aRun(${JSON.stringify(id)}, ${JSON.stringify(tool)}, ${JSON.stringify(params)})`, "The scene did not answer."),
  };
}

export function webHost(page: Host["page"], run: (js: string) => void, r: WebRefs, name: string, generateNote: string): Host {
  const ask = <T,>(map: Map<string, (v: T) => void>, js: (id: string) => string, late: T) => askPage(run, map, js, late);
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
export function onWebMessage(m: { k: string; ctx?: WebCtx; options?: string[]; id?: string; r?: unknown; why?: string }, r: WebRefs): boolean {
  if (m.k === "ctx" && m.ctx) { r.ctx.current = m.ctx; r.opts.current = m.options ?? []; return true; }
  if (m.k === "ares" && m.id) { const w = r.waits.current.get(m.id); r.waits.current.delete(m.id); w?.((m.r as Answer | undefined) ?? { set: [], refused: [] }); return true; }
  if (m.k === "tres" && m.id) { const w = r.tools.current.get(m.id); r.tools.current.delete(m.id); w?.(m.why ?? ""); return true; }
  if ((m.k === "seen" || m.k === "steps") && m.id) { const w = r.scene?.get(m.id); r.scene?.delete(m.id); w?.((m.r ?? {}) as never); return true; }
  return false;
}
