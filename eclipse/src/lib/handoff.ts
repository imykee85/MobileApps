// A message that Skills or Tools hands to Core to send at once. It is kept in memory, not in the screen's address: an address can be opened by any link outside the app and is opened again after a restart,
// and either would send the message (and spend credits) without the person asking.
export type CoreMessage = { text: string; /** pictures picked with it: a render's id, or `up_` and an upload's id */ attach: string[] };
let waiting: CoreMessage | null = null;
export const handToCore = (m: CoreMessage) => { waiting = m; };
export const takeForCore = (): CoreMessage | null => { const m = waiting; waiting = null; return m; };

// Work that moves from one screen to the next with everything that belongs to it: the words, the pictures, the clip. Taken once, when that screen opens; it takes the place of what was
// left in its box. The same as the website's src/lib/handoff.ts.
export type Carried = { type: "upload" | "render"; id: string; label: string; url?: string };
export type Handoff = { prompt?: string; /** the picture a video opens on */ start?: Carried; pictures?: Carried[]; clip?: { id: string; label: string } };
type Screen = "image" | "video" | "prompts";
let held: Partial<Record<Screen, Handoff>> = {};
export const handOver = (to: Screen, what: Handoff) => { held[to] = what; };
export const takeHandoff = (to: Screen): Handoff | null => { const h = held[to] ?? null; delete held[to]; return h; };
/** Somebody else is using the phone now: nothing of the last person is carried on. */
export function forgetHandoffs(): void { waiting = null; held = {}; }
