// Pick a picture or video from the phone and send it to Assets (the same /api/uploads the web app uses). Pictures are shrunk to fit the 4 MB request limit.
import { pickFromDevice, pickFromSource, type Source } from "@/lib/device-pick";
import { useCallback } from "react";
import { useApi } from "@/lib/api";
import { askRights } from "@/components/RightsGate";
import { uploadPicture } from "@/lib/asset-upload";

export type UploadedPicture = { id: string; name: string; imageUrl: string; kind: string };

/** Like usePickPicture, for a source already chosen from a "+" menu. */
export function usePickPictureFrom() {
  const api = useApi();
  return useCallback(async (src: Source, projectId?: string | null, kind: "asset" | "character" | "product" | "scene" = "asset"): Promise<UploadedPicture | null> => {
    if (!(await askRights())) return null;
    const a = await pickFromSource(src);
    if (!a) return null;
    if (a.kind !== "picture") throw new Error("Add a picture here.");
    return uploadPicture(api, a.uri, a.name || "picture", kind, projectId, a.width, a.height);
  }, [api]);
}

export function usePickPicture() {
  const api = useApi();
  return useCallback(async (projectId?: string | null, kind: "asset" | "character" | "product" | "scene" = "asset"): Promise<UploadedPicture | null> => {
    if (!(await askRights())) return null;
    const a = await pickFromDevice();
    if (!a) return null;
    if (a.kind !== "picture") throw new Error("Add a picture here.");
    return uploadPicture(api, a.uri, a.name || "picture", kind, projectId, a.width, a.height);
  }, [api]);
}

// Send a picture that was already chosen (the Ingredients dialog picks first, names it, then uploads). Same path as usePickPicture.
export function useSendPicture() {
  const api = useApi();
  return useCallback(async (uri: string, name: string, kind: "character" | "product" | "scene" | "asset", projectId?: string | null, width?: number, height?: number): Promise<UploadedPicture> => {
    return uploadPicture(api, uri, (name || "Ingredient").replace(/[^\w .-]+/g, "_").slice(0, 60), kind, projectId, width, height);
  }, [api]);
}
