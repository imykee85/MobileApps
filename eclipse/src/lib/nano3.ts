import { creditsForUsd } from "./price-constants";
import { toLedger } from "./credit-units";
import type { Mode } from "./model-gates";
// What Nano Banana 3 can do besides making a picture: upscale one, take it apart into layers, or make a layered SVG. Shared by the screens and the server, so the price on
// a button and the price that is held are worked out by the same lines. Rules and token prices: Google's own page, read 25 December 2026.
export type PictureTask = "upscale" | "layers" | "svg";
export const PICTURE_TASKS: PictureTask[] = ["upscale", "layers", "svg"];
export const TASK_MODES: Mode[] = ["upscale", "mask", "layers", "svg"];
export const UPSCALE_SIZES = ["2k", "4k", "8k"];
const ORDER = ["1k", "2k", "4k", "8k"];
const patches = (w: number, h: number) => Math.ceil(w / 32) * Math.ceil(h / 32);
const tierOf = (px: number) => (px <= 2048 * 1024 ? "1k" : px <= 2 * 4096 * 1024 ? "2k" : px <= 2 * 16384 * 1024 ? "4k" : "8k"); // halfway (in pixels, doubling) between one size and the next

/** What an upscale to `want` really gives: 4K enlarges a small picture 4 times and a bigger one twice, and is billed at the size that comes out, never above what was asked. */
export function upscalePlan(w: number | null | undefined, h: number | null | undefined, want: string): { ok: true; tier: string } | { ok: false; error: string } {
  if (!UPSCALE_SIZES.includes(want)) return { ok: false, error: "Choose 2K, 4K or 8K." };
  if (!w || !h) return { ok: false, error: "This picture's size is not known, so it cannot be upscaled." };
  if (Math.min(w, h) < 16 || Math.max(w, h) > 16384 || w * h > 8192 * 8192 || Math.max(w / h, h / w) > 8) return { ok: false, error: "This picture is too large or too narrow to upscale." };
  const big = patches(w, h) > 2048;
  if (want === "8k" && !big && Math.max(w, h) < 4096) return { ok: false, error: "8K needs a 2K picture. Upscale to 2K first." };
  if (ORDER.indexOf(tierOf(w * h)) >= ORDER.indexOf(want)) return { ok: false, error: `This picture is already ${want.toUpperCase()} or larger.` };
  const out = want === "4k" ? tierOf(w * h * (big ? 4 : 16)) : want;
  return { ok: true, tier: ORDER.indexOf(out) < ORDER.indexOf(want) ? out : want };
}

export const LAYER_COUNTS = [3, 4, 5, 6];
/** Names each part, as the maker advises: "split into layers" alone gives ragged edges. */
export function layerPrompt(count: number, parts: string[]): string {
  const named = parts.map((p) => p.replace(/\s+/g, " ").trim().slice(0, 120)).filter(Boolean).slice(0, count - 1);
  const each = Array.from({ length: count - 1 }, (_, i) => `(${i + 2}) ${named[i] ?? (i >= named.length && named.length ? "the next most important remaining foreground element" : i === 0 ? "the main subject" : i === count - 2 ? "any lettering, or the last remaining foreground element" : "the next foreground element")}, isolated at its exact original position and size on a transparent background`);
  return `Decompose this image into ${count} separate full-canvas registered layers, keeping every element at its EXACT original pixel coordinates and scale (do not re-center, enlarge, or crop any layer): (1) the clean, fully inpainted background with all foreground subjects and text removed, ${each.join(", ")}.`;
}

// The most a task can cost, held while it runs; what is charged is worked out from the maker's own count afterwards and is never more. In ledger units (tenths of a credit).
// Planning the layers and writing the SVG are billed as text on top of the pictures.
const EXTRA_USD = { layers: 0.04, svg: 0.2 };
export function taskPrice(task: PictureTask, prices: Record<string, number> | null | undefined, tier: string, count = 4): number | null {
  const one = prices?.[tier];
  if (one == null) return null;
  return task === "upscale" ? one : task === "layers" ? one * count + toLedger(creditsForUsd(EXTRA_USD.layers)) : one + toLedger(creditsForUsd(EXTRA_USD.svg));
}

/** Dollars for a finished job from the maker's usage numbers ($1.50 in, $7.50 text and thinking, $30 pictures, per million), or null when they are not there. */
export function nano3Usd(usage: unknown): number | null {
  const u = usage as { total_input_tokens?: number; total_output_tokens?: number; total_thought_tokens?: number; output_tokens_by_modality?: { modality?: string; tokens?: number }[] } | null;
  if (!u || typeof u !== "object" || typeof u.total_output_tokens !== "number" || !Array.isArray(u.output_tokens_by_modality)) return null;
  const pictures = u.output_tokens_by_modality.filter((x) => /image/i.test(x?.modality ?? "")).reduce((n, x) => n + (x.tokens ?? 0), 0);
  if (!pictures) return null;
  return ((u.total_input_tokens ?? 0) * 1.5 + (Math.max(0, u.total_output_tokens - pictures) + (u.total_thought_tokens ?? 0)) * 7.5 + pictures * 30) / 1e6;
}
