// @names in a prompt box (copied from the web's src/lib/mentions.ts): the names used in a finished prompt, and the assets behind them.
/** The @name being typed just before the caret (its start and the text typed so far), or null. */
export function activeMention(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret);
  const m = /(^|\s)@([a-z0-9_-]{0,32})$/i.exec(before);
  if (!m) return null;
  return { start: caret - m[2].length - 1, query: m[2].toLowerCase() };
}

/** Replaces the @name being typed with the chosen name and a space, and returns the new text and caret. */
export function applyMention(text: string, caret: number, name: string): { text: string; caret: number } {
  const at = activeMention(text, caret);
  if (!at) return { text, caret };
  const next = `${text.slice(0, at.start)}@${name} ${text.slice(caret)}`;
  return { text: next, caret: at.start + name.length + 2 };
}

export function mentionNames(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/(^|\s)@([a-z0-9][a-z0-9_-]{0,31})\b/gi)) {
    const n = m[2].toLowerCase();
    if (!out.includes(n)) out.push(n);
  }
  return out;
}

type Found = { name: string; kind: "upload" | "render" | "audio"; id: string; media?: "image" | "video" | "sound" };
export type Named = { pics: { type: "upload" | "render"; id: string }[]; clips: { id: string }[]; error?: string };

/** The pictures and clips named in a prompt, or the reason one cannot be used. Sounds do not belong in an image. */
export async function resolveMentions(api: { get: <T>(p: string) => Promise<T> }, text: string): Promise<Named> {
  const names = mentionNames(text);
  if (!names.length) return { pics: [], clips: [] };
  const res = await api.get<{ found?: Found[]; missing?: string[] }>(`/api/tags/resolve?names=${encodeURIComponent(names.join(","))}`).catch(() => null);
  if (!res) return { pics: [], clips: [], error: "Could not read your @names. Try again." };
  const found = res.found ?? [];
  const bad = [...(res.missing ?? []).map((n) => `@${n} is not named yet`), ...found.filter((f) => f.kind === "audio").map((f) => `@${f.name} is a sound`)];
  if (bad.length) return { pics: [], clips: [], error: `${bad.join(", ")}. Name a picture or video in Assets first.` };
  return {
    pics: found.filter((f) => f.kind === "upload" || f.media === "image").map((f) => ({ type: f.kind === "upload" ? "upload" as const : "render" as const, id: f.id })),
    clips: found.filter((f) => f.kind === "render" && f.media === "video").map((f) => ({ id: f.id })),
  };
}
