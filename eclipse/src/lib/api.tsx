// Calls the Eclipse server the way the website does, but signed with the Clerk session token (Authorization: Bearer ...) instead of a cookie.
// The server's routes are unchanged. A native request carries no browser Origin, so the cross-site write wall (src/lib/cross-site.ts on the web side) lets it through.
import { useAuth } from "@clerk/expo";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { API_URL } from "@/lib/config";

export class ApiError extends Error {
  status: number;
  code?: string; // the server's own code, for example SUBSCRIBE or UPGRADE (the upgrade and subscribe pop-ups on the web)
  data?: Record<string, unknown>;
  constructor(message: string, status: number, code?: string, data?: Record<string, unknown>) { super(message); this.status = status; this.code = code; this.data = data; }
}

export function useApi() {
  const { getToken: gt } = useAuth();
  // The helper object below must keep one identity for the life of the screen: screens list it in effect dependencies, and a new object each render made them reload in a loop.
  const tokenRef = useRef(gt);
  tokenRef.current = gt;
  const getToken = useCallback(() => tokenRef.current(), []);
  const headers = useCallback(async (extra?: Record<string, string>) => {
    const token = await getToken();
    return { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extra };
  }, [getToken]);
  const request = useCallback(async <T,>(method: string, path: string, body?: unknown): Promise<T> => {
    const res = await fetch(`${API_URL}${path}`, {
      method,
      headers: await headers(body === undefined ? undefined : { "Content-Type": "application/json" }),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(typeof data?.error === "string" ? data.error : `Request failed (${res.status})`, res.status, typeof data?.code === "string" ? data.code : undefined, data);
    return data as T;
  }, [headers]);
  const upload = useCallback(async <T,>(path: string, form: FormData): Promise<T> => {
    const res = await fetch(`${API_URL}${path}`, { method: "POST", headers: await headers(), body: form });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(typeof data?.error === "string" ? data.error : `Upload failed (${res.status})`, res.status, typeof data?.code === "string" ? data.code : undefined, data);
    return data as T;
  }, [headers]);
  // Pictures and files that need the sign-in header (thumbnails, file streams): hand this to <Image source={...}> or a player.
  const authSource = useCallback(async (path: string) => ({ uri: `${API_URL}${path}`, headers: await headers() }), [headers]);
  return useMemo(() => ({
    get: <T,>(path: string) => request<T>("GET", path),
    post: <T,>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
    patch: <T,>(path: string, body?: unknown) => request<T>("PATCH", path, body ?? {}),
    del: <T,>(path: string) => request<T>("DELETE", path),
    put: <T,>(path: string, body?: unknown) => request<T>("PUT", path, body ?? {}),
    upload, authSource, headers, getToken,
  }), [request, upload, authSource, headers, getToken]);
}

export const errText = (e: unknown, fallback = "Something went wrong. Please try again.") => (e instanceof Error && e.message ? e.message : fallback);

/** The sign-in header as a value, kept fresh, so a picture's source can carry it straight from render (expo-image takes `headers`). One provider near the root refreshes it; every tile just reads it. */
const AuthHeadersCtx = createContext<Record<string, string> | undefined>(undefined);
export function AuthHeadersProvider({ children }: { children: ReactNode }) {
  const { getToken } = useAuth();
  const [h, setH] = useState<Record<string, string> | undefined>();
  useEffect(() => {
    let live = true;
    const load = () => getToken().then((tk) => { if (live && tk) setH((c) => (c?.Authorization === `Bearer ${tk}` ? c : { Authorization: `Bearer ${tk}` })); }).catch(() => {});
    load();
    const id = setInterval(load, 45_000);
    return () => { live = false; clearInterval(id); };
  }, [getToken]);
  return <AuthHeadersCtx.Provider value={h}>{children}</AuthHeadersCtx.Provider>;
}
export const useAuthHeaders = () => useContext(AuthHeadersCtx);
