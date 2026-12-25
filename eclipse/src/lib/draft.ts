// Text left in a prompt box is kept on the phone and comes back on the next visit, like the web's use-draft-text.ts. Cleared when the message is sent (the box is emptied).
import { File, Paths } from "expo-file-system";
import { useCallback, useEffect, useRef, useState } from "react";

export function useDraftText(key: string): [string, (v: string | ((c: string) => string)) => void] {
  const [text, setTextState] = useState("");
  const latest = useRef("");
  latest.current = text;
  const file = useRef(new File(Paths.document, `.draft-${key}.txt`));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => { try { if (file.current.exists) { const v = file.current.textSync(); if (v) setTextState((c) => c || v); } } catch { /* nothing saved */ } }, []);
  const setText = useCallback((v: string | ((c: string) => string)) => {
    const next = typeof v === "function" ? v(latest.current) : v;
    latest.current = next;
    setTextState(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { try { if (!file.current.exists) file.current.create(); file.current.write(next); } catch { /* ignore */ } }, 600);
  }, []);
  return [text, setText];
}

// A list kept the same way (pictures, clips, files waiting to go with the next message). Stored as JSON; cleared when the list is emptied.
export function useDraftList<T>(key: string): [T[], (v: T[] | ((c: T[]) => T[])) => void] {
  const [items, setItems] = useState<T[]>([]);
  const latest = useRef<T[]>([]);
  latest.current = items;
  const file = useRef(new File(Paths.document, `.draft-${key}.json`));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => { try { if (file.current.exists) { const v = JSON.parse(file.current.textSync()) as T[]; if (Array.isArray(v) && v.length) setItems((c) => (c.length ? c : v)); } } catch { /* nothing saved */ } }, []);
  const set = useCallback((v: T[] | ((c: T[]) => T[])) => {
    const next = typeof v === "function" ? v(latest.current) : v;
    latest.current = next;
    setItems(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { try { if (!file.current.exists) file.current.create(); file.current.write(JSON.stringify(next)); } catch { /* ignore */ } }, 600);
  }, []);
  return [items, set];
}

// A single kept item (a start frame, an end frame), stored as a one-item list.
export function useDraftOne<T>(key: string): [T | null, (v: T | null | ((c: T | null) => T | null)) => void] {
  const [list, set] = useDraftList<T>(key);
  const value = list[0] ?? null;
  const setOne = useCallback((v: T | null | ((c: T | null) => T | null)) => {
    set((c) => {
      const next = typeof v === "function" ? (v as (c: T | null) => T | null)(c[0] ?? null) : (v as T | null);
      return next ? [next] : [];
    });
  }, [set]);
  return [value, setOne];
}
