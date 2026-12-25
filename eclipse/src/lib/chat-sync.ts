// Chats kept in the account, like the web's (src/lib/chat-sync.ts): one text per key at /api/chat-state, the newest write wins. Used by Atlas, Prompts and Treatment.
type Api = { get: <T>(p: string) => Promise<T>; put: <T>(p: string, b?: unknown) => Promise<T> };

// A chat that could not be read is never written: saving over it would lose what the account holds.
const read = new Set<string>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
let person = 0; // goes up when another person signs in, so nothing of the last one is read or saved after that
const RETRY_MS = [2_000, 4_000, 8_000, 15_000, 30_000, 60_000];

/** What the account holds under a key, or `empty` when there is nothing yet. Keeps trying while there is no connection; null when it could not be read at all. */
export async function readKey<T>(api: Api, key: string, empty: T): Promise<T | null> {
  const mine = person;
  for (let tries = 0; ; tries++) {
    try {
      const r = await api.get<{ value?: string }>(`/api/chat-state?key=${encodeURIComponent(key)}`);
      if (mine !== person) return null;
      read.add(key);
      try { return r.value ? (JSON.parse(r.value) as T) : empty; } catch { return empty; }
    } catch (e) {
      if (mine !== person) return null;
      const status = (e as { status?: number }).status ?? 0;
      if (status === 404) { read.add(key); return empty; }
      if (tries >= RETRY_MS.length || (status >= 400 && status < 500 && status !== 401 && status !== 429)) return null;
      await new Promise((r) => setTimeout(r, RETRY_MS[tries]));
      if (mine !== person) return null;
    }
  }
}

/** Saves a value 1.5 s after the last change to the same key. */
export function writeKey(api: Api, key: string, value: unknown) {
  if (!read.has(key)) return;
  clearTimeout(timers.get(key));
  timers.set(key, setTimeout(() => { timers.delete(key); void api.put("/api/chat-state", { key, value: JSON.stringify(value), clientAt: Date.now() }).catch(() => {}); }, 1500));
}

export function forgetChats() { person++; read.clear(); for (const t of timers.values()) clearTimeout(t); timers.clear(); }
