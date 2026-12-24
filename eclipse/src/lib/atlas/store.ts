import * as SecureStore from "expo-secure-store";
import { useEffect, useRef, useState } from "react";
import { buildProposal, type Proposal } from "./proposal";
import { newPlan, type PlanSpec, type PlanState } from "./plan";
import type { MissionSpec, MissionView } from "./mission-spec";
import { toolLines, type ToolDef } from "./tools";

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
export type Host = {
  own?: () => OwnChat;
  page: "studio" | "video" | "voice" | "design" | "shotmap" | "treatment" | "prompts" | "core" | "canvas" | "editor";
  context: () => { prompt: string; ratio?: string; qty?: number; model?: string; ingredients?: number; settings?: string[]; message?: string; screen?: string[]; tools?: string[]; pictures?: HostPicture[]; videos?: { id: string; label: string; role: string }[] };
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
let stopFlag = false;
let runId: string | null = null;
let seq = 1;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const uid = () => `m${Date.now().toString(36)}${seq++}`;

let saveTimer: ReturnType<typeof setTimeout> | null = null;
const dirty = new Set<string>();
function save(key: string) {
  dirty.add(key);
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    for (const k of dirty) { const value = JSON.stringify(k === chatKey() ? messages.slice(-120) : past.slice(0, 30)); api?.put("/api/chat-state", { key: k, value, clientAt: Date.now() }).catch(() => {}); }
    dirty.clear();
  }, 1200);
}
const setMsgs = (m: Msg[]) => { messages = m; save(chatKey()); emit(); };
const setPast = (p: Past[]) => { past = p; save(pastKey()); emit(); };
const add = (m: Omit<Msg, "id">) => setMsgs([...messages, { ...m, id: uid() }]);

async function load() {
  if (loaded || !api) return;
  loaded = true;
  await choiceReady;
  const read = async (key: string) => { try { const r = await api!.get<{ value?: string }>(`/api/chat-state?key=${encodeURIComponent(key)}`); const v = JSON.parse(r.value ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
  const [m, p] = await Promise.all([read(chatKey()), read(pastKey())]);
  if (!messages.length) messages = m.filter((x: Msg) => x && typeof x.id === "string");
  past = p.filter((c: Past) => c && Array.isArray(c.messages));
  emit();
  void resumeRun();
}

export function setHost(h: Host | null) { host = h; emit(); }
export const getHost = () => host;
const ownChat = (): OwnChat | undefined => (choice.agent === "Atlas" ? host?.own?.() : undefined);
/** The screen's own conversation changed: an open panel shows it. */
export const ownChatChanged = () => emit();
export function useAtlasHost(h: Host | null) {
  const ref = useRef(h);
  ref.current = h;
  useEffect(() => { if (!h) return; const wrapped: Host = { ...h, context: () => ref.current!.context(), setPrompt: (t) => ref.current!.setPrompt(t), generate: (o) => ref.current!.generate(o), controls: h.controls ? { options: () => ref.current!.controls!.options(), apply: (p) => ref.current!.controls!.apply(p) } : undefined, runTool: h.runTool ? (id, p) => ref.current!.runTool!(id, p) : undefined, dom: h.dom ? () => ref.current!.dom!() : undefined, pictures: h.pictures ? () => ref.current!.pictures!() : undefined, useFrame: h.useFrame ? (f, as) => ref.current!.useFrame!(f, as) : undefined }; setHost(wrapped); return () => setHost(null); }, [!!h, h?.page]); // eslint-disable-line react-hooks/exhaustive-deps
}

function showReply(status: number, body: Record<string, unknown>) {
  if (status !== 200) { add({ role: "agent", text: typeof body.error === "string" ? body.error : "The agent couldn't answer. Please try again.", error: true }); return; }
  const data = body as { text?: string; actions?: Omit<Act, "id">[]; controls?: Record<string, unknown>; frames?: Frame[]; plan?: PlanSpec; mission?: MissionSpec };
  const all: Act[] = Array.isArray(data.actions) ? data.actions.map((a) => ({ ...a, id: uid(), ...(a.kind === "tool" ? { page: host?.page } : {}) })) : [];
  const ctx = host ? host.context() : { prompt: "" };
  const proposal = buildProposal(host?.page ?? "studio", data.controls, all, ctx);
  const actions = proposal ? all.filter((a) => a.kind === "reply" || a.kind === "make" || a.kind === "tool") : all;
  const frames = Array.isArray(data.frames) ? data.frames.filter((f) => f && typeof f.id === "string").slice(0, 8).map((f) => ({ id: f.id, label: String(f.label ?? "Frame"), sec: Number(f.sec) || 0 })) : [];
  const planSpec = data.plan && typeof data.plan === "object" ? data.plan : null;
  const missionSpec = data.mission && typeof data.mission === "object" && typeof data.mission.goal === "string" ? data.mission : null;
  const id = uid();
  setMsgs([...messages, { id, role: "agent", text: String(data.text ?? ""), actions, ...(proposal ? { proposal } : {}), ...(frames.length ? { frames } : {}), ...(planSpec ? { plan: newPlan(planSpec) } : {}), ...(missionSpec ? { mission: { spec: missionSpec } } : {}) } as Msg]);
  if (planSpec && api) void api.post<{ plan?: PlanState }>("/api/plans/quote", { spec: planSpec }).then((q) => { if (q.plan) patchPlan(id, (cur) => (cur.status === "ready" ? { ...q.plan!, spec: cur.spec } : cur)); }).catch(() => {});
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
  busy = true; stopFlag = false; emit();
  try {
    const base = host?.context() ?? { prompt: "" };
    const pictures = [...atts.filter((a) => a.kind === "picture").map((a) => ({ type: "upload" as const, id: a.id, role: "added in the chat" })), ...(base.pictures ?? []).map((p) => ({ type: p.type, id: p.id, role: p.role }))];
    const videos = [...atts.filter((a) => a.kind === "video").map((a) => ({ id: a.id, label: a.name, role: "added in the chat" })), ...(base.videos ?? [])];
    // The newest message remembers what it was shown with, so Atlas still has it in later turns.
    const lastUser = messages.map((m) => m.role).lastIndexOf("user");
    if (lastUser >= 0) messages = messages.map((m, i) => (i === lastUser ? { ...m, seen: { pictures: pictures.map((q) => ({ type: q.type, id: q.id, role: q.role ?? "" })), videos: videos.map((v) => ({ id: v.id, label: v.label, role: v.role ?? "" })) } } : m));
    const history = messages.filter((m) => !m.note).map((m) => ({ role: m.role, text: m.text + (m.docs ?? []).filter((d) => d.text !== undefined).map((d) => `\n\n[Attached file: ${d.name}]\n${d.text}`).join(""), ...(m.seen ? { seen: m.seen } : {}) }));
    const pdfs = docs.filter((d) => d.pdf !== undefined).map((d) => ({ name: d.name, pdf: d.pdf }));
    const dom = (host?.dom?.() ?? []);
    const start = await api.post<{ runId?: string; error?: string }>("/api/agent/chat", { agent: choice.agent, effort: choice.effort, background: true, messages: history, documents: pdfs, context: { page: host?.page ?? "studio", ...base, dom: dom.map((c) => domLine(c)).slice(0, 90), tools: [...(base.tools ?? []), ...toolLines(domTools(dom.length > 0))], pictures, videos, options: host?.controls?.options(), make: !!host?.make } });
    if (!start.runId) throw new Error(start.error ?? "The agent couldn't answer. Please try again.");
    runId = start.runId;
    SecureStore.setItemAsync(RUN_KEY, JSON.stringify({ runId: start.runId, at: Date.now() })).catch(() => {});
    if (stopFlag) { await api.post(`/api/agent/runs/${start.runId}`, { action: "stop" }).catch(() => {}); add({ role: "agent", text: "Stopped.", note: true }); return; }
    for (let i = 0; i < 110 && !stopFlag; i++) {
      await new Promise((r) => setTimeout(r, i < 10 ? 1500 : 3000));
      const d = await api.get<{ status?: string; result?: { status: number; body: Record<string, unknown> } }>(`/api/agent/runs/${start.runId}`).catch(() => null);
      if (!d) continue;
      if (d.status === "canceled") return;
      if (d.status === "pending" || !d.result) continue;
      showReply(d.result.status, d.result.body);
      api.del(`/api/agent/runs/${start.runId}`).catch(() => {});
      return;
    }
    if (!stopFlag) add({ role: "agent", text: "That reply took too long and was stopped. Please send your message again.", error: true });
  } catch (e) {
    add({ role: "agent", text: e instanceof Error ? e.message : "I couldn't reach the server. Check your connection and try again.", error: true });
  } finally { busy = false; runId = null; SecureStore.deleteItemAsync(RUN_KEY).catch(() => {}); emit(); doneSubs.forEach((f) => f()); }
}

// A reply still being written when the app was closed is collected when it opens again (the server keeps writing it).
async function resumeRun() {
  try {
    const raw = await SecureStore.getItemAsync(RUN_KEY);
    const r = raw ? (JSON.parse(raw) as { runId?: string; at?: number }) : null;
    if (!r?.runId || !r.at || Date.now() - r.at > 6 * 60_000 || busy || !api) { if (raw) SecureStore.deleteItemAsync(RUN_KEY).catch(() => {}); return; }
    busy = true; stopFlag = false; runId = r.runId; emit();
    for (let i = 0; i < 110 && !stopFlag; i++) {
      await new Promise((res) => setTimeout(res, i < 10 ? 1500 : 3000));
      const d = await api.get<{ status?: string; result?: { status: number; body: Record<string, unknown> } }>(`/api/agent/runs/${r.runId}`).catch((e: { status?: number }) => (e?.status === 404 ? "gone" : null));
      if (d === "gone") break;
      if (!d) continue;
      if (d.status === "canceled") break;
      if (d.status === "pending" || !d.result) continue;
      showReply(d.result.status, d.result.body);
      api.del(`/api/agent/runs/${r.runId}`).catch(() => {});
      break;
    }
  } catch { /* nothing to resume */ } finally { busy = false; runId = null; SecureStore.deleteItemAsync(RUN_KEY).catch(() => {}); emit(); doneSubs.forEach((f) => f()); }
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
  stop() { const own = ownChat(); if (own) { own.stop(); return; } stopFlag = true; busy = false; SecureStore.deleteItemAsync(RUN_KEY).catch(() => {}); if (runId && api) void api.post(`/api/agent/runs/${runId}`, { action: "stop" }).catch(() => {}); add({ role: "agent", text: "Stopped.", note: true }); },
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

export function useAtlas(a: Api) {
  api = a;
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick((n) => n + 1); subs.add(f); void load(); return () => { subs.delete(f); }; }, []);
  const own = ownChat();
  return { messages: own?.messages ?? messages, past, busy: own?.busy ?? busy, host, own: !!own };
}
