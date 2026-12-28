import { onAtlasDone } from "@/lib/atlas/store";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useApi } from "@/lib/api";
import type { Credits, Render } from "@/lib/types";

/** The balance shown in the credits pill: whole credits (the ledger counts tenths). */
export const credits = (ledger: number) => Math.round(ledger / 10);
export const shortNumber = (n: number) => (n >= 1_000_000 ? `${Math.floor(n / 100_000) / 10}M` : n >= 1000 ? `${Math.floor(n / 100) / 10}k` : String(n));

const creditReaders = new Set<() => unknown>();
/** Every balance on screen is read again (pull to refresh). */
export const pingCredits = () => creditReaders.forEach((f) => f());

export function useCredits() {
  const api = useApi();
  const [data, setData] = useState<Credits | null>(null);
  const load = useCallback(() => api.get<Credits>("/api/credits").then(setData).catch(() => {}), [api]);
  useEffect(() => { load(); const id = setInterval(load, 60_000); const off = onAtlasDone(load); creditReaders.add(load); return () => { creditReaders.delete(load); clearInterval(id); off(); }; }, [load]);
  return { credits: data, reload: load };
}

/** Renders of the open project (or of every project when no id is given), newest first. Refreshes by itself while any render is still running. */
export function useRenders(opts: { projectId?: string | null; kind?: "image" | "video"; limit?: number; uploaded?: boolean; enabled?: boolean } = {}) {
  const api = useApi();
  const [items, setItems] = useState<Render[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { kind, limit = 40, enabled = true } = opts;
  const want = kind ? 100 : limit; // the list holds both kinds, so a video or image screen reads the full page and filters
  const q = new URLSearchParams();
  if (opts.projectId) q.set("projectId", opts.projectId);
  q.set("limit", String(want));
  if (opts.uploaded) q.set("uploaded", "1");
  const path = `/api/generations?${q.toString()}`;
  const pending = useRef(false);
  const round = useRef(0); // only the newest question is shown: a slow answer about the project that was open before is dropped
  const load = useCallback(async () => {
    if (!enabled) return;
    const mine = ++round.current;
    try {
      // The server sends at most 100 at a time; for more, keep asking for the page older than the last one (`before`) until the wanted count is reached.
      let list: Render[] = [];
      for (let guard = 0; guard < 8; guard++) {
        const r = await api.get<{ items?: Render[] } | Render[]>(guard === 0 ? path : `${path}&before=${encodeURIComponent(list[list.length - 1].createdAt)}`);
        const page = Array.isArray(r) ? r : r.items ?? [];
        list = [...list, ...page];
        if (page.length < 100 || list.length >= want) break;
      }
      list = list.slice(0, Math.max(want, 1));
      if (mine !== round.current) return;
      const filtered = kind ? list.filter((x) => x.kind === kind) : list;
      setItems(filtered); pending.current = filtered.some((x) => x.status === "pending"); setError("");
    } catch (e) { if (mine === round.current) setError(e instanceof Error ? e.message : "Could not load."); }
    finally { if (mine === round.current) setLoading(false); }
  }, [api, path, kind, want, enabled]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => { if (pending.current && AppState.currentState === "active") load(); }, 4000);
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") load(); });
    return () => { clearInterval(id); sub.remove(); };
  }, [load, enabled]);
  return { items, loading, error, reload: load };
}
