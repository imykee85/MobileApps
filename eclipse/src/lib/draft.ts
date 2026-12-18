// Text left in a prompt box is kept on the phone and comes back on the next visit, like the web's use-draft-text.ts. Cleared when the message is sent (the box is emptied).
import { File, Paths } from "expo-file-system";
import { useCallback, useEffect, useRef, useState } from "react";

export function useDraftText(key: string): [string, (v: string | ((c: string) => string)) => void] {
  const [text, setTextState] = useState("");
  const latest = useRef("");
  latest.current = text;
  const file = useRef(new File(Paths.document, `draft-${key}.txt`));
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
