// A memory file's text as lines: a .json file may hold a list of strings or of {text|memory|content} objects (the web's memoryFileToText).
export function memoryFileToText(name: string, raw: string): string {
  if (/\.json$/i.test(name)) {
    try {
      const data = JSON.parse(raw);
      const list = Array.isArray(data) ? data : Array.isArray(data?.memories) ? data.memories : null;
      if (list) {
        const lines = list.map((x: unknown) => (typeof x === "string" ? x : x && typeof x === "object" ? String((x as Record<string, unknown>).text ?? (x as Record<string, unknown>).memory ?? (x as Record<string, unknown>).content ?? "") : "")).map((l: string) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
        if (lines.length) return lines.join("\n");
      }
    } catch {}
  }
  return raw;
}
