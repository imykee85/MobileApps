// The folder pictures travel inside the app, so a project's folder is there as soon as its name is (they used to be fetched from the website).
const ART: Record<string, number> = {
  "clouds": require("../../assets/folders/clouds.webp"),
  "clouds-empty": require("../../assets/folders/clouds-empty.webp"),
  "collage": require("../../assets/folders/collage.webp"),
  "collage-empty": require("../../assets/folders/collage-empty.webp"),
  "concrete": require("../../assets/folders/concrete.webp"),
  "concrete-empty": require("../../assets/folders/concrete-empty.webp"),
  "folder": require("../../assets/folders/folder.webp"),
  "folder-paper": require("../../assets/folders/folder-paper.webp"),
  "fur": require("../../assets/folders/fur.webp"),
  "fur-empty": require("../../assets/folders/fur-empty.webp"),
  "glass": require("../../assets/folders/glass.webp"),
  "glass-empty": require("../../assets/folders/glass-empty.webp"),
  "holo": require("../../assets/folders/holo.webp"),
  "holo-empty": require("../../assets/folders/holo-empty.webp"),
  "metal": require("../../assets/folders/metal.webp"),
  "metal-empty": require("../../assets/folders/metal-empty.webp"),
  "print": require("../../assets/folders/print.webp"),
  "print-empty": require("../../assets/folders/print-empty.webp"),
  "spikes": require("../../assets/folders/spikes.webp"),
  "spikes-empty": require("../../assets/folders/spikes-empty.webp"),
};

/** The picture for a chosen folder style; with finished work inside, the version with paper showing. */
export function folderArt(style: string, hasWork = false): number {
  if (style === "default") return ART[hasWork ? "folder-paper" : "folder"];
  return ART[hasWork || style === "collage" ? style : `${style}-empty`] ?? ART.folder;
}
