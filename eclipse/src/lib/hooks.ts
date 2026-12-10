import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useApi } from "@/lib/api";
import type { Credits, Render } from "@/lib/types";

/** The balance shown in the credits pill: whole credits (the ledger counts tenths). */
export const credits = (ledger: number) => Math.round(ledger / 10);
export const shortNumber = (n: number) => (n >= 1_000_000 ? `${Math.floor(n / 100_000) / 10}M` : n >= 1000 ? `${Math.floor(n / 100) / 10}k` : String(n));

export function useCredits() {
  const api = useApi();
  const [data, setData] = useState<Credits | null>(null);
  const load = useCallback(() => api.get<Credits>("/api/credits").then(setData).catch(() => {}), [api]);
  useEffect(() => { load(); const id = setInterval(load, 60_000); return () => clearInterval(id); }, [load]);
  return { credits: data, reload: load };
}

/** Renders of the open project (or of every project when no id is given), newest first. Refreshes by itself while any render is still running. */
export function useRenders(opts: { projectId?: string | null; kind?: "image" | "video"; limit?: number; uploaded?: boolean; enabled?: boolean } = {}) {
  const api = useApi();
  const [items, setItems] = useState<Render[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const enabled = opts.enabled !== false;
  const q = new URLSearchParams();
  if (opts.projectId) q.set("projectId", opts.projectId);
  q.set("limit", String(opts.kind ? 100 : opts.limit ?? 40)); // the list holds both kinds, so a video or image screen reads the full page and filters
  if (opts.uploaded) q.set("uploaded", "1");
  const path = `/api/generations?${q.toString()}`;
  const pending = useRef(false);
  const load = useCallback(async () => {
    if (!enabled) return;
    try {
      const r = await api.get<{ items?: Render[] } | Render[]>(path);
      const list = Array.isArray(r) ? r : r.items ?? [];
      const filtered = opts.kind ? list.filter((x) => x.kind === opts.kind) : list;
      setItems(filtered); pending.current = filtered.some((x) => x.status === "pending"); setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load."); }
    finally { setLoading(false); }
  }, [api, path, opts.kind, enabled]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => { if (pending.current && AppState.currentState === "active") load(); }, 4000);
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") load(); });
    return () => { clearInterval(id); sub.remove(); };
  }, [load, enabled]);
  return { items, loading, error, reload: load };
}
