import * as SecureStore from "expo-secure-store";
import { useEffect, useRef, useState } from "react";
import { buildProposal, type Proposal } from "./proposal";
import { readKey, writeKey } from "@/lib/chat-sync";
import { newPlan, type PlanSpec, type PlanState } from "./plan";
import type { MissionSpec, MissionView } from "./mission-spec";
import { toolLines, type ToolDef } from "./tools";
import { newId } from "@/lib/id";

// The Atlas chat, copied from the web store: one conversation kept in memory and saved to the account (the same /api/chat-state keys the website uses, so a chat started
// on the site continues here), a history of earlier chats, and the buttons Atlas offers. Atlas only PROPOSES; the screen (the host) does the work when one is pressed.
export type Act = { id: string; kind: "generate" | "use_prompt" | "reply" | "make" | "tool"; label: string; prompt?: string; count?: number; asset?: "image" | "video"; ratio?: string; tool?: string; params?: Record<string, unknown>; page?: string; used?: boolean };
export type Attach = { kind: "picture" | "video"; id: string; name: string; url?: string };
export type AttachedDoc = { name: string; text?: string; pdf?: string };
export type Frame = { id: string; label: string; sec: number; used?: string };
export type DomControl = { name: string; kind: "press" | "field" | "select"; state?: boolean; value?: string; options?: string[]; run: (v?: string) => void | Promise<void> };
export type Msg = { id: string; role: "user" | "agent"; text: string; actions?: Act[]; attach?: Attach[]; docs?: { name: string; text?: string }[]; frames?: Frame[]; plan?: PlanState; mission?: { spec: MissionSpec; id?: string; error?: string }; proposal?: Proposal; error?: boolean; note?: boolean; follow?: { label: string; text: string }; seen?: { pictures: { type: "upload" | "render"; id: string; role: string }[]; videos: { id: string; label: string; role: string }[] } };
export type Past = { id: string; at: number; title: string; messages: Msg[] };
export type ControlPatch = { model?: string; ratio?: string; count?: number; quality?: string; duration?: number; sound?: boolean; fixed_seed?: boolean; prompt?: string } & Record<string, unknown>;
export type HostPicture = { type: "upload" | "render"; id: string; role?: string; url?: string };
/** A screen whose own conversation IS the Atlas chat (Previs): his panel shows it and what is typed in either goes to the screen. */
export type OwnChat = { messages: Msg[]; busy: boolean; send: (text: string, atts: Attach[], docs: AttachedDoc[]) => void; stop: () => void; fresh: () => void };
/** What Atlas is shown of an open Previs scene, and what came of the steps he took in it; `watch` is what he asked to see afterwards. */
export type SceneLook = { sceneImage?: string; sceneFrames?: { t: number; jpeg: string }[] };
export type StepsDone = { done: string[]; failed: string[]; undo?: boolean; watch?: { frames: { t: number; jpeg: string }[]; words: string } };
export type Host = {
  /** Pictures of the scene, gathered only when a message is sent. */
  attach?: () => Promise<SceneLook>;
  /** Carries out his steps in the scene at once. */
  steps?: (steps: unknown[]) => Promise<StepsDone>;
  own?: () => OwnChat;
  page: "studio" | "video" | "voice" | "design" | "shotmap" | "treatment" | "prompts" | "core" | "canvas" | "scene" | "editor";
  context: () => { prompt: string; sceneOutline?: string; ratio?: string; qty?: number; model?: string; ingredients?: number; settings?: string[]; message?: string; screen?: string[]; tools?: string[]; pictures?: HostPicture[]; videos?: { id: string; label: string; role: string }[] };
  // The pictures the "Using" row shows, read on their own so no other part of the context can stop them from showing.
  pictures?: () => HostPicture[];
  setPrompt: (text: string) => void;
  generate: (o: { prompt?: string; count?: number }) => Promise<string>;
  controls?: { options: () => string[]; apply: (p: ControlPatch) => { set: string[]; refused: string[] } | Promise<{ set: string[]; refused: string[] }> };
  runTool?: (id: string, params: Record<string, unknown>) => Promise<string> | string;
  // Design Studio Motion: makes a picture or clip Atlas proposed and attaches it to the motion. Resolves with "" when it was started, or a plain reason.
  make?: (o: { kind: "image" | "video"; prompt: string; ratio?: string }) => Promise<string>;
  dom?: () => DomControl[];
  useFrame?: (frame: { id: string; label: string; url?: string }, as: "start" | "ingredient") => Promise<string> | string;
};
const DOM_IDS = new Set(["press", "fill", "choose"]);
const domTools = (has: boolean): ToolDef[] => { const why = "no controls are visible"; return [
  { id: "press", label: "Press a control", params: "label: a button, tab, switch, chip or menu item, named exactly as in 'Controls on screen'", does: "Presses it the way a person taps it (opens a menu or window, flips a switch, picks a tab or option).", ready: has, reason: why },
  { id: "fill", label: "Type into a field", params: "label: the field's name, text: what to type", does: "Types text into a field or box (replacing what is there).", ready: has, reason: why },
  { id: "choose", label: "Choose from a list", params: "label: the list's name, option: one of its options", does: "Chooses one option in a dropdown list.", ready: has, reason: why },
]; };
const domLine = (c: DomControl) => c.kind === "press" ? `button: ${c.name}${c.state === true ? " (on)" : c.state === false ? " (off)" : ""}` : c.kind === "field" ? `field: ${c.name}${c.value ? ` = "${c.value.slice(0, 50)}"` : " (empty)"}` : `list: ${c.name} = ${c.value || "(none)"} [options: ${(c.options ?? []).slice(0, 14).join(" | ")}]`;
async function runDom(tool: string, p: Record<string, unknown>): Promise<string> {
  const label = typeof p.label === "string" ? p.label.trim().toLowerCase() : "";
  if (!label) return "I need the name of the control.";
  const all = host?.dom?.() ?? [];
  const want = tool === "press" ? "press" : tool === "fill" ? "field" : "select";
  const c = all.find((x) => x.kind === want && x.name.toLowerCase() === label) ?? all.find((x) => x.kind === want && x.name.toLowerCase().startsWith(label) && label.length > 2);
  if (!c) return `I can't see a ${want === "press" ? "control" : want === "field" ? "field" : "list"} called "${p.label}" on the screen now.`;
  if (tool === "choose") { const o = String(p.option ?? "").trim().toLowerCase(); const hit = (c.options ?? []).find((x) => x.toLowerCase() === o) ?? (c.options ?? []).find((x) => x.toLowerCase().includes(o) && o.length > 1); if (!hit) return `"${p.option}" isn't one of that list's options.`; await c.run(hit); return ""; }
  if (tool === "fill") { await c.run(String(p.text ?? "").slice(0, 20000)); return ""; }
  await c.run(); return "";
}

// Which agent the prompt boxes talk to and how hard it thinks: chosen on the Agents screen, kept on the phone.
// The server knows Atlas as "Atlas" (capital A); older builds saved "atlas", which the server refused with "Choose an agent first."
const agentName = (a: string) => (a.toLowerCase() === "atlas" ? "Atlas" : a);
let choice: { agent: string; effort: string } = { agent: "Atlas", effort: "pro" };
const choiceReady = Promise.all([
  SecureStore.getItemAsync("eclipse-agent").then((v) => { if (v) choice.agent = agentName(v); }).catch(() => {}),
  SecureStore.getItemAsync("eclipse-agent-effort").then((v) => { if (v) choice.effort = v; }).catch(() => {}),
]);
export function setAgentChoice(input: { agent?: string; effort?: string }) {
  const p = input.agent ? { ...input, agent: agentName(input.agent) } : input;
  const before = choice.agent;
  choice = { ...choice, ...p };
  if (choice.agent !== before) { loaded = false; messages = []; past = []; emit(); if (api) void load(); }
  if (p.agent) SecureStore.setItemAsync("eclipse-agent", p.agent).catch(() => {});
  if (p.effort) SecureStore.setItemAsync("eclipse-agent-effort", p.effort).catch(() => {});
}
export const getAgentChoice = () => choice;
const RUN_KEY = "eclipse-agent-run";
const doneSubs = new Set<() => void>();
/** Called after every reply, so the credits pill can fetch the balance again. */
export function fireAtlasDone() { doneSubs.forEach((f) => f()); }
export function onAtlasDone(f: () => void) { doneSubs.add(f); return () => { doneSubs.delete(f); }; }
// The website keeps each agent's chat under its own name ("Atlas" with a capital A), so the keys follow the chosen agent: a chat started on the site shows up here, and the other way round.
const chatKey = () => `eclipse-agent-chat-${choice.agent}`;
const pastKey = () => `eclipse-agent-history-${choice.agent}`;
type Api = { get: <T>(p: string) => Promise<T>; post: <T>(p: string, b?: unknown) => Promise<T>; put: <T>(p: string, b?: unknown) => Promise<T>; del: <T>(p: string) => Promise<T> };
let api: Api | null = null;
let host: Host | null = null;
let messages: Msg[] = [];
let past: Past[] = [];
let busy = false;
let loaded = false;
let turn = 0; // goes up with every question and every Stop: a reply that belongs to an earlier turn is dropped
let runId: string | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const uid = () => newId("m");

/** Saves the chat, or the list of earlier chats, under the agent it belongs to. */
const saveChat = () => { if (api) writeKey(api, chatKey(), messages.slice(-120)); };
const savePast = () => { if (api) writeKey(api, pastKey(), past.slice(0, 30)); };
const setMsgs = (m: Msg[]) => { messages = m; saveChat(); emit(); };
const setPast = (p: Past[]) => { past = p; savePast(); emit(); };
const add = (m: Omit<Msg, "id">) => setMsgs([...messages, { ...m, id: uid() }]);

async function load() {
  if (loaded || !api) return;
  loaded = true;
  await choiceReady;
  const key = chatKey(), from = api;
  const [m, p] = await Promise.all([readKey<Msg[]>(from, key, []), readKey<Past[]>(from, pastKey(), [])]);
  if (key !== chatKey()) return; // another agent was chosen meanwhile
  if (!m || !p) { loaded = false; return; } // read again the next time the chat is opened
  // What was said here while the saved chat was still on its way comes after it.
  const early = messages;
  messages = [...(Array.isArray(m) ? m : []).filter((x) => x && typeof x.id === "string" && !early.some((y) => y.id === x.id)), ...early];
  past = [...past, ...(Array.isArray(p) ? p : []).filter((c) => c && Array.isArray(c.messages) && !past.some((y) => y.id === c.id))];
  if (early.length) saveChat();
  emit();
  void resumeRun();
}
/** Another person is signed in (or nobody): nothing of the last person's conversation stays in the app. */
export function forgetAtlas() {
  turn++; loaded = false; busy = false; runId = null; messages = []; past = []; api = null;
  choice = { ...choice, agent: "Atlas" };
  emit();
}

export function setHost(h: Host | null) { host = h; emit(); }
export const getHost = () => host;
const ownChat = (): OwnChat | undefined => (choice.agent === "Atlas" ? host?.own?.() : undefined);
/** The screen's own conversation changed: an open panel shows it. */
export const ownChatChanged = () => emit();
export function useAtlasHost(h: Host | null) {
  const ref = useRef(h);
  ref.current = h;
  useEffect(() => { if (!h) return; const wrapped: Host = { ...h, context: () => ref.current!.context(), setPrompt: (t) => ref.current!.setPrompt(t), generate: (o) => ref.current!.generate(o), controls: h.controls ? { options: () => ref.current!.controls!.options(), apply: (p) => ref.current!.controls!.apply(p) } : undefined, runTool: h.runTool ? (id, p) => ref.current!.runTool!(id, p) : undefined, dom: h.dom ? () => ref.current!.dom!() : undefined, pictures: h.pictures ? () => ref.current!.pictures!() : undefined, attach: h.attach ? () => ref.current!.attach!() : undefined, steps: h.steps ? (l) => ref.current!.steps!(l) : undefined, useFrame: h.useFrame ? (f, as) => ref.current!.useFrame!(f, as) : undefined }; setHost(wrapped); return () => setHost(null); }, [!!h, h?.page]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** What he asked to see before he goes on: sent with the chat as it stands, never shown in it. */
type Again = { text: string; frames: { t: number; jpeg: string }[] };
async function showReply(status: number, body: Record<string, unknown>, page: string): Promise<Again | null> {
  if (status !== 200) { add({ role: "agent", text: typeof body.error === "string" ? body.error : "The agent couldn't answer. Please try again.", error: true }); return null; }
  const data = body as { text?: string; actions?: Omit<Act, "id">[]; controls?: Record<string, unknown>; frames?: Frame[]; plan?: PlanSpec; mission?: MissionSpec };
  const all: Act[] = Array.isArray(data.actions) ? data.actions.map((a) => ({ ...a, id: uid(), ...(a.kind === "tool" ? { page: host?.page } : {}) })) : [];
  const ctx = host ? host.context() : { prompt: "" };
  const proposal = buildProposal(host?.page ?? "studio", data.controls, all, ctx);
  const actions = proposal ? all.filter((a) => a.kind === "reply" || a.kind === "make" || a.kind === "tool") : all;
  const frames = Array.isArray(data.frames) ? data.frames.filter((f) => f && typeof f.id === "string").slice(0, 8).map((f) => ({ id: f.id, label: String(f.label ?? "Frame"), sec: Number(f.sec) || 0 })) : [];
  const planSpec = data.plan && typeof data.plan === "object" ? data.plan : null;
  const missionSpec = data.mission && typeof data.mission === "object" && typeof data.mission.goal === "string" ? data.mission : null;
  const id = uid();
  const steps = Array.isArray(body.steps) ? body.steps : [];
  if (!steps.length || String(data.text ?? "").trim() || actions.length || proposal || planSpec || missionSpec || frames.length) setMsgs([...messages, { id, role: "agent", text: String(data.text ?? ""), actions, ...(proposal ? { proposal } : {}), ...(frames.length ? { frames } : {}), ...(planSpec ? { plan: newPlan(planSpec) } : {}), ...(missionSpec ? { mission: { spec: missionSpec } } : {}) } as Msg]);
  if (planSpec && api) void api.post<{ plan?: PlanState }>("/api/plans/quote", { spec: planSpec }).then((q) => { if (q.plan) patchPlan(id, (cur) => (cur.status === "ready" ? { ...q.plan!, spec: cur.spec } : cur)); }).catch(() => {});
  if (!steps.length) return null;
  // Steps in a scene are done at once, on the screen he was asked from.
  if (!host?.steps || host.page !== page) { add({ role: "agent", text: "The scene was closed before I could do that. Open it and ask me again.", note: true, error: true }); return null; }
  const r = await host.steps(steps).catch((): StepsDone => ({ done: [], failed: ["the scene could not take it"] }));
  if (r.done.length) add({ role: "agent", text: r.done.slice(0, 12).join(" · "), note: true, ...(r.undo ? { actions: [{ id: uid(), kind: "tool", label: "Undo", tool: "undo_steps", page }] } : {}) });
  if (r.failed.length) add({ role: "agent", text: `I couldn't do this: ${[...new Set(r.failed)].join("; ")}.`, note: true, error: true });
  return r.watch ? { frames: r.watch.frames, text: `(From the screen, not typed by the person.) Your steps were carried out: ${r.done.join("; ") || "nothing"}.${r.failed.length ? ` Not possible: ${r.failed.join("; ")}.` : ""} You asked to watch ${r.watch.words}; those pictures are attached. Judge them. If something is not right yet, put it right with change_scene; if it is right, say so in one or two short sentences. Do not repeat what you already said.` } : null;
}
function patchPlan(msgId: string, fn: (p: PlanState) => PlanState) { setMsgs(messages.map((m) => (m.id === msgId && m.plan ? { ...m, plan: fn(m.plan) } : m))); }
const following = new Set<string>();
async function followPlan(msgId: string, planId: string) {
  if (following.has(planId) || !api) return;
  following.add(planId);
  try {
    for (let i = 0; i < 2000; i++) {
      const r = await api.get<{ plan?: PlanState }>(`/api/plans/${planId}`).catch((e: { status?: number }) => (e?.status === 404 ? "gone" : null));
      if (r === "gone") { patchPlan(msgId, (p) => ({ ...p, status: "failed", note: "This plan can no longer be found." })); break; }
      if (r && r.plan) { const next = r.plan; patchPlan(msgId, (p) => ({ ...next, id: planId, spec: p.spec })); if (next.status !== "running") break; }
      await new Promise((res) => setTimeout(res, 5000));
    }
  } finally { following.delete(planId); }
}

async function ask(atts: Attach[], docs: AttachedDoc[] = []) {
  if (!api) return;
  const mine = ++turn, stopped = () => mine !== turn;
  busy = true; emit();
  try { let again: Again | null = null; for (let round = 0; round < 4; round++) { // again only when he asked to watch the scene after his steps
    const base = host?.context() ?? { prompt: "" };
    const pictures = [...atts.filter((a) => a.kind === "picture").map((a) => ({ type: "upload" as const, id: a.id, role: "added in the chat" })), ...(base.pictures ?? []).map((p) => ({ type: p.type, id: p.id, role: p.role }))];
    const videos = [...atts.filter((a) => a.kind === "video").map((a) => ({ id: a.id, label: a.name, role: "added in the chat" })), ...(base.videos ?? [])];
    // The newest message remembers what it was shown with, so Atlas still has it in later turns.
    const lastUser = messages.map((m) => m.role).lastIndexOf("user");
    if (lastUser >= 0) messages = messages.map((m, i) => (i === lastUser ? { ...m, seen: { pictures: pictures.map((q) => ({ type: q.type, id: q.id, role: q.role ?? "" })), videos: videos.map((v) => ({ id: v.id, label: v.label, role: v.role ?? "" })) } } : m));
    const history: object[] = messages.filter((m) => !m.note).map((m) => ({ role: m.role, text: m.text + (m.docs ?? []).filter((d) => d.text !== undefined).map((d) => `\n\n[Attached file: ${d.name}]\n${d.text}`).join(""), ...(m.seen ? { seen: m.seen } : {}) }));
    const pdfs = docs.filter((d) => d.pdf !== undefined).map((d) => ({ name: d.name, pdf: d.pdf }));
    if (again) history.push({ role: "user", text: again.text });
    const dom = (host?.dom?.() ?? []), page = host?.page ?? "studio", works = !!host?.steps, look = (await host?.attach?.()) ?? {};
    if (stopped()) return;
    const start = await api.post<{ runId?: string; error?: string }>("/api/agent/chat", { agent: choice.agent, effort: choice.effort, background: true, messages: history, documents: pdfs, context: { page, ...base, ...look, ...(again ? { sceneFrames: again.frames } : {}), ...(works ? { steps: true } : { dom: dom.map((c) => domLine(c)).slice(0, 90), tools: [...(base.tools ?? []), ...toolLines(domTools(dom.length > 0))] }), pictures, videos, options: host?.controls?.options(), make: !!host?.make } });
    if (!start.runId) throw new Error(start.error ?? "The agent couldn't answer. Please try again.");
    if (stopped()) { await api?.post(`/api/agent/runs/${start.runId}`, { action: "stop" }).catch(() => {}); return; }
    runId = start.runId;
    SecureStore.setItemAsync(RUN_KEY, JSON.stringify({ runId: start.runId, at: Date.now() })).catch(() => {});
    const got: "done" | "late" | Again = await collect(start.runId, stopped, page);
    if (got === "late") { add({ role: "agent", text: "That reply took too long and was stopped. Please send your message again.", error: true }); return; }
    if (got === "done" || stopped()) return;
    again = got;
  } } catch (e) {
    if (!stopped()) add({ role: "agent", text: e instanceof Error ? e.message : "I couldn't reach the server. Check your connection and try again.", error: true });
  } finally { if (!stopped()) finished(); }
}

type Run = { status?: string; result?: { status: number; body: Record<string, unknown> } };
/** Waits for the reply the server is writing and shows it. "late" when it has not come after about five minutes, or can no longer be found. */
async function collect(id: string, stopped: () => boolean, page: string): Promise<"done" | "late" | Again> {
  for (let i = 0; i < 110; i++) {
    await new Promise((r) => setTimeout(r, i < 10 ? 1500 : 3000));
    if (stopped() || !api) return "done";
    const d = await api.get<Run>(`/api/agent/runs/${id}`).catch((e: { status?: number }) => (e?.status === 404 ? "gone" as const : null));
    if (stopped() || !api) return "done";
    if (d === "gone") return "late";
    if (d?.status === "canceled") return "done";
    if (!d || d.status === "pending" || !d.result) continue;
    api.del(`/api/agent/runs/${id}`).catch(() => {});
    return (await showReply(d.result.status, d.result.body, page)) ?? "done";
  }
  return "late";
}
function finished() { busy = false; runId = null; SecureStore.deleteItemAsync(RUN_KEY).catch(() => {}); emit(); doneSubs.forEach((f) => f()); }

// A reply still being written when the app was closed is collected when it opens again (the server keeps writing it).
async function resumeRun() {
  if (busy) return;
  const mine = turn, stopped = () => mine !== turn;
  const raw = await SecureStore.getItemAsync(RUN_KEY).catch(() => null);
  let saved: { runId?: string; at?: number } | null = null;
  try { saved = raw ? JSON.parse(raw) : null; } catch { /* not ours */ }
  if (busy || stopped() || !raw) return;
  if (!saved?.runId || !saved.at || Date.now() - saved.at > 6 * 60_000) { SecureStore.deleteItemAsync(RUN_KEY).catch(() => {}); return; }
  busy = true; runId = saved.runId; emit();
  await collect(saved.runId, stopped, "");
  if (!stopped()) finished();
}
/** A studio reports something that happened (a picture finished). The note waits in the chat: Atlas only spends credits if the person presses its button. */
export function reportEvent(text: string, follow: { label: string; text: string }) { add({ role: "agent", text, note: true, follow }); }

const archive = () => {
  if (!messages.some((m) => m.role === "user")) return;
  const first = messages.find((m) => m.role === "user")?.text ?? "Chat";
  setPast([{ id: uid(), at: Date.now(), title: first.replace(/\s+/g, " ").slice(0, 48), messages }, ...past]);
};
const attsOf = (m?: Msg): Attach[] => (m?.attach ?? []).filter((a) => !!a.id);

export const atlas: Record<string, any> & { send: (raw: string, atts?: Attach[], docs?: AttachedDoc[]) => void } = {
  send(raw: string, atts: Attach[] = [], docs: AttachedDoc[] = []) {
    const text = raw.trim();
    if (!text) return;
    const own = ownChat();
    if (own) { own.send(text, atts, docs); return; }
    if (busy) { add({ role: "agent", text: "Still answering your last message. Press Stop to cancel it, or wait a moment.", note: true, error: true }); return; }
    add({ role: "user", text, ...(atts.length ? { attach: atts } : {}), ...(docs.length ? { docs: docs.map((d) => ({ name: d.name, text: d.text })) } : {}) });
    void ask(atts, docs);
  },
  stop() { const own = ownChat(); if (own) { own.stop(); return; } turn++; const id = runId; finished(); if (id && api) void api.post(`/api/agent/runs/${id}`, { action: "stop" }).catch(() => {}); add({ role: "agent", text: "Stopped.", note: true }); },
  retry(msgId: string) {
    if (busy) return;
    const at = messages.findIndex((m) => m.id === msgId);
    if (at < 0) return;
    const before = messages.slice(0, at);
    while (before.length && before[before.length - 1].note) before.pop();
    const last = before[before.length - 1];
    if (last?.role !== "user") return;
    setMsgs(before);
    void ask(attsOf(last));
  },
  resend(msgId: string, raw: string) {
    const text = raw.trim();
    const at = messages.findIndex((m) => m.id === msgId && m.role === "user");
    if (!text || busy || at < 0) return;
    const keep = messages[at];
    setMsgs([...messages.slice(0, at), { ...keep, text }]);
    void ask(attsOf(keep));
  },
  newChat() { const own = ownChat(); if (own) { own.fresh(); return; } if (busy) return; archive(); setMsgs([]); },
  openPast(id: string) { if (busy) return; const hit = past.find((c) => c.id === id); if (!hit) return; const rest = past.filter((c) => c.id !== id); past = rest; archive(); setMsgs(hit.messages); setPast(past.filter((c) => c.id !== id)); },
  deletePast(id: string) { setPast(past.filter((c) => c.id !== id)); },
  async applyProposal(msgId: string, andGenerate: boolean) {
    const msg = messages.find((m) => m.id === msgId);
    const p = msg?.proposal;
    if (!msg || !p || p.applied) return;
    if (!host || host.page !== p.page) { add({ role: "agent", text: "Open that studio and I can apply this there.", note: true }); return; }
    const patch: ControlPatch = { ...(p.controls as ControlPatch), ...(p.prompt ? { prompt: p.prompt } : {}) };
    let refused: string[] = [];
    if (Object.keys(p.controls).length && host.controls) refused = (await host.controls.apply(patch)).refused; else if (p.prompt) host.setPrompt(p.prompt);
    setMsgs(messages.map((m) => (m.id === msgId ? { ...m, proposal: { ...p, applied: andGenerate ? "generate" : "apply" } } : m)));
    if (refused.length) add({ role: "agent", text: `I couldn't set: ${refused.join(" ")}`, note: true, error: true });
    if (!andGenerate) { add({ role: "agent", text: "Applied to your prompt box.", note: true }); return; }
    await new Promise((r) => setTimeout(r, 250));
    const why = await host.generate({ prompt: p.prompt, count: p.count });
    add({ role: "agent", text: why ? `Applied, but I couldn't start it: ${why}` : "Applied. It's rendering. Watch the preview; it keeps going if you leave.", note: true, error: !!why });
  },
  async run(msgId: string, actId: string) {
    const msg = messages.find((m) => m.id === msgId);
    const act = msg?.actions?.find((a) => a.id === actId);
    if (!msg || !act || act.used) return;
    const mark = () => setMsgs(messages.map((m) => (m.id === msgId ? { ...m, actions: m.actions?.map((a) => (a.id === actId ? { ...a, used: true } : a)) } : m)));
    if (act.kind === "reply") { mark(); atlas.send(act.label); return; }
    if (!host) { add({ role: "agent", text: "Open Image Studio and I can do that there.", note: true }); return; }
    if (act.kind === "make") {
      if (!host.make) { add({ role: "agent", text: "Open Design Studio's Motion tab and I can make it there.", note: true }); return; }
      mark();
      add({ role: "agent", text: act.asset === "video" ? "Making the clip. I'll attach it to your motion when it's ready." : "Making the picture. I'll attach it to your motion when it's ready.", note: true });
      const why = await host.make({ kind: act.asset ?? "image", prompt: act.prompt ?? "", ratio: act.ratio });
      if (why) add({ role: "agent", text: `I couldn't make it: ${why}`, note: true, error: true });
      return;
    }
    if (act.kind === "use_prompt") { host.setPrompt(act.prompt ?? ""); mark(); add({ role: "agent", text: "Done. The prompt is in your prompt box.", note: true }); return; }
    if (act.kind === "tool" && DOM_IDS.has(act.tool ?? "")) { mark(); const why = await runDom(act.tool ?? "", act.params ?? {}); add({ role: "agent", text: why ? `I couldn't do that: ${why}` : `Done: ${act.label}.`, note: true, error: !!why }); return; }
    if (act.kind === "tool") {
      if (!host.runTool || (act.page && host.page !== act.page)) { add({ role: "agent", text: "Open the screen I suggested that on and press it again.", note: true }); return; }
      mark();
      const why = await host.runTool(act.tool ?? "", act.params ?? {});
      if (act.tool === "undo_steps") { if (why) add({ role: "agent", text: `I couldn't undo that: ${why}`, note: true, error: true }); return; }
      add({ role: "agent", text: why ? `I couldn't do that: ${why}` : `Done: ${act.label}. Look it over and tell me what to change.`, note: true, error: !!why });
      return;
    }
    mark();
    add({ role: "agent", text: "Approved. Starting it now.", note: true });
    const why = await host.generate({ prompt: act.prompt, count: act.count });
    add({ role: "agent", text: why ? `I couldn't start it: ${why}` : "It's rendering. Watch the preview; it keeps going if you leave.", note: true, error: !!why });
  },
};

atlas.approvePlan = async (msgId: string) => {
  const m = messages.find((x) => x.id === msgId);
  if (!m?.plan || m.plan.status !== "ready" || !api) return;
  try {
    const r = await api.post<{ id: string; plan: PlanState }>("/api/plans", { spec: m.plan.spec });
    patchPlan(msgId, (p) => ({ ...r.plan, id: r.id, spec: p.spec }));
    void followPlan(msgId, r.id);
  } catch (e) { patchPlan(msgId, (p) => ({ ...p, note: e instanceof Error ? e.message : "The plan could not be started." })); }
};
atlas.cancelPlan = (msgId: string) => { const id = messages.find((x) => x.id === msgId)?.plan?.id; if (id && api) void api.post(`/api/plans/${id}`, { action: "cancel" }).catch(() => {}); };
atlas.startMission = async (msgId: string) => {
  const m = messages.find((x) => x.id === msgId);
  if (!m?.mission || m.mission.id || !api) return;
  try { const r = await api.post<MissionView>("/api/agent/missions", { goal: m.mission.spec.goal, budget: m.mission.spec.budget, autopilot: m.mission.spec.autopilot }); setMsgs(messages.map((x) => (x.id === msgId && x.mission ? { ...x, mission: { ...x.mission, id: r.id, error: undefined } } : x))); }
  catch (e) { setMsgs(messages.map((x) => (x.id === msgId && x.mission ? { ...x, mission: { ...x.mission, error: e instanceof Error ? e.message : "The mission could not be started." } } : x))); }
};
atlas.useFrame = async (msgId: string, frameId: string, as: "start" | "ingredient") => {
  const f = messages.find((m) => m.id === msgId)?.frames?.find((x) => x.id === frameId);
  if (!f || !host?.useFrame) return;
  const why = await host.useFrame({ id: f.id, label: f.label }, as);
  if (why) { add({ role: "agent", text: why, note: true, error: true }); return; }
  setMsgs(messages.map((m) => (m.id === msgId ? { ...m, frames: m.frames?.map((x) => (x.id === frameId ? { ...x, used: as } : x)) } : m)));
};
export const canUseFrame = () => !!host?.useFrame;

const connect = (a: Api) => { api = a; };
export function useAtlas(a: Api) {
  const [, tick] = useState(0);
  useEffect(() => { connect(a); }, [a]);
  useEffect(() => { const f = () => tick((n) => n + 1); subs.add(f); void load(); return () => { subs.delete(f); }; }, []);
  const own = ownChat();
  return { messages: own?.messages ?? messages, past, busy: own?.busy ?? busy, host, own: !!own };
}
