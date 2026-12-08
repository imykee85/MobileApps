// The open project (every studio makes things inside one) and the project list, shared by every screen.
import * as SecureStore from "expo-secure-store";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useApi } from "@/lib/api";
import type { Project } from "@/lib/types";

type Ctx = { projects: Project[]; loading: boolean; error: string; current: Project | null; select: (id: string) => void; refresh: () => Promise<void>; create: (name: string) => Promise<Project> };
const SessionCtx = createContext<Ctx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const api = useApi();
  const [projects, setProjects] = useState<Project[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const list = await api.get<Project[]>("/api/projects");
      setProjects(Array.isArray(list) ? list : []); setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load your projects."); }
    finally { setLoading(false); }
  }, [api]);
  useEffect(() => { refresh(); SecureStore.getItemAsync("eclipse-project").then((v) => { if (v) setCurrentId(v); }).catch(() => {}); }, [refresh]);

  const select = useCallback((id: string) => { setCurrentId(id); SecureStore.setItemAsync("eclipse-project", id).catch(() => {}); }, []);
  const create = useCallback(async (name: string) => {
    const p = await api.post<Project>("/api/projects", { name });
    await refresh(); select(p.id); return p;
  }, [api, refresh, select]);

  const live = useMemo(() => projects.filter((p) => !p.deletedAt), [projects]);
  const current = useMemo(() => live.find((p) => p.id === currentId) ?? live[0] ?? null, [live, currentId]);
  const value = useMemo<Ctx>(() => ({ projects: live, loading, error, current, select, refresh, create }), [live, loading, error, current, select, refresh, create]);
  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>;
}

export function useSession(): Ctx {
  const c = useContext(SessionCtx);
  if (!c) throw new Error("useSession outside SessionProvider");
  return c;
}
