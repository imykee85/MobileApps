// Every save, download and export in the app ends here: pictures and videos go straight into Photos, every other file into the Eclipse folder in the Files app.
import { Directory, File as FsFile, Paths } from "expo-file-system";
import * as MediaLibrary from "expo-media-library/legacy";
import { Alert } from "react-native";
import { API_URL, isServerUrl } from "@/lib/config";

/** A file on the server (a path or a full address), a file already on the phone, or base64 bytes made by a screen. */
export type SaveSource = { url: string; name?: string | null } | { uri: string; name?: string | null } | { data: string; name: string };
export type SaveAuth = { authSource: (path: string) => Promise<{ uri: string; headers: Record<string, string> }> };

const MEDIA = /\.(png|jpe?g|webp|gif|heic|mp4|mov|m4v)$/i;
const FALLBACK = "eclipse-file";
/** A file name with nothing in it that means a folder or a hidden file. */
const clean = (n: string) => n.replace(/[^\w.\- ]+/g, "-").replace(/^\.+/, "").slice(-80);

/** A folder of its own in the phone's cache for the length of one job, removed afterwards (an exported video can be hundreds of megabytes). */
async function inTempFolder<T>(job: (dir: Directory) => Promise<T>): Promise<T> {
  const dir = new Directory(Paths.cache, `save-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  dir.create();
  try { return await job(dir); } finally { try { dir.delete(); } catch { /* the phone clears its cache itself */ } }
}
function writeBase64(dir: Directory, name: string, data: string): FsFile {
  const file = new FsFile(dir, clean(name) || FALLBACK);
  file.create({ overwrite: true });
  file.write(data, { encoding: "base64" });
  return file;
}
/** Hands a file a page made (base64) to `use` as a file on the phone. */
export const withFile = <T,>(name: string, data: string, use: (uri: string) => Promise<T>): Promise<T> => inTempFolder((dir) => use(writeBase64(dir, name, data).uri));

async function local(api: SaveAuth, src: SaveSource, dir: Directory): Promise<FsFile> {
  if ("data" in src) return writeBase64(dir, src.name, src.data);
  if ("uri" in src) return new FsFile(src.uri);
  // The sign-in goes with a file from our own server only; any other address (a storage link) is fetched plainly.
  const path = isServerUrl(src.url) ? src.url.slice(API_URL.length) : src.url.startsWith("/") ? src.url : null;
  const from = path !== null ? await api.authSource(path) : { uri: src.url, headers: undefined };
  const name = src.name ? clean(src.name) : "";
  return FsFile.downloadFileAsync(from.uri, name ? new FsFile(dir, name) : dir, { idempotent: true, ...(from.headers ? { headers: from.headers } : {}) });
}

/** Puts a file in the Eclipse folder in Files, beside (never over) one that has the same name. */
async function toFiles(file: FsFile, name: string): Promise<void> {
  const dot = name.lastIndexOf("."), stem = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : "";
  let to = new FsFile(Paths.document, name);
  for (let i = 2; to.exists; i++) to = new FsFile(Paths.document, `${stem} ${i}${ext}`);
  await file.copy(to);
}

/** Saves one file and says where it went. Returns false (after telling the person) when it could not. */
export async function save(api: SaveAuth, src: SaveSource, quiet = false): Promise<boolean> {
  try {
    return await inTempFolder(async (dir) => {
      const file = await local(api, src, dir);
      const name = clean(src.name || file.name) || FALLBACK;
      if (MEDIA.test(name) || MEDIA.test(file.name)) {
        const perm = await MediaLibrary.requestPermissionsAsync(true);
        if (!perm.granted) { Alert.alert("Photos access is off", "Turn on Photos for Eclipse in the iPhone's Settings to save pictures and videos."); return false; }
        try {
          await MediaLibrary.saveToLibraryAsync(file.uri);
          if (!quiet) Alert.alert("Saved to Photos");
          return true;
        } catch { /* a kind Photos does not take: it goes to Files below */ }
      }
      await toFiles(file, name);
      if (!quiet) Alert.alert("Saved to Files", "You'll find it in the Files app, On My iPhone, Eclipse.");
      return true;
    });
  } catch {
    Alert.alert("Could not save the file", "Please try again.");
    return false;
  }
}

/** A message from one of the website's screens running in a web view (see scripts/web-save.ts). True when it was a save. */
export function webSave(api: SaveAuth, m: { k: string; url?: string; data?: string; name?: string }): boolean {
  if (m.k === "save" && m.data) { void save(api, { data: m.data, name: m.name || FALLBACK }); return true; }
  if (m.k === "saveUrl" && m.url) { void save(api, { url: m.url, name: m.name }); return true; }
  if (m.k === "saveFailed") { Alert.alert("Could not save the file", "Please try again."); return true; }
  return false;
}
