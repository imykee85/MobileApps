import type { PictureTask } from "@/lib/nano3";
// The shapes the Eclipse server sends (copied from the web app's own types).
export type Render = {
  id: string; prompt: string; model: string | null; modelLabel: string | null; fileName: string | null; contentType: string | null; sizeBytes: number | null;
  width: number | null; height: number | null; resolution: string | null; projectId: string | null; aspectRatio: string | null; seed: number | null;
  status: "pending" | "completed" | "failed"; error: string | null; imageUrl: string | null; kind: "image" | "video"; durationSec: number | null;
  hasAudio: boolean | null; uploaded: boolean; credits: number | null; createdAt: string; deletedAt: string | null; draft?: boolean;
  /** Waiting for its turn at the maker. */ queued?: boolean; /** The maker no longer keeps this draft, so no final can be made from it. */ draftOver?: boolean;
  /** A picture taken apart: every layer, back to front. */ layers?: string[]; /** A layered SVG comes with it. */ svg?: boolean;
  finalMade?: boolean; finalCredits?: number | null; final4k?: boolean; final4kCredits?: number | null; references?: { type: string; id: string }[] | null;
};
export type Project = { id: string; name: string; createdAt: string; updatedAt: string; deletedAt: string | null; hasWork?: boolean };
export type ImageModel = {
  id: string; label: string; blurb: string; ratios: string[]; resolutions: string[]; verified: boolean; autoPick: boolean; maxReferences: number; requiresReference: boolean;
  prices: Record<string, number> | null; defaultResolution?: string; transparent?: boolean; upscaledFrom?: string; /** What it can do besides making a picture (lib/nano3.ts), while each is switched on. */ tasks?: PictureTask[]; seed: { supported: boolean };
};
export type AudioItem = { fileName?: string | null;
  id: string; kind: string; status: "pending" | "completed" | "failed"; error: string | null; text: string; model: string; modelLabel: string; voiceName: string | null;
  createdAt: string; durationMs: number | null; url: string | null; dub?: { videoId: string; srt: string | null } | null; variants?: { url: string | null; durationMs: number | null; fileName: string }[] | null; deletedAt?: string | null;
};
export type Credits = { balance: number; subscribed?: boolean; freeImages?: number; lockedTopup?: number };
