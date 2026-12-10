// Upload one picture, video or sound to Assets from a file the person picked. The same three routes the web's Upload dialog uses (src/lib/use-uploads.ts, direct-upload-client.ts).
import * as ImageManipulator from "expo-image-manipulator";

export type AssetKind = "picture" | "video" | "audio";
export type Picked = { uri: string; name: string; size: number; mime: string; kind: AssetKind };

const AUDIO_EXT: Record<string, string> = { mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4", aac: "audio/mp4", ogg: "audio/ogg" };
const VIDEO_EXT: Record<string, string> = { mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm" };

export function kindOf(name: string, mime: string): AssetKind | null {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (mime.startsWith("image/") || /^(png|jpe?g|webp|gif|heic|heif|avif|bmp|tiff?)$/.test(ext)) return "picture";
  if (mime.startsWith("video/") || VIDEO_EXT[ext]) return "video";
  if (mime.startsWith("audio/") || AUDIO_EXT[ext]) return "audio";
  return null;
}

type Fn = { post: <T>(path: string, body?: unknown) => Promise<T>; upload: <T>(path: string, form: FormData) => Promise<T> };

export async function uploadAsset(api: Fn, f: Picked, name: string, projectId: string | null): Promise<{ id?: string } | void> {
  const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
  if (f.kind === "picture") {
    // Redrawn to at most 2048 px as a JPEG so it fits the 4 MB request the host allows (the phone cannot assume the storage upload is reachable).
    const out = await ImageManipulator.manipulateAsync(f.uri, [{ resize: { width: 2048 } }], { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG }).catch(() => null);
    const form = new FormData();
    form.append("file", { uri: out?.uri ?? f.uri, name: `${f.name.replace(/\.[^.]+$/, "")}.jpg`, type: "image/jpeg" } as unknown as Blob);
    form.append("kind", "asset"); form.append("name", name); form.append("rights", "1");
    if (projectId) form.append("projectId", projectId);
    await api.upload("/api/uploads", form);
    return;
  }
  const blob = await (await fetch(f.uri)).blob();
  if (f.kind === "video") {
    const type = f.mime.startsWith("video/") ? f.mime : VIDEO_EXT[ext] ?? "video/mp4";
    const st = await api.post<{ url?: string; key?: string }>("/api/uploads/direct/start", { fileKind: "video", contentType: type, size: blob.size });
    if (!st.url || !st.key) throw new Error("Could not start the upload.");
    const put = await fetch(st.url, { method: "PUT", headers: { "Content-Type": type }, body: blob });
    if (!put.ok) throw new Error("The upload was refused. Please try again.");
    return api.post<{ id?: string }>("/api/uploads/direct/finish", { fileKind: "video", key: st.key, name, projectId, rights: true });
  }
  const type = f.mime.startsWith("audio/") ? f.mime : AUDIO_EXT[ext] ?? "audio/mpeg";
  const st = await api.post<{ url?: string; key?: string }>("/api/audio/upload", { step: "start", contentType: type, size: blob.size });
  if (!st.url || !st.key) throw new Error("Could not start the upload.");
  const put = await fetch(st.url, { method: "PUT", headers: { "Content-Type": type }, body: blob });
  if (!put.ok) throw new Error("The upload was refused. Please try again.");
  await api.post("/api/audio/upload", { step: "finish", key: st.key, name, durationMs: null, projectId });
}
