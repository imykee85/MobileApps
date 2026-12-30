// Starting images, the same request the web app's Image Studio sends (POST /api/generate, one request per image).
import type { ImageModel } from "@/lib/types";

export const RATIOS = ["1:1", "3:4", "4:3", "9:16", "16:9", "auto"];
export const TIERS = [{ id: "1k", label: "1K" }, { id: "2k", label: "2K" }, { id: "4k", label: "4K" }, { id: "8k", label: "8K" }];
/** The sizes to list for a model: 8K only where it exists, and a size the maker enlarges to says so. */
export function tiersFor(m: ImageModel | null): { id: string; label: string }[] {
  const from = TIERS.findIndex((t) => t.id === m?.upscaledFrom);
  return TIERS.filter((t) => t.id !== "8k" || !!m?.resolutions.includes("8k")).map((t) => (from >= 0 && TIERS.indexOf(t) > from ? { ...t, label: `${t.label} upscaled` } : t));
}

export function tierResolution(resolutions: string[], tier: string): string | undefined {
  if (resolutions.includes(tier)) return tier;
  if (tier === "1k" && resolutions.includes("720p")) return "720p";
  if (tier === "2k" && resolutions.includes("1080p")) return "1080p";
  return undefined;
}

export function pickModel(models: ImageModel[], chosen: ImageModel | null, ratio: string, tier: string, refs: number): ImageModel | null {
  if (chosen) return chosen;
  const fits = models.filter((m) => m.autoPick && !m.requiresReference && m.maxReferences >= refs && (ratio === "auto" || m.ratios.includes(ratio)) && (!m.resolutions.length || !!tierResolution(m.resolutions, tier)));
  const tested = fits.filter((m) => m.verified);
  const pool = tested.length ? tested : fits;
  return pool[Math.floor(Math.random() * pool.length)] ?? models[0] ?? null;
}

/** One image's price in ledger units (tenths of a credit), or null when the model has no price. */
export function price(m: ImageModel | null, tier: string): number | null {
  const t = m?.prices;
  if (!m || !t) return null;
  const res = m.resolutions.length ? tierResolution(m.resolutions, tier) : undefined;
  const key = res && t[res] != null ? res : t.default != null ? "default" : m.defaultResolution && t[m.defaultResolution] != null ? m.defaultResolution : Object.keys(t)[0];
  return key ? t[key] ?? null : null;
}
export const creditsText = (ledger: number) => { const c = ledger / 10; return Number.isInteger(c) ? String(c) : c.toFixed(1); };
