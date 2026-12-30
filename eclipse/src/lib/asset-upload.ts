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

// A PUT that reports how much has been sent (0 to 1), so the Upload button can say "Uploading… 40%" like the web.
export function putWithProgress(url: string, body: Blob, type: string, onProgress?: (f: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("PUT", url); x.setRequestHeader("Content-Type", type);
    x.upload.onprogress = (e) => { if (e.lengthComputable && e.total) onProgress?.(e.loaded / e.total); };
    x.onload = () => { if (x.status >= 200 && x.status < 300) { onProgress?.(1); resolve(); } else reject(new Error("The upload was refused. Please try again.")); };
    x.onerror = () => reject(new Error("The upload could not be sent. Please try again."));
    x.send(body);
  });
}

type Fn = { post: <T>(path: string, body?: unknown) => Promise<T>; upload: <T>(path: string, form: FormData) => Promise<T> };

/** A picture to Assets: redrawn as a JPEG (at most 2048 px), sent straight to storage and finished by the server. Expo's upload code cannot read the old form-data picture part, so pictures do not go through a form. */
export async function uploadPicture(api: Pick<Fn, "post">, uri: string, name: string, kind: string, projectId: string | null | undefined, width?: number, height?: number, png = false): Promise<{ id: string; name: string; imageUrl: string; kind: string }> {
  const long = Math.max(width ?? 0, height ?? 0);
  const type = png ? "image/png" : "image/jpeg";
  const out = await ImageManipulator.manipulateAsync(uri, long > 2048 && width && height ? [{ resize: width >= height ? { width: 2048 } : { height: 2048 } }] : [], { compress: 0.85, format: png ? ImageManipulator.SaveFormat.PNG : ImageManipulator.SaveFormat.JPEG });
  const blob = await (await fetch(out.uri)).blob();
  const st = await api.post<{ url?: string; key?: string }>("/api/uploads/direct/start", { fileKind: "image", contentType: type, size: blob.size });
  if (!st.url || !st.key) throw new Error("Could not start the upload.");
  await putWithProgress(st.url, blob, type);
  return api.post<{ id: string; name: string; imageUrl: string; kind: string }>("/api/uploads/direct/finish", { fileKind: "image", key: st.key, name: name.replace(/\.[^.]+$/, "").slice(0, 80) || "Picture", kind, projectId: projectId ?? null, rights: true });
}

export async function uploadAsset(api: Fn, f: Picked, name: string, projectId: string | null, onProgress?: (f: number) => void): Promise<{ id?: string } | void> {
  const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
  if (f.kind === "picture") {
    await uploadPicture(api, f.uri, `${name}`, "asset", projectId, undefined, undefined);
    return;
  }
  const blob = await (await fetch(f.uri)).blob();
  if (f.kind === "video") {
    const type = f.mime.startsWith("video/") ? f.mime : VIDEO_EXT[ext] ?? "video/mp4";
    const st = await api.post<{ url?: string; key?: string }>("/api/uploads/direct/start", { fileKind: "video", contentType: type, size: blob.size });
    if (!st.url || !st.key) throw new Error("Could not start the upload.");
    await putWithProgress(st.url, blob, type, onProgress);
    return api.post<{ id?: string }>("/api/uploads/direct/finish", { fileKind: "video", key: st.key, name, projectId, rights: true });
  }
  const type = f.mime.startsWith("audio/") ? f.mime : AUDIO_EXT[ext] ?? "audio/mpeg";
  const st = await api.post<{ url?: string; key?: string }>("/api/audio/upload", { step: "start", contentType: type, size: blob.size });
  if (!st.url || !st.key) throw new Error("Could not start the upload.");
  await putWithProgress(st.url, blob, type, onProgress);
  await api.post("/api/audio/upload", { step: "finish", key: st.key, name, durationMs: null, projectId });
}
