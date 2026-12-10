// Eclone presets, copied from the website (src/lib/video-edit/prompts.ts, the preset part): the tested edits shown in the Eclone panel. The prompt itself is built on the server.
import data from "./presets.json";

export const FEATURE_NAME = "Eclone";
type Preset = { name: string; group: string; mode: "O" | "M" | "R"; fill?: Record<string, string> };
export const PRESETS = (data as unknown as { presets: Preset[] }).presets;
export const findPreset = (name: string): Preset | undefined => PRESETS.find((p) => p.name === name);
