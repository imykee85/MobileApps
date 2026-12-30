// Change Camera: the same subject, styling and lighting seen from a different camera position. The page sets three numbers per camera
// (rotate around the subject, vertical height, zoom) and the server words them (src/lib/instructions/camera.ts). The name lives here.
export const FEATURE_NAME = "Change Camera";

export const ROTATE_MIN = 0;
export const ROTATE_MAX = 359;
export const VERTICAL_MIN = -60;
export const VERTICAL_MAX = 80;
export const MAX_CAMERAS = 4;

export const ZOOMS = [
  { id: "initial", label: "Original" },
  { id: "medium", label: "Medium" },
  { id: "medium_close", label: "Medium close" },
  { id: "closer", label: "Closer" },
  { id: "far", label: "Far" },
] as const;
export type ZoomId = (typeof ZOOMS)[number]["id"];
export type Cam = { rotate: number; vertical: number; zoom: ZoomId };

export const DEFAULT_CAM: Cam = { rotate: 45, vertical: 0, zoom: "initial" };

export const wrap360 = (n: number) => ((Math.round(n) % 360) + 360) % 360;
export const clampVertical = (n: number) => Math.min(VERTICAL_MAX, Math.max(VERTICAL_MIN, Math.round(n)));
export const cleanCam = (c: Cam): Cam => ({ rotate: wrap360(c.rotate), vertical: clampVertical(c.vertical), zoom: ZOOMS.some((z) => z.id === c.zoom) ? c.zoom : "initial" });

/** The starting positions for n cameras: spread round the ring from the base position. */
export function startCams(n: number, base: Cam = DEFAULT_CAM): Cam[] {
  const k = Math.min(MAX_CAMERAS, Math.max(1, Math.round(n)));
  return Array.from({ length: k }, (_, i) => cleanCam({ ...base, rotate: base.rotate + (360 / k) * i }));
}

/** Locked cameras move together: the change of one is added to all. Unlocked, only the chosen one moves. */
export function moveCams(cams: Cam[], index: number, next: Cam, locked: boolean): Cam[] {
  const from = cams[index];
  if (!from) return cams;
  if (!locked) return cams.map((c, i) => (i === index ? cleanCam(next) : c));
  const dr = next.rotate - from.rotate, dv = next.vertical - from.vertical;
  return cams.map((c, i) => (i === index ? cleanCam(next) : cleanCam({ ...c, rotate: c.rotate + dr, vertical: c.vertical + dv, zoom: next.zoom })));
}

/** Quick starting points (the chips): each sets the chosen camera's numbers; the person can still fine-tune them. */
export const PRESETS: { id: string; label: string; patch: Partial<Cam> }[] = [
  { id: "close", label: "Close-up", patch: { rotate: 0, vertical: 0, zoom: "closer" } },
  { id: "wide", label: "Wide shot", patch: { rotate: 0, vertical: 0, zoom: "far" } },
  { id: "low", label: "Low angle", patch: { vertical: -30 } },
  { id: "high", label: "High angle", patch: { vertical: 35 } },
  { id: "top", label: "Top-down", patch: { vertical: 75 } },
  { id: "side", label: "Side profile", patch: { rotate: 90, vertical: 0 } },
  { id: "back", label: "From behind", patch: { rotate: 180, vertical: 0 } },
];
