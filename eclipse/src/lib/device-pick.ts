// The "+" on every upload: the iPhone's own menu with Photo Library, Take Photo or Video and Choose Files (the same three the website shows on an iPhone).
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { ActionSheetIOS, Platform } from "react-native";
import { kindOf, type Picked } from "@/lib/asset-upload";

export type DevicePick = Picked & { width?: number; height?: number };
export type Source = "library" | "camera" | "files";

function chooseSource(): Promise<Source | null> {
  if (Platform.OS !== "ios") return Promise.resolve("files");
  return new Promise((resolve) => {
    ActionSheetIOS.showActionSheetWithOptions(
      { options: ["Photo Library", "Take Photo or Video", "Choose Files", "Cancel"], cancelButtonIndex: 3 },
      (i) => resolve(i === 0 ? "library" : i === 1 ? "camera" : i === 2 ? "files" : null),
    );
  });
}

function fromAsset(a: ImagePicker.ImagePickerAsset): DevicePick | null {
  const isVideo = a.type === "video";
  const name = a.fileName ?? (isVideo ? "Video.mov" : "Photo.jpg");
  const mime = a.mimeType ?? (isVideo ? "video/quicktime" : "image/jpeg");
  return { uri: a.uri, name, size: a.fileSize ?? 0, mime, kind: isVideo ? "video" : "picture", width: a.width, height: a.height };
}

/** Opens the menu and returns what the person chose, or null if they cancelled. Throws a plain message when access is refused. */
export async function pickFromDevice(chosen?: Source): Promise<DevicePick | null> {
  const src = chosen ?? (await chooseSource());
  if (!src) return null;
  return pickFromSource(src);
}

/** The picture or file for a source already chosen from a "+" menu (the same checks as pickFromDevice). */
export async function pickFromSource(src: Source): Promise<DevicePick | null> {
  if (src === "files") {
    const r = await DocumentPicker.getDocumentAsync({ type: "*/*", copyToCacheDirectory: true, multiple: false });
    const a = r.canceled ? null : r.assets?.[0];
    if (!a) return null;
    const kind = kindOf(a.name, a.mimeType ?? "");
    if (!kind) throw new Error("That file type can't be used here. Add a picture, a video or a sound.");
    return { uri: a.uri, name: a.name, size: a.size ?? 0, mime: a.mimeType ?? "", kind };
  }
  if (src === "camera") {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error("Allow camera access in Settings to take a photo or video.");
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ["images", "videos"], quality: 1, allowsEditing: false });
    return r.canceled || !r.assets[0] ? null : fromAsset(r.assets[0]);
  }
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error("Allow photo access in Settings to add from your library.");
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images", "videos"], quality: 1, allowsEditing: false });
  return r.canceled || !r.assets[0] ? null : fromAsset(r.assets[0]);
}

/** The same menu, answering in the shape of the system file chooser, so every place that took a file keeps its own checks and only the way of choosing changes. */
export async function pickDeviceDocs(o: DocumentPicker.DocumentPickerOptions = {}, chosen?: Source): Promise<DocumentPicker.DocumentPickerResult> {
  const none = { canceled: true, assets: null } as DocumentPicker.DocumentPickerResult;
  const src = chosen ?? (await chooseSource());
  if (!src) return none;
  return pickDocsFromSource(src, o);
}

/** The same as pickDeviceDocs for a source already chosen from a "+" menu. */
export async function pickDocsFromSource(src: Source, o: DocumentPicker.DocumentPickerOptions = {}): Promise<DocumentPicker.DocumentPickerResult> {
  const none = { canceled: true, assets: null } as DocumentPicker.DocumentPickerResult;
  if (src === "files") return DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, ...o });
  const lib = src === "library";
  const perm = lib ? await ImagePicker.requestMediaLibraryPermissionsAsync() : await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) throw new Error(lib ? "Allow photo access in Settings to add from your library." : "Allow camera access in Settings to take a photo or video.");
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images", "videos"], quality: 1, allowsEditing: false };
  const r = lib ? await ImagePicker.launchImageLibraryAsync({ ...opts, allowsMultipleSelection: !!o.multiple }) : await ImagePicker.launchCameraAsync(opts);
  if (r.canceled || !r.assets.length) return none;
  return {
    canceled: false,
    assets: r.assets.map((a) => {
      const video = a.type === "video";
      return { uri: a.uri, name: a.fileName ?? (video ? "Video.mov" : "Photo.jpg"), size: a.fileSize, mimeType: a.mimeType ?? (video ? "video/quicktime" : "image/jpeg"), lastModified: Date.now() } as DocumentPicker.DocumentPickerAsset;
    }),
  } as DocumentPicker.DocumentPickerResult;
}
