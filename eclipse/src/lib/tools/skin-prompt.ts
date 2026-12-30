// Skin Enhancer: one portrait comes back with natural, realistic skin and the same person. Three versions (Faithful, Creative, Flexible), a few
// sliders, and for Flexible a choice of what to optimise for. The server words it (src/lib/instructions/skin.ts). The name lives here.
export const FEATURE_NAME = "Skin Enhancer";

export type SkinVersion = "faithful" | "creative" | "flexible";
export type SkinPreset = "skin" | "everything" | "light" | "real" | "nomakeup";

export const VERSIONS: { id: SkinVersion; label: string; blurb: string }[] = [
  { id: "faithful", label: "Faithful", blurb: "Keeps the original as it is and adds natural skin texture" },
  { id: "creative", label: "Creative", blurb: "A quick, more expressive result with more clarity and contrast" },
  { id: "flexible", label: "Flexible", blurb: "A balance of true to the original and gentle improvement" },
];

export const PRESETS: { id: SkinPreset; label: string }[] = [
  { id: "skin", label: "Enhance skin" },
  { id: "everything", label: "Enhance everything" },
  { id: "light", label: "Improve light" },
  { id: "real", label: "Transform to real" },
  { id: "nomakeup", label: "No makeup" },
];

export type SkinSettings = { version: SkinVersion; preset: SkinPreset; detail: number; sharpen: number; grain: number };
export const DEFAULT_SKIN: SkinSettings = { version: "flexible", preset: "skin", detail: 75, sharpen: 0, grain: 2 };

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
export const clean = (s: SkinSettings): SkinSettings => ({
  version: VERSIONS.some((v) => v.id === s.version) ? s.version : "flexible",
  preset: PRESETS.some((p) => p.id === s.preset) ? s.preset : "skin",
  detail: clamp(s.detail), sharpen: clamp(s.sharpen), grain: clamp(s.grain),
});
