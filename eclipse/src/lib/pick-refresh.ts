// Kept pictures and clips carry signed links that expire after about ten minutes. When the app opens again
// they are given fresh links from the account, matched by id, so restored thumbnails show again.
import { useEffect, useRef } from "react";

type Api = { get: <T>(path: string) => Promise<T> };
type Keep = { id: string; url?: string };

async function freshLinks(api: Api): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  try {
    const u = await api.get<{ items?: { id: string; imageUrl?: string | null }[] }>("/api/uploads");
    for (const x of u.items ?? []) if (x.imageUrl) map.set(x.id, x.imageUrl);
  } catch { /* keep what we have */ }
  try {
    const g = await api.get<{ items?: { id: string; imageUrl?: string | null }[] }>("/api/generations?limit=100");
    for (const x of g.items ?? []) if (x.imageUrl) map.set(x.id, x.imageUrl);
  } catch { /* keep what we have */ }
  return map;
}

// Runs once after kept items come back from storage: swaps in fresh links for the same ids.
export function useFreshKeptLinks<T extends Keep>(api: Api, items: T[], set: (v: (c: T[]) => T[]) => void) {
  const done = useRef(false);
  const count = items.length;
  useEffect(() => {
    if (done.current || count === 0) return;
    done.current = true;
    void freshLinks(api).then((map) => {
      if (map.size === 0) return;
      set((c) => c.map((p) => (map.has(p.id) ? { ...p, url: map.get(p.id) } : p)));
    });
  }, [count, api, set]);
}

// A fresh signed link for one finished picture (kept sessions reopen with an old one).
export async function freshRenderLink(api: Api, id: string): Promise<string | null> {
  const map = await freshLinks(api);
  return map.get(id) ?? null;
}

/** The same pictures with links that work now (a chat keeps the ones it was sent with). */
export async function withFreshLinks<T extends Keep>(api: Api, items: T[]): Promise<T[]> {
  if (!items.length) return items;
  const map = await freshLinks(api);
  return items.map((p) => (map.has(p.id) ? { ...p, url: map.get(p.id) } : p));
}
