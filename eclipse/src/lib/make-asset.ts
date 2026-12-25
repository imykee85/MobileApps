// Atlas makes the pictures and clips a motion uses (the web's lib/design/motion/assets.ts): a picture goes through Image Studio's own start (prices, holds, moderation), a clip through
// Video Studio's route; both are followed until finished and then handed back to be attached to the motion.
import { Alert } from "@/components/AppAlert";
import { errText } from "@/lib/api";
import { fmtCredits } from "@/lib/credit-units";
import { tierResolution } from "@/lib/image-start";
import type { MotionDefaults } from "@/lib/motion-spec";
import type { ImageModel } from "@/lib/types";
import { capsFor, PICKER_MODELS, type VideoModel } from "@/lib/video-models";

type Api = { get: <T>(p: string) => Promise<T>; post: <T>(p: string, b?: unknown) => Promise<T> };
export type MadeAsset = { kind: "image" | "video"; id: string; label: string; sec?: number | null };

const ratioValue = (r: string) => { const [w, h] = r.split(":").map(Number); return w > 0 && h > 0 ? w / h : 1; };
export function nearestRatio(want: string, offered: string[]): string {
  const list = offered.filter((r) => /^\d+:\d+$/.test(r));
  if (!list.length || list.includes(want)) return want;
  const w = Math.log(ratioValue(want));
  return list.reduce((best, r) => (Math.abs(Math.log(ratioValue(r)) - w) < Math.abs(Math.log(ratioValue(best)) - w) ? r : best), list[0]);
}
const liveVideoModels = (): VideoModel[] => PICKER_MODELS.filter((m) => !!m.live && !m.draftOf);
function videoModelFor(d: MotionDefaults): VideoModel | null {
  const live = liveVideoModels();
  return live.find((m) => m.id === d.video) ?? live.find((m) => m.id === "seedance_2_5") ?? live[0] ?? null;
}

async function startImage(api: Api, prompt: string, ratio: string, d: MotionDefaults, models: ImageModel[], projectId: string | null): Promise<{ id: string } | { error: string }> {
  const usable = models.filter((m) => !m.requiresReference);
  const chosen = usable.find((m) => m.id === d.image) ?? null;
  const model = chosen ?? usable.find((m) => m.verified) ?? usable[0];
  if (!model) return { error: "No picture model is available right now." };
  const tier = chosen && !tierResolution(chosen.resolutions, "2k") ? "1k" : "2k";
  try {
    const r = await api.post<{ id: string }>("/api/generate", { prompt, aspectRatio: chosen ? nearestRatio(ratio, chosen.ratios) : ratio, model: model.id, batchId: `${Date.now()}-${Math.random().toString(36).slice(2)}`, resolution: model.resolutions.length ? tierResolution(model.resolutions, tier) : undefined, projectId: projectId ?? undefined });
    return { id: r.id };
  } catch (e) { return { error: errText(e) }; }
}

async function startVideo(api: Api, prompt: string, ratio: string, d: MotionDefaults, projectId: string | null, confirm = false): Promise<{ id: string } | { error: string }> {
  const m = videoModelFor(d);
  if (!m) return { error: "No video model is available right now." };
  const caps = capsFor(m, "t2v");
  const body = { prompt, model: m.id, duration: caps.defaultDuration, projectId: projectId ?? undefined, resolution: caps.defaultQuality || undefined, aspectRatio: caps.ratios.length ? nearestRatio(ratio, caps.ratios) || caps.defaultRatio : undefined, audio: caps.audio ? false : undefined, confirm: confirm || undefined };
  try {
    const r = await api.post<{ id: string }>("/api/video", body);
    return { id: r.id };
  } catch (e) {
    const ce = e as { status?: number; data?: { needsConfirm?: boolean; cost?: number } };
    if (ce?.status === 409 && ce.data?.needsConfirm && !confirm) {
      const yes = await new Promise<boolean>((res) => Alert.alert(`This clip costs ${fmtCredits(ce.data?.cost ?? 0)} credits`, "Make it?", [{ text: "Cancel", style: "cancel", onPress: () => res(false) }, { text: "Make it", onPress: () => res(true) }]));
      return yes ? startVideo(api, prompt, ratio, d, projectId, true) : { error: "Not made." };
    }
    return { error: errText(e) };
  }
}

async function waitFor(api: Api, id: string): Promise<{ ok: true; sec: number | null } | { ok: false; error: string }> {
  const until = Date.now() + 40 * 60_000;
  let wait = 3000;
  while (Date.now() < until) {
    await new Promise((r) => setTimeout(r, wait));
    wait = Math.min(8000, wait + 1000);
    const g = await api.get<{ status?: string; durationSec?: number | null; error?: string }>(`/api/generations/${id}/status`).catch(() => null);
    if (!g) continue;
    if (g.status === "completed") return { ok: true, sec: typeof g.durationSec === "number" ? g.durationSec : null };
    if (g.status === "failed") return { ok: false, error: typeof g.error === "string" ? g.error : "It could not be made." };
  }
  return { ok: false, error: "It took too long." };
}

/** Starts the asset and resolves when it is finished (or failed). */
export async function makeAsset(api: Api, o: { kind: "image" | "video"; prompt: string; ratio: string; defaults: MotionDefaults; models: ImageModel[]; projectId: string | null }): Promise<{ ok: true; asset: MadeAsset } | { ok: false; error: string }> {
  const prompt = o.prompt.trim();
  if (prompt.length < 3) return { ok: false, error: "There is no prompt for it." };
  const started = o.kind === "video" ? await startVideo(api, prompt, o.ratio, o.defaults, o.projectId) : await startImage(api, prompt, o.ratio, o.defaults, o.models, o.projectId);
  if ("error" in started) return { ok: false, error: started.error };
  const done = await waitFor(api, started.id);
  if (!done.ok) return done;
  return { ok: true, asset: { kind: o.kind, id: started.id, label: prompt.slice(0, 60), sec: done.sec } };
}
