// Every save, download and export in the app ends here: pictures and videos go straight into Photos, every other file into the Eclipse folder in the Files app.
import { Directory, File as FsFile, Paths } from "expo-file-system";
import * as MediaLibrary from "expo-media-library/legacy";
import { Alert } from "react-native";
import { API_URL } from "@/lib/config";

/** A file on the server (a path or a full address), a file already on the phone, or base64 bytes made by a screen. */
export type SaveSource = { url: string; name?: string | null } | { uri: string; name?: string | null } | { data: string; name: string };
export type SaveAuth = { authSource: (path: string) => Promise<{ uri: string; headers: Record<string, string> }> };

const MEDIA = /\.(png|jpe?g|webp|gif|heic|mp4|mov|m4v)$/i;
const clean = (n: string) => n.replace(/[^\w.\- ]+/g, "-").replace(/^\.+/, "").slice(-80);

async function local(api: SaveAuth, src: SaveSource, dir: Directory): Promise<FsFile> {
  if ("data" in src) { const f = new FsFile(dir, clean(src.name) || "eclipse-file"); f.create({ overwrite: true }); f.write(src.data, { encoding: "base64" }); return f; }
  if ("uri" in src) return new FsFile(src.uri);
  const own = src.url.startsWith("/") || src.url.startsWith(API_URL);
  const from = own ? await api.authSource(src.url.replace(API_URL, "")) : { uri: src.url, headers: undefined };
  const name = src.name ? clean(src.name) : "";
  return FsFile.downloadFileAsync(from.uri, name ? new FsFile(dir, name) : dir, { idempotent: true, ...(from.headers ? { headers: from.headers } : {}) });
}

/** Saves one file and says where it went. Returns false (after telling the person) when it could not. */
export async function save(api: SaveAuth, src: SaveSource, quiet = false): Promise<boolean> {
  try {
    const dir = new Directory(Paths.cache, `save-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
    dir.create();
    const file = await local(api, src, dir);
    const name = clean(src.name || file.name) || "eclipse-file";
    if (MEDIA.test(name) || MEDIA.test(file.name)) {
      const perm = await MediaLibrary.requestPermissionsAsync(true);
      if (!perm.granted) { Alert.alert("Photos access is off", "Turn on Photos for Eclipse in the iPhone's Settings to save pictures and videos."); return false; }
      try {
        await MediaLibrary.saveToLibraryAsync(file.uri);
        if (!quiet) Alert.alert("Saved to Photos");
        return true;
      } catch { /* a kind Photos does not take: it goes to Files below */ }
    }
    const dot = name.lastIndexOf(".");
    let to = new FsFile(Paths.document, name);
    for (let i = 2; to.exists; i++) to = new FsFile(Paths.document, dot > 0 ? `${name.slice(0, dot)} ${i}${name.slice(dot)}` : `${name} ${i}`);
    await file.copy(to);
    if (!quiet) Alert.alert("Saved to Files", "You'll find it in the Files app, On My iPhone, Eclipse.");
    return true;
  } catch {
    Alert.alert("Could not save the file", "Please try again.");
    return false;
  }
}

/** A message from one of the website's screens running in a web view (see scripts/web-save.ts). True when it was a save. */
export function webSave(api: SaveAuth, m: { k: string; url?: string; data?: string; name?: string }): boolean {
  if (m.k === "save" && m.data) { void save(api, { data: m.data, name: m.name || "eclipse-file" }); return true; }
  if (m.k === "saveUrl" && m.url) { void save(api, { url: m.url, name: m.name }); return true; }
  if (m.k === "saveFailed") { Alert.alert("Could not save the file", "Please try again."); return true; }
  return false;
}
