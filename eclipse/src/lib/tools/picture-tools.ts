import type { ImageModel as PublicModel } from "@/lib/types";

// Image Studio's picture tools (Upscale, Remove background, Relight, Change camera). Each is an EDIT: the picture goes in as the
// only ingredient, with a fixed instruction (src/lib/instructions/tools.ts, server only), to the best picture-editing model this account can run, and comes back as a new
// image in the same aspect ratio ("auto" follows the first ingredient). Nothing is changed in place: the original stays.
export type ToolId = "upscale" | "removebg" | "relight" | "camera";
export type ToolOption = { id: string; label: string };

export const RELIGHT: ToolOption[] = [
  { id: "golden", label: "Golden hour" },
  { id: "studio", label: "Studio softbox" },
  { id: "noir", label: "Dramatic" },
  { id: "neon", label: "Neon night" },
  { id: "overcast", label: "Overcast" },
  { id: "rim", label: "Rim light" },
];

export const CAMERA: ToolOption[] = [
  { id: "close", label: "Close-up" },
  { id: "wide", label: "Wide shot" },
  { id: "low", label: "Low angle" },
  { id: "high", label: "High angle" },
  { id: "top", label: "Top-down" },
  { id: "side", label: "Side profile" },
  { id: "back", label: "From behind" },
];

export const TOOL_LABEL: Record<ToolId, string> = { upscale: "Upscale", removebg: "Remove background", relight: "Relight", camera: "Change camera" };

// Best editing models first (strongest at keeping identity and detail while following an instruction).
const ORDER = ["nano_banana_pro", "gpt_image_2_5_sunburst", "gpt_image_2_5_flare", "seedream_5_pro", "nano_banana_2", "nano_banana_2_1", "qwen_image_3_edit", "seedream_5_flash", "seedream_4_5", "grok_image_2", "gpt_image_1_5", "ads_studio"];

/** The model a tool uses: the first editing model on the list this account can run, else any model that takes a picture. Upscale prefers one that makes 4K. */
export function toolModel(models: PublicModel[], tool: ToolId): PublicModel | null {
  const usable = models.filter((m) => m.maxReferences >= 1);
  const ranked = [...ORDER.map((id) => usable.find((m) => m.id === id)).filter((m): m is PublicModel => !!m), ...usable.filter((m) => !ORDER.includes(m.id))];
  if (tool === "upscale") return ranked.find((m) => m.resolutions.includes("4k")) ?? ranked.find((m) => m.resolutions.includes("2k")) ?? ranked[0] ?? null;
  return ranked[0] ?? null;
}

/** The quality tier a tool asks for: the highest the model makes for Upscale, else 2K where offered (a tool result should not be smaller than the picture). */
export function toolTier(m: PublicModel, tool: ToolId): string {
  const r = m.resolutions;
  if (tool === "upscale") return r.includes("4k") ? "4k" : r.includes("2k") ? "2k" : r.includes("1080p") ? "1.5k" : "1k";
  return r.includes("2k") ? "2k" : r.includes("1080p") ? "1.5k" : "1k";
}
