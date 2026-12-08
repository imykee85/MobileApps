// Calls the Eclipse server the way the website does, but signed with the Clerk session token (Authorization: Bearer ...) instead of a cookie.
// The server's routes are unchanged. A native request carries no browser Origin, so the cross-site write wall (src/lib/cross-site.ts on the web side) lets it through.
import { useAuth } from "@clerk/expo";
import { useCallback } from "react";
import { API_URL } from "@/lib/config";

export class ApiError extends Error {
  status: number;
  code?: string; // the server's own code, for example SUBSCRIBE or UPGRADE (the upgrade and subscribe pop-ups on the web)
  constructor(message: string, status: number, code?: string) { super(message); this.status = status; this.code = code; }
}

export function useApi() {
  const { getToken } = useAuth();
  const request = useCallback(async <T,>(method: string, path: string, body?: unknown): Promise<T> => {
    const token = await getToken();
    const res = await fetch(`${API_URL}${path}`, {
      method,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(typeof data?.error === "string" ? data.error : `Request failed (${res.status})`, res.status, typeof data?.code === "string" ? data.code : undefined);
    return data as T;
  }, [getToken]);
  return {
    get: useCallback(<T,>(path: string) => request<T>("GET", path), [request]),
    post: useCallback(<T,>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}), [request]),
  };
}
