import type { Mode } from "./model-gates";
// What the Scenes tab of Audio Studio offers (Seed Audio 1.5): shared by the page and the server.
export type SceneTask = "scene" | "vsfx" | "dub" | "split";
export const SCENE_TASKS: { id: SceneTask; label: string; mode?: Mode }[] = [{ id: "scene", label: "Audio scene" }, { id: "vsfx", label: "Sound for video", mode: "video" }, { id: "dub", label: "Dub video", mode: "dub" }, { id: "split", label: "Split tracks", mode: "split" }];
export const CONSENT = "This is my voice, or I have the speaker's permission.";
export const TRACKS = ["Voice", "Music", "Sound effects", "Ambience"];
// The target languages come from a reseller's page, not BytePlus' own: confirm the codes with the first paid dub.
export const DUB_LANGUAGES: { id: string; label: string }[] = [["en", "English"], ["es-ES", "Spanish (Spain)"], ["es-MX", "Spanish (Mexico)"], ["fr", "French"], ["de", "German"], ["it", "Italian"], ["pt-BR", "Portuguese (Brazil)"], ["pt-PT", "Portuguese (Portugal)"], ["zh", "Chinese"], ["ja", "Japanese"], ["ko", "Korean"], ["hi", "Hindi"], ["ar", "Arabic"], ["id", "Indonesian"], ["vi", "Vietnamese"], ["th", "Thai"], ["ms", "Malay"], ["fil", "Filipino"], ["ru", "Russian"], ["nl", "Dutch"], ["pl", "Polish"], ["tr", "Turkish"], ["sv", "Swedish"], ["fi", "Finnish"], ["da", "Danish"], ["no", "Norwegian"], ["cs", "Czech"], ["hu", "Hungarian"], ["el", "Greek"], ["ro", "Romanian"]].map(([id, label]) => ({ id, label }));
