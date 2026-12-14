// Core's chat: sends a message and reads back the lines of JSON the server streams (chat, text, tool, render, send, error, done).
import { fetch as streamFetch } from "expo/fetch";
import { useCallback, useRef, useState } from "react";
import { useApi, errText } from "@/lib/api";
import { API_URL } from "@/lib/config";

export type Part = { kind: "text"; text: string } | { kind: "tool"; name: string } | { kind: "render"; id: string } | { kind: "send"; id: string };
export type Line = { role: "user" | "assistant"; parts: Part[] };

export function useCoreChat(projectId?: string | null) {
  const api = useApi();
  const [lines, setLines] = useState<Line[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const chat = useRef<string | null>(null);

  const reset = useCallback(() => { setLines([]); setChatId(null); chat.current = null; setError(""); }, []);
  const open = useCallback(async (id: string) => {
    const r = await api.get<{ id: string; lines: Line[] }>(`/api/connect/chats/${id}`);
    setLines(r.lines ?? []); setChatId(r.id); chat.current = r.id; setError("");
  }, [api]);

  const send = useCallback(async (message: string, model?: string, images?: string[], clip?: string | null) => {
    if (busy || !message.trim()) return;
    setBusy(true); setError("");
    setLines((l) => [...l, { role: "user", parts: [{ kind: "text", text: message }] }, { role: "assistant", parts: [] }]);
    const patch = (fn: (p: Part[]) => Part[]) => setLines((l) => { const c = l.slice(); const last = c[c.length - 1]; if (last?.role === "assistant") c[c.length - 1] = { ...last, parts: fn(last.parts) }; return c; });
    try {
      const token = await api.getToken();
      const res = await streamFetch(`${API_URL}/api/connect/chat`, { method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ message, chatId: chat.current, projectId, model, images, ...(clip ? { clip } : {}) }) });
      if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(typeof d?.error === "string" ? d.error : `Request failed (${res.status})`); }
      const reader = res.body?.getReader();
      if (!reader) throw new Error("No answer came back.");
      const dec = new TextDecoder(); let buf = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i: number;
        while ((i = buf.indexOf("\n")) >= 0) {
          const raw = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (!raw) continue;
          let e: { t: string; id?: string; d?: string; name?: string; message?: string };
          try { e = JSON.parse(raw); } catch { continue; }
          if (e.t === "chat" && e.id) { chat.current = e.id; setChatId(e.id); }
          else if (e.t === "text" && e.d) patch((p) => { const last = p[p.length - 1]; return last?.kind === "text" ? [...p.slice(0, -1), { kind: "text", text: last.text + e.d }] : [...p, { kind: "text", text: e.d! }]; });
          else if (e.t === "tool" && e.name) patch((p) => [...p, { kind: "tool", name: e.name! }]);
          else if (e.t === "render" && e.id) patch((p) => [...p, { kind: "render", id: e.id! }]);
          else if (e.t === "send" && e.id) patch((p) => [...p, { kind: "send", id: e.id! }]);
          else if (e.t === "error") setError(e.message ?? "Something went wrong.");
        }
      }
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }, [api, busy, projectId]);

  return { lines, chatId, busy, error, send, reset, open };
}
