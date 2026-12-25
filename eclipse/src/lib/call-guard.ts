// A safety stop for the app's own mistakes: a request that repeats itself without end is held back on the phone, so it can never flood the server or get this phone refused (as build 44 did).
// The app's busiest honest request (a list watched while something is being made, on a few screens at once) stays well under this, and it is half of what the server's firewall allows.
export const MAX_SAME = 60, WINDOW_MS = 60_000;
export function callGuard(max = MAX_SAME, windowMs = WINDOW_MS, now: () => number = Date.now) {
  const seen = new Map<string, number[]>();
  /** Whether this request may go out. */
  return (method: string, path: string): boolean => {
    const key = `${method} ${path}`, at = now();
    const times = (seen.get(key) ?? []).filter((x) => at - x < windowMs);
    const ok = times.length < max;
    if (ok) times.push(at);
    if (seen.size > 300) seen.clear();
    seen.set(key, times);
    return ok;
  };
}
