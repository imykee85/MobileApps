// Edit and Retouch: names and checks of the image editor. The server words the request (src/lib/instructions/edit.ts).
export const EDIT_NAME = "Edit";
export const RETOUCH_NAME = "Retouch";
export type EditOp = "prompt" | "visual" | "replace" | "erase";

export type Pin = { x: number; y: number; text: string }; // x and y are 0..1 of the picture

export function problem(op: EditOp, text: string, pins: Pin[], hasSelection: boolean): string {
  if (op === "prompt" && !text.trim()) return "Write what you want to change.";
  if (op === "visual" && !pins.some((p) => p.text.trim())) return "Click on the picture and describe the change at that spot.";
  if ((op === "replace" || op === "erase") && !hasSelection) return op === "erase" ? "Draw a selection to erase." : "Draw a selection and describe what you want to change.";
  if (op === "replace" && !text.trim()) return "Describe what should replace the selection.";
  return "";
}
