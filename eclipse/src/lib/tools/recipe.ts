import type { Cam } from "./camera-prompt";
import type { EditOp, Pin } from "./edit-prompt";
import type { ToolId } from "./picture-tools";
import type { Light } from "./relight-prompt";
import type { SkinSettings } from "./skin-prompt";
import type { VarState } from "./variations-prompt";

// What a screen sends when a tool makes a picture or a clip: the person's own choices, never the words Eclipse turns them into. The server words the request
// (src/lib/instructions/build.ts), keeps those words to itself and gives a plain label back ("Relight: Golden hour").
export type Recipe =
  | { tool: "quick"; id: ToolId; option?: string } // Upscale, Remove background, and the ready-made lights and angles
  | { tool: "light"; lights: Light[]; note?: string }
  | { tool: "camera"; cam: Cam; note?: string }
  | { tool: "skin"; settings: SkinSettings; note?: string }
  | { tool: "variation"; state: VarState; index: number } // one cell of a grid
  | { tool: "edit"; op: EditOp; text: string; pins?: Pin[]; refs?: number; masked?: boolean } // refs: extra pictures besides the one being edited (and the painted selection)
  | { tool: "expand"; ratio: string }
  | { tool: "sheet"; text: string } // character sheet: the node's own words
  | { tool: "frame"; style: string; lens: number; fStop: number; scene?: string; text?: string; refs?: number }; // ShotMap still
