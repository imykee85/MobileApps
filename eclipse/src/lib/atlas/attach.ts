import { pickDeviceDocs } from "@/lib/device-pick";
import { kindOf, putWithProgress, uploadAsset } from "@/lib/asset-upload";
import * as ImageManipulator from "expo-image-manipulator";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import type { Attach, AttachedDoc } from "./store";
import { askRights } from "@/components/RightsGate";

// Everything the + in the Atlas chat can add, like the website: a picture or a video from the phone (sent to Assets) and documents (kept with the chat only).
type Api = { get: <T>(p: string) => Promise<T>; post: <T>(p: string, b?: unknown) => Promise<T>; upload: <T>(p: string, f: FormData) => Promise<T> };
const MAX_TEXT = 60_000, MAX_PDF = 3_000_000;
const b64 = (buf: ArrayBuffer) => { const bytes = new Uint8Array(buf); let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };

/** A video from the phone: straight to storage in two steps, then checked and kept as one of the person's videos. */
export async function pickVideo(api: Api, projectId: string | null | undefined, onProgress?: (f: number) => void): Promise<Attach | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error("Allow photo access in Settings to add a video.");
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["videos"], quality: 1, allowsEditing: false });
  if (r.canceled || !r.assets[0]) return null;
  if (!(await askRights())) return null;
  const a = r.assets[0];
  const name = (a.fileName ?? "Video").replace(/\.[^.]+$/, "").slice(0, 80) || "Video";
  const contentType = a.mimeType && a.mimeType.startsWith("video/") ? a.mimeType : "video/mp4";
  const blob = await (await fetch(a.uri)).blob();
  const s = await api.post<{ url?: string; key?: string }>("/api/uploads/direct/start", { fileKind: "video", contentType, size: blob.size });
  if (!s.url || !s.key) throw new Error("Could not start the upload.");
  await putWithProgress(s.url, blob, contentType, onProgress);
  const f = await api.post<{ id?: string }>("/api/uploads/direct/finish", { fileKind: "video", key: s.key, name, projectId: projectId ?? null, rights: true });
  if (!f.id) throw new Error("The file could not be checked. Please try again.");
  return { kind: "video", id: f.id, name };
}

/** A document: PDF (sent as a file), Word (.docx, text only) or any plain-text file. Anything else cannot be read and is reported. */
export async function pickDocument(): Promise<{ ok: true; doc: AttachedDoc } | { ok: false; error: string } | null> {
  const r = await pickDeviceDocs({ type: "*/*", copyToCacheDirectory: true, multiple: false });
  if (r.canceled || !r.assets[0]) return null;
  return readDocAsset(r.assets[0]);
}

async function readDocAsset(a: { uri: string; name: string; mimeType?: string }): Promise<{ ok: true; doc: AttachedDoc } | { ok: false; error: string }> {
  const name = a.name.slice(0, 120);
  const blob = await (await fetch(a.uri)).blob();
  if (/\.pdf$/i.test(name) || a.mimeType === "application/pdf") {
    if (blob.size > MAX_PDF) return { ok: false, error: "PDFs up to 3 MB can be read in a message." };
    return { ok: true, doc: { name, pdf: b64(await blob.arrayBuffer()) } };
  }
  if (/\.docx$/i.test(name)) {
    if (blob.size > 10_000_000) return { ok: false, error: "Word files up to 10 MB can be read." };
    const mammoth = await import("mammoth");
    const t = await mammoth.extractRawText({ arrayBuffer: await blob.arrayBuffer() });
    return { ok: true, doc: { name, text: t.value.slice(0, MAX_TEXT) } };
  }
  const buf = await blob.arrayBuffer();
  if (new Uint8Array(buf, 0, Math.min(buf.byteLength, 8000)).includes(0)) return { ok: false, error: "This kind of file cannot be read yet. It is attached by name only." };
  try { return { ok: true, doc: { name, text: new TextDecoder("utf-8", { fatal: true }).decode(buf).slice(0, MAX_TEXT) } }; } catch { return { ok: false, error: "This kind of file cannot be read yet. It is attached by name only." }; }
}

/** The one "+" of the chats: the phone's own menu (Photo Library, Take Photo or Video, Choose Files). A picture or video is sent to Assets and attached; any other file is read as a document. */
export async function attachFromDevice(api: Api, projectId: string | null | undefined, onProgress?: (f: number) => void): Promise<{ att?: Attach; doc?: AttachedDoc; error?: string } | null> {
  const r = await pickDeviceDocs({ type: "*/*", copyToCacheDirectory: true, multiple: false });
  if (r.canceled || !r.assets[0]) return null;
  const a = r.assets[0];
  const kind = kindOf(a.name, a.mimeType ?? "");
  if (kind === "picture") {
    if (!(await askRights())) return null;
    const out = await ImageManipulator.manipulateAsync(a.uri, [{ resize: { width: 2048 } }], { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG }).catch(() => null);
    const form = new FormData();
    form.append("file", { uri: out?.uri ?? a.uri, name: `${a.name.replace(/\.[^.]+$/, "")}.jpg`, type: "image/jpeg" } as unknown as Blob);
    form.append("kind", "asset"); form.append("rights", "1");
    if (projectId) form.append("projectId", projectId);
    const u = await api.upload<{ id: string; name: string; imageUrl: string }>("/api/uploads", form);
    return { att: { kind: "picture", id: u.id, name: u.name, url: u.imageUrl } };
  }
  if (kind === "video") {
    if (!(await askRights())) return null;
    const name = a.name.replace(/\.[^.]+$/, "").slice(0, 80) || "Video";
    const f = await uploadAsset(api, { uri: a.uri, name: a.name, size: a.size ?? 0, mime: a.mimeType ?? "", kind: "video" }, name, projectId ?? null, onProgress);
    const id = (f as { id?: string } | void)?.id;
    if (!id) return { error: "The file could not be checked. Please try again." };
    return { att: { kind: "video", id, name } };
  }
  if (kind === "audio") return { error: "Sounds go in Assets or Audio Studio. Pictures, videos and documents can be added here." };
  const d = await readDocAsset(a);
  return d.ok ? { doc: d.doc } : { error: d.error };
}
