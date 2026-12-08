// Upscale: presets, sizes and prices. Pure functions, no network. The maker's own names stay in here; people see "Auto", "Faithful" and "Creative".
// Source of every number: the owner's Topaz docs pack (docs/topaz.md). Prices are credits of the maker; Eclipse turns them into dollars with the
// Config value TOPAZ_CREDIT_USD (NOT guessed: with it unset, Upscale stays switched off) and then into Eclipse credits at cost, rounded up to the cent.
export type Preset = "auto" | "faithful" | "creative";
export const PRESETS: Preset[] = ["auto", "faithful", "creative"];
export const PRESET_LABEL: Record<Preset, string> = { auto: "Auto", faithful: "Faithful", creative: "Creative" };
export const PRESET_HINT: Record<"image" | "video", Record<Preset, string>> = {
  image: { auto: "Best overall: sharper and richer", faithful: "Stays true to the original", creative: "Adds new detail, best for AI pictures" },
  video: { auto: "Best for AI video", faithful: "Stays true to the footage", creative: "Adds new detail, prompt-guided" },
};

