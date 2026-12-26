// Relight: the same picture lit from somewhere else. The page places up to three lights (where it stands, its colour and strength); the server words it
// (src/lib/instructions/relight.ts). Where a light stands uses the same angles as Change Camera: 0 degrees is in front of the subject, positive angles
// go round to the subject's right, elevation is height above (+) or below (-) the subject.
export const FEATURE_NAME = "Relight";
export const MAX_LIGHTS = 3;
export const ELEV_MIN = -90;
export const ELEV_MAX = 90;
export const INTENSITY_MAX = 10;

export type Light = { rotate: number; elevation: number; intensity: number; color: string };
export const DEFAULT_LIGHT: Light = { rotate: 0, elevation: 0, intensity: 5, color: "#ffffff" };

export const COLORS: { id: string; label: string; hex: string }[] = [
  { id: "white", label: "White", hex: "#ffffff" },
  { id: "yellow", label: "Warm yellow", hex: "#f7d96b" },
  { id: "orange", label: "Orange", hex: "#ee7a47" },
  { id: "blue", label: "Blue", hex: "#5bc8f5" },
];

export const wrap360 = (n: number) => ((Math.round(n) % 360) + 360) % 360;
export const clean = (l: Light): Light => ({
  rotate: wrap360(l.rotate),
  elevation: Math.max(ELEV_MIN, Math.min(ELEV_MAX, Math.round(l.elevation))),
  intensity: Math.max(0, Math.min(INTENSITY_MAX, Math.round(l.intensity))),
  color: /^#[0-9a-f]{6}$/i.test(l.color) ? l.color.toLowerCase() : "#ffffff",
});

/** Quick placements (the buttons): each sets where the chosen light stands. */
export const QUICK: { id: string; label: string; patch: (l: Light) => Partial<Light> }[] = [
  { id: "top", label: "Top", patch: (l) => ({ rotate: l.rotate, elevation: 80 }) },
  { id: "front", label: "Front", patch: () => ({ rotate: 0, elevation: 0 }) },
  { id: "right", label: "Right", patch: () => ({ rotate: 90, elevation: 0 }) },
  { id: "left", label: "Left", patch: () => ({ rotate: 270, elevation: 0 }) },
  { id: "back", label: "Back", patch: () => ({ rotate: 180, elevation: 0 }) },
  { id: "bottom", label: "Bottom", patch: (l) => ({ rotate: l.rotate, elevation: -60 }) },
];
