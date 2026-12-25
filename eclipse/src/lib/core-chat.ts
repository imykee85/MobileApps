// Core's chat: sends a message and reads back the lines of JSON the server streams (chat, text, tool, render, send, error, done).
import { fetch as streamFetch } from "expo/fetch";
import { useCallback, useRef, useState } from "react";
import { useApi, errText } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { fireAtlasDone } from "@/lib/atlas/store";

export type Att = { type: "render" | "upload" | "video"; id: string; label: string };
export type Part = { kind: "text"; text: string } | { kind: "tool"; name: string } | { kind: "render"; id: string } | { kind: "send"; id: string } | { kind: "att"; items: Att[] };
export type Line = { role: "user" | "assistant"; parts: Part[]; error?: string };

export function useCoreChat(projectId?: string | null) {
  const api = useApi();
  const [lines, setLines] = useState<Line[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const chat = useRef<string | null>(null);

  const reset = useCallback(() => { setLines([]); setChatId(null); chat.current = null; setError(""); }, []);
  const open = useCallback(async (id: string) => {
    const r = await api.get<{ id: string; lines: Line[] }>(`/api/connect/chats/${encodeURIComponent(id)}`);
    setLines(r.lines ?? []); setChatId(r.id); chat.current = r.id; setError("");
  }, [api]);

  const send = useCallback(async (message: string, model?: string, images: string[] = [], clip?: string | null, attached: Att[] = [], files: string[] = []) => {
    if (busy || !message.trim()) return;
    setBusy(true); setError("");
    const clean = message.trim();
    const shown = [images.length ? `${clean}\n(${images.length} picture${images.length > 1 ? "s" : ""} attached)` : clean, ...files.map((f) => `(file: ${f})`)].join("\n");
    setLines((l) => [...l, { role: "user", parts: [...(attached.length ? [{ kind: "att" as const, items: attached }] : []), { kind: "text" as const, text: shown }] }, { role: "assistant", parts: [] }]);
    const patchLine = (fn: (a: Line) => Line) => setLines((l) => { const c = l.slice(); const last = c[c.length - 1]; if (last?.role === "assistant") c[c.length - 1] = fn(last); return c; });
    const patch = (fn: (p: Part[]) => Part[]) => patchLine((a) => ({ ...a, parts: fn(a.parts) }));
    try {
      const token = await api.getToken();
      const res = await streamFetch(`${API_URL}/api/connect/chat`, { method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ message, chatId: chat.current, projectId, model, images, attached, ...(clip ? { clip } : {}) }) });
      if (!res.ok) { const d = await res.json().catch(() => ({})); patchLine((a) => ({ ...a, error: typeof d?.error === "string" ? d.error : "Something went wrong. Please try again." })); return; }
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
          else if (e.t === "error") patchLine((a) => ({ ...a, error: e.message ?? "Something went wrong." }));
        }
      }
      // The stream ended without any answer: say so, so nothing looks silently stuck.
      patchLine((a) => (a.parts.length || a.error ? a : { ...a, error: "No reply came back. Your message is saved: open this chat again in a moment, or send it once more." }));
    } catch { patchLine((a) => ({ ...a, error: "The connection dropped. Reload this chat to see what was saved." })); } finally { setBusy(false); fireAtlasDone(); }
  }, [api, busy, projectId]);

  // Editing a sent message: the thread is cut back before it on the server and on the screen. Resolves with the words and files to put back in the box.
  const edit = useCallback(async (index: number): Promise<{ text: string; att: Att[] } | string> => {
    const line = lines[index];
    if (!line || line.role !== "user" || busy || !chat.current) return "That message could not be edited.";
    const n = lines.slice(0, index + 1).filter((l) => l.role === "user").length;
    try { await api.patch(`/api/connect/chats/${chat.current}`, { fromUser: n }); } catch (e) { return errText(e); }
    const att = line.parts.find((p): p is { kind: "att"; items: Att[] } => p.kind === "att")?.items ?? [];
    const text = line.parts.filter((p): p is { kind: "text"; text: string } => p.kind === "text").map((p) => p.text).join("\n").replace(/\n\(\d+ pictures? attached\)$/, "").replace(/\n?\(file: [^)]*\)/g, "").trim();
    setLines((l) => l.slice(0, index));
    return { text, att };
  }, [api, busy, lines]);
  return { lines, chatId, busy, error, send, reset, open, edit };
}
