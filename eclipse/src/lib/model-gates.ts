// Which models are switched on. A new model is built with `gate` and stays off until the owner turns it on at /admin/models; any model can be turned off there. No deploy is
// needed. This file only holds the answer, so the browser and the server share it: the server fills it from the database (model-switch.ts), the browser from the
// settings the studios already ask for (GET /api/video/config). Until it is filled, gated models stay hidden.
let on = new Set<string>(), off = new Set<string>(), version = 0;
/** Goes up with every answer, so a list worked out from the switches knows when to work it out again. */
export const gatesVersion = () => version;
export type Gates = { on: string[]; off: string[] };
const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
export function setGates(g: { on?: unknown; off?: unknown } | null | undefined): void { if (!g) return; on = new Set(list(g.on)); off = new Set(list(g.off)); version++; }
export const gates = (): Gates => ({ on: [...on], off: [...off] });
/** A way of using a new model that was not part of its paid test has a switch of its own, `<model>+<mode>`, and is off until it is turned on. */
export type Mode = "frames" | "refs" | "clips" | "edits" | "large" | "voices" | "picture" | "video" | "dub" | "split" | "upscale" | "mask" | "layers" | "svg";
export const MODE_NAMES: Record<Mode, string> = { frames: "Start and end frame", refs: "Reference pictures", clips: "Reference clips and sounds", edits: "Edit and extend", large: "4K and larger", voices: "Scene with voices", picture: "Scene from a picture", video: "Sound for video", dub: "Dub video", split: "Split tracks", upscale: "Upscale", mask: "Retouch a selected area", layers: "Split into layers", svg: "Layered SVG" };
export const modeOpen = (id: string, mode: Mode): boolean => on.has(`${id}+${mode}`);
export const gateOpen = (id: string, gated: boolean): boolean => (gated ? on.has(id) : !off.has(id));
