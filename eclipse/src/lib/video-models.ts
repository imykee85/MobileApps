// The video models the phone offers: the connected ones from the web app's list (src/lib/video-models.ts there), with the choices each one allows.
export type VideoModel = { id: string; label: string; blurb: string; ratios: string[]; min: number; max: number; qualities: string[]; sound: boolean; startFrame: boolean };
const R3 = ["16:9", "9:16", "1:1"];
const R6 = ["16:9", "4:3", "1:1", "3:4", "9:16", "21:9"];
export const VIDEO_MODELS: VideoModel[] = [
  { id: "seedance_2_5", label: "Seedance 2.5", blurb: "Text and start-frame video with sound, up to 30 seconds.", ratios: R6, min: 4, max: 30, qualities: ["480p", "720p", "1080p"], sound: true, startFrame: true },
  { id: "seedance_2_5_draft", label: "Seedance 2.5 Draft", blurb: "A quick 480p preview. Make the final video from it when you like it.", ratios: R6, min: 4, max: 30, qualities: ["480p"], sound: true, startFrame: true },
  { id: "seedance_2_5_flash", label: "Seedance 2.5 Flash", blurb: "Fast, low-cost clips up to 30 seconds.", ratios: R6, min: 4, max: 30, qualities: ["480p", "720p"], sound: true, startFrame: true },
  { id: "kling_3_pro", label: "Kling 3.0 Pro", blurb: "Multi-shot, sound and the best general motion.", ratios: R3, min: 3, max: 15, qualities: [], sound: true, startFrame: true },
  { id: "kling_3_std", label: "Kling 3.0 Standard", blurb: "The same model at the lower, cheaper tier.", ratios: R3, min: 3, max: 15, qualities: [], sound: true, startFrame: true },
  { id: "kling_4_0", label: "Kling 4.0", blurb: "The newest Kling: 3 to 30 seconds.", ratios: ["16:9", "9:16", "1:1", "21:9"], min: 3, max: 30, qualities: ["720p", "1080p"], sound: true, startFrame: true },
  { id: "seedance_2_0", label: "Seedance 2.0", blurb: "Text and start-frame video with sound.", ratios: R6, min: 4, max: 15, qualities: ["480p", "720p", "1080p"], sound: true, startFrame: true },
  { id: "happy_horse_1_1", label: "Happy Horse 1.1", blurb: "Text, start frame and references, with a seed.", ratios: ["16:9", "9:16", "1:1", "4:3", "3:4"], min: 3, max: 15, qualities: ["720p", "1080p"], sound: false, startFrame: true },
  { id: "pixverse_v6", label: "PixVerse V6", blurb: "Fast clips from 1 to 15 seconds.", ratios: ["16:9", "4:3", "1:1", "3:4", "9:16"], min: 1, max: 15, qualities: ["540p", "720p", "1080p"], sound: true, startFrame: true },
];
