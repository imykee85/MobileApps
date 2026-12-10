// Chats kept in the account, like the web's (src/lib/chat-sync.ts): one text per key at /api/chat-state, the newest write wins. Used by Prompts and Treatment.
type Api = { get: <T>(p: string) => Promise<T>; put: <T>(p: string, b?: unknown) => Promise<T> };

export async function readKey<T>(api: Api, key: string, fallback: T): Promise<T> {
  try { const r = await api.get<{ value?: string }>(`/api/chat-state?key=${encodeURIComponent(key)}`); return r.value ? (JSON.parse(r.value) as T) : fallback; } catch { return fallback; }
}

const timers = new Map<string, ReturnType<typeof setTimeout>>();
/** Saves a value 1.5 s after the last change to the same key. */
export function writeKey(api: Api, key: string, value: unknown) {
  const old = timers.get(key); if (old) clearTimeout(old);
  timers.set(key, setTimeout(() => { timers.delete(key); void api.put("/api/chat-state", { key, value: JSON.stringify(value), clientAt: Date.now() }).catch(() => {}); }, 1500));
}
