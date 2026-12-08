import { useEffect, useRef, useState } from "react";
import { buildProposal, type Proposal } from "./proposal";

// The Atlas chat, copied from the web store: one conversation kept in memory and saved to the account (the same /api/chat-state keys the website uses, so a chat started
// on the site continues here), a history of earlier chats, and the buttons Atlas offers. Atlas only PROPOSES; the screen (the host) does the work when one is pressed.
export type Act = { id: string; kind: "generate" | "use_prompt" | "reply" | "make" | "tool"; label: string; prompt?: string; count?: number; tool?: string; params?: Record<string, unknown>; page?: string; used?: boolean };
export type Attach = { kind: "picture" | "video"; id: string; name: string; url?: string };
export type Msg = { id: string; role: "user" | "agent"; text: string; actions?: Act[]; attach?: Attach[]; proposal?: Proposal; error?: boolean; note?: boolean; follow?: { label: string; text: string } };
export type Past = { id: string; at: number; title: string; messages: Msg[] };
export type ControlPatch = { model?: string; ratio?: string; count?: number; quality?: string; duration?: number; sound?: boolean; fixed_seed?: boolean; prompt?: string };
export type HostPicture = { type: "upload" | "render"; id: string; role?: string; url?: string };
export type Host = {
  page: "studio" | "video" | "voice" | "design";
  context: () => { prompt: string; ratio?: string; qty?: number; model?: string; ingredients?: number; settings?: string[]; message?: string; screen?: string[]; tools?: string[]; pictures?: HostPicture[] };
  setPrompt: (text: string) => void;
  generate: (o: { prompt?: string; count?: number }) => Promise<string>;
  controls?: { options: () => string[]; apply: (p: ControlPatch) => { set: string[]; refused: string[] } };
  runTool?: (id: string, params: Record<string, unknown>) => Promise<string> | string;
};

const CHAT_KEY = "eclipse-agent-chat-atlas";
const PAST_KEY = "eclipse-agent-history-atlas";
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
    for (const k of dirty) { const value = JSON.stringify(k === CHAT_KEY ? messages.slice(-120) : past.slice(0, 30)); api?.put("/api/chat-state", { key: k, value, clientAt: Date.now() }).catch(() => {}); }
    dirty.clear();
  }, 1200);
}
const setMsgs = (m: Msg[]) => { messages = m; save(CHAT_KEY); emit(); };
const setPast = (p: Past[]) => { past = p; save(PAST_KEY); emit(); };
const add = (m: Omit<Msg, "id">) => setMsgs([...messages, { ...m, id: uid() }]);

async function load() {
  if (loaded || !api) return;
  loaded = true;
  const read = async (key: string) => { try { const r = await api!.get<{ value?: string }>(`/api/chat-state?key=${encodeURIComponent(key)}`); const v = JSON.parse(r.value ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
  const [m, p] = await Promise.all([read(CHAT_KEY), read(PAST_KEY)]);
  if (!messages.length) messages = m.filter((x: Msg) => x && typeof x.id === "string");
  past = p.filter((c: Past) => c && Array.isArray(c.messages));
  emit();
}

export function setHost(h: Host | null) { host = h; emit(); }
export const getHost = () => host;
export function useAtlasHost(h: Host | null) {
  const ref = useRef(h);
  ref.current = h;
  useEffect(() => { if (!h) return; const wrapped: Host = { ...h, context: () => ref.current!.context(), setPrompt: (t) => ref.current!.setPrompt(t), generate: (o) => ref.current!.generate(o), controls: h.controls ? { options: () => ref.current!.controls!.options(), apply: (p) => ref.current!.controls!.apply(p) } : undefined, runTool: h.runTool ? (id, p) => ref.current!.runTool!(id, p) : undefined }; setHost(wrapped); return () => setHost(null); }, [!!h, h?.page]); // eslint-disable-line react-hooks/exhaustive-deps
}

function showReply(status: number, body: Record<string, unknown>) {
  if (status !== 200) { add({ role: "agent", text: typeof body.error === "string" ? body.error : "The agent couldn't answer. Please try again.", error: true }); return; }
  const data = body as { text?: string; actions?: Omit<Act, "id">[]; controls?: Record<string, unknown> };
  const all: Act[] = Array.isArray(data.actions) ? data.actions.map((a) => ({ ...a, id: uid(), ...(a.kind === "tool" ? { page: host?.page } : {}) })) : [];
  const ctx = host ? host.context() : { prompt: "" };
  const proposal = buildProposal(host?.page ?? "studio", data.controls, all, ctx);
  const actions = proposal ? all.filter((a) => a.kind === "reply" || a.kind === "make" || a.kind === "tool") : all;
  add({ role: "agent", text: String(data.text ?? ""), actions, ...(proposal ? { proposal } : {}) });
}

async function ask(atts: Attach[]) {
  if (!api) return;
  busy = true; stopFlag = false; emit();
  try {
    const base = host?.context() ?? { prompt: "" };
    const pictures = [...atts.filter((a) => a.kind === "picture").map((a) => ({ type: "upload" as const, id: a.id, role: "added in the chat" })), ...(base.pictures ?? []).map((p) => ({ type: p.type, id: p.id, role: p.role }))];
    const history = messages.filter((m) => !m.note).map((m) => ({ role: m.role, text: m.text }));
    const start = await api.post<{ runId?: string; error?: string }>("/api/agent/chat", { agent: "atlas", effort: "pro", background: true, messages: history, documents: [], context: { page: host?.page ?? "studio", ...base, pictures, videos: [], options: host?.controls?.options(), make: false } });
    if (!start.runId) throw new Error(start.error ?? "The agent couldn't answer. Please try again.");
    runId = start.runId;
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
  } finally { busy = false; runId = null; emit(); }
}

const archive = () => {
  if (!messages.some((m) => m.role === "user")) return;
  const first = messages.find((m) => m.role === "user")?.text ?? "Chat";
  setPast([{ id: uid(), at: Date.now(), title: first.replace(/\s+/g, " ").slice(0, 48), messages }, ...past]);
};
const attsOf = (m?: Msg): Attach[] => (m?.attach ?? []).filter((a) => !!a.id);

export const atlas = {
  send(raw: string, atts: Attach[] = []) {
    const text = raw.trim();
    if (!text || busy) return;
    add({ role: "user", text, ...(atts.length ? { attach: atts } : {}) });
    void ask(atts);
  },
  stop() { stopFlag = true; busy = false; if (runId && api) void api.post(`/api/agent/runs/${runId}`, { action: "stop" }).catch(() => {}); add({ role: "agent", text: "Stopped.", note: true }); },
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
  newChat() { if (busy) return; archive(); setMsgs([]); },
  openPast(id: string) { if (busy) return; const hit = past.find((c) => c.id === id); if (!hit) return; const rest = past.filter((c) => c.id !== id); past = rest; archive(); setMsgs(hit.messages); setPast(past.filter((c) => c.id !== id)); },
  deletePast(id: string) { setPast(past.filter((c) => c.id !== id)); },
  async applyProposal(msgId: string, andGenerate: boolean) {
    const msg = messages.find((m) => m.id === msgId);
    const p = msg?.proposal;
    if (!msg || !p || p.applied) return;
    if (!host || host.page !== p.page) { add({ role: "agent", text: "Open that studio and I can apply this there.", note: true }); return; }
    const patch: ControlPatch = { ...(p.controls as ControlPatch), ...(p.prompt ? { prompt: p.prompt } : {}) };
    let refused: string[] = [];
    if (Object.keys(p.controls).length && host.controls) refused = host.controls.apply(patch).refused; else if (p.prompt) host.setPrompt(p.prompt);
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
    if (act.kind === "use_prompt") { host.setPrompt(act.prompt ?? ""); mark(); add({ role: "agent", text: "Done. The prompt is in your prompt box.", note: true }); return; }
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

export function useAtlas(a: Api) {
  api = a;
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick((n) => n + 1); subs.add(f); void load(); return () => { subs.delete(f); }; }, []);
  return { messages, past, busy, host };
}
