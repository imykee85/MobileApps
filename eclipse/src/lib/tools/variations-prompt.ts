// Variations: one reference picture in, a set of controlled variations out. Four modes (Reframe, Storyboard, People, Custom).
// The page picks a mode, its options and a grid size; the server words ONE request per cell (src/lib/instructions/variations.ts). Each cell is its own render from the
// same picture, so a failed cell never spoils the others. The name lives here.
export const FEATURE_NAME = "Variations";

export const GRIDS = ["1x2", "2x1", "2x2", "2x3", "3x2", "2x4", "4x2", "3x3"] as const;
export type GridId = (typeof GRIDS)[number];
export const gridCount = (g: GridId) => { const [a, b] = g.split("x").map(Number); return a * b; };
export const MAX_CELLS = 9;

export type ModeId = "reframe" | "storyboard" | "people" | "custom";
export type PeopleId = "demographics" | "expressions" | "age";
export const MODES: { id: ModeId; label: string; hint: string }[] = [
  { id: "reframe", label: "Reframe", hint: "Create different angles and perspectives of your image." },
  { id: "storyboard", label: "Storyboard", hint: "Generate a cinematic storyboard." },
  { id: "people", label: "People", hint: "Vary facial features, expressions, and demographics." },
  { id: "custom", label: "Custom", hint: "Generate custom variations based on your prompt." },
];
export const PEOPLE: { id: PeopleId; label: string; hint: string }[] = [
  { id: "demographics", label: "Demographics", hint: "Explore different ethnicities and genders while maintaining the original composition." },
  { id: "expressions", label: "Expressions", hint: "Generate variations with different facial expressions." },
  { id: "age", label: "Age", hint: "Generate variations with different ages." },
];

export const PERSPECTIVES: { id: string; label: string }[] = [
  { id: "ext_long", label: "Ext. long shot" },
  { id: "long", label: "Long shot" },
  { id: "closeup", label: "Closeup" },
  { id: "medium_long", label: "Medium long" },
  { id: "ext_closeup", label: "Extreme closeup" },
  { id: "low", label: "Low angle" },
  { id: "back", label: "Back view" },
  { id: "med_closeup", label: "Med. closeup" },
  { id: "high", label: "High angle" },
  { id: "ots", label: "OTS" },
  { id: "wide", label: "Wide" },
  { id: "pov", label: "POV" },
  { id: "aerial", label: "Aerial" },
  { id: "eye", label: "Eye level" },
  { id: "profile", label: "Profile" },
  { id: "three_q", label: "3/4 view" },
];
export const defaultPerspectives = (n: number) => PERSPECTIVES.slice(0, n).map((p) => p.id);

// Lists are plain data so they can be edited without touching the logic.
export const ETHNICITIES = ["South Asian", "East Asian", "Southeast Asian", "Middle Eastern", "North African", "Sub-Saharan African", "East African", "West African", "European", "Scandinavian", "Slavic", "Mediterranean", "Hispanic/Latino", "Mestizo", "Caribbean", "Pacific Islander", "Indigenous/Native American", "Central Asian", "Japanese", "Korean", "Chinese", "Indian", "Persian", "Arab", "Multiracial"];
export type GenderId = "male" | "female" | "both";
export const GENDERS: { id: GenderId; label: string }[] = [{ id: "male", label: "Male" }, { id: "female", label: "Female" }, { id: "both", label: "Both" }];

export type VarState = {
  mode: ModeId; grid: GridId;
  perspectives: string[]; // reframe
  narrative: string; auto: boolean; // storyboard
  people: PeopleId; ethnicities: string[]; gender: GenderId; // people
  custom: string; note?: string;
  ratio: string; tier: string; // aspect ratio ("auto" follows the reference) and quality
};
export const initialState = (): VarState => ({ mode: "reframe", grid: "2x2", perspectives: defaultPerspectives(4), narrative: "", auto: true, people: "expressions", ethnicities: [], gender: "both", custom: "", ratio: "auto", tier: "2k" });

/** The long edge in pixels of each quality tier, to show what a picture will measure. */
export const TIER_EDGE: Record<string, number> = { "1k": 1024, "1.5k": 1536, "2k": 2048, "4k": 4096 };
const COMMON = ["1:1", "4:3", "3:4", "5:4", "4:5", "3:2", "2:3", "16:9", "9:16"];
/** The aspect ratios on offer: Auto (the reference's own) and the usual ones the model can make. */
export const ratioChoices = (modelRatios: string[]) => ["auto", ...COMMON.filter((r) => modelRatios.includes(r))];
/** About how big each picture will be, as "2048 x 1365", or "" when the shape follows a picture whose size is not known. */
export function pixelsFor(tier: string, ratio: string, ref?: { w: number; h: number } | null): string {
  const edge = TIER_EDGE[tier] ?? 2048;
  let w: number, h: number;
  if (ratio === "auto") { if (!ref) return ""; w = ref.w; h = ref.h; } else { const [a, b] = ratio.split(":").map(Number); if (!a || !b) return ""; w = a; h = b; }
  const k = edge / Math.max(w, h);
  return `${Math.round(w * k)} x ${Math.round(h * k)}`;
}

/** Split a storyboard text into one scene per line ("Scene 1: ..." prefixes are dropped). */
export function parseScenes(text: string): string[] {
  return text.split(/\r?\n|;/).map((l) => l.replace(/^\s*(scene\s*\d+|\d+)\s*[:.)-]\s*/i, "").trim()).filter(Boolean);
}
/** Why the current choices cannot run yet, or "" when they can. */
export function problem(s: VarState, consent: boolean): string {
  const n = gridCount(s.grid);
  if (n > MAX_CELLS) return "Choose a smaller grid.";
  if (s.mode === "reframe" && s.perspectives.length !== n) return `Choose ${n} perspectives (you have ${s.perspectives.length}).`;
  if (s.mode === "storyboard" && !s.auto) { const k = parseScenes(s.narrative).length; if (k !== n) return `This grid needs ${n} scenes and you wrote ${k}. One scene per line.`; }
  if (s.mode === "people" && !consent) return "Confirm the picture is yours or the person agreed.";
  if (s.mode === "people" && s.people === "demographics" && s.ethnicities.length !== n) return `Choose ${n} ethnicities (you have ${s.ethnicities.length}).`;
  if (s.mode === "custom" && !s.custom.trim()) return "Describe the variations you want.";
  return "";
}
