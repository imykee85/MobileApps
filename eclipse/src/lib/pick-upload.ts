// Pick a picture or video from the phone and send it to Assets (the same /api/uploads the web app uses). Pictures are shrunk to fit the 4 MB request limit.
import * as ImageManipulator from "expo-image-manipulator";
import { pickFromDevice } from "@/lib/device-pick";
import { useCallback } from "react";
import { useApi } from "@/lib/api";
import { askRights } from "@/components/RightsGate";

export type UploadedPicture = { id: string; name: string; imageUrl: string; kind: string };

export function usePickPicture() {
  const api = useApi();
  return useCallback(async (projectId?: string | null, kind: "asset" | "character" | "product" | "scene" = "asset"): Promise<UploadedPicture | null> => {
    if (!(await askRights())) return null;
    const a = await pickFromDevice();
    if (!a) return null;
    if (a.kind !== "picture") throw new Error("Add a picture here.");
    // Resize to at most 2048 px on the long side and re-save as JPEG: the server takes up to 4 MB per picture through this route.
    const long = Math.max(a.width ?? 0, a.height ?? 0);
    const out = await ImageManipulator.manipulateAsync(a.uri, long > 2048 && a.width && a.height ? [{ resize: a.width >= a.height ? { width: 2048 } : { height: 2048 } }] : [], { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG });
    const form = new FormData();
    form.append("file", { uri: out.uri, name: `${(a.name || "picture").replace(/\.[^.]+$/, "")}.jpg`, type: "image/jpeg" } as unknown as Blob);
    form.append("kind", kind); form.append("rights", "1");
    if (projectId) form.append("projectId", projectId);
    return api.upload<UploadedPicture>("/api/uploads", form);
  }, [api]);
}

// Send a picture that was already chosen (the Ingredients dialog picks first, names it, then uploads). Same shrinking and /api/uploads call as usePickPicture.
export function useSendPicture() {
  const api = useApi();
  return useCallback(async (uri: string, name: string, kind: "character" | "product" | "scene", projectId?: string | null, width?: number, height?: number): Promise<UploadedPicture> => {
    const long = Math.max(width ?? 2048, height ?? 2048);
    const out = await ImageManipulator.manipulateAsync(uri, long > 2048 && width && height ? [{ resize: width >= height ? { width: 2048 } : { height: 2048 } }] : [], { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG });
    const form = new FormData();
    form.append("file", { uri: out.uri, name: `${(name || "picture").replace(/[^\w.-]+/g, "_").slice(0, 60)}.jpg`, type: "image/jpeg" } as unknown as Blob);
    form.append("kind", kind); form.append("rights", "1"); form.append("name", name || "Ingredient");
    if (projectId) form.append("projectId", projectId);
    return api.upload<UploadedPicture>("/api/uploads", form);
  }, [api]);
}
