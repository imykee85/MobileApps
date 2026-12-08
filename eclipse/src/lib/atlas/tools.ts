// The tools a screen offers Atlas. Each screen lists what it can do right now (with why not, when it cannot) and runs one when the person approves a button.
// Atlas only PROPOSES (the use_tool tool); the screen runs the tool exactly as if the person had pressed its button.
export type ToolDef = { id: string; label: string; does: string; params?: string; ready: boolean; reason?: string };

/** One plain line per tool for the model: `id | label | what it does | params | ready / NOT ready: why`. The server reads the id before the first bar. */
export function toolLines(defs: ToolDef[]): string[] {
  return defs.map((d) => [d.id, d.label, d.does.replace(/\|/g, "/"), d.params ? `params: ${d.params.replace(/\|/g, "/")}` : "", d.ready ? "ready" : `NOT ready: ${d.reason ?? "not available now"}`].filter(Boolean).join(" | "));
}
