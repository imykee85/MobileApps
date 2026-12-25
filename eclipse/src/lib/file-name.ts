/** The name a picture or video is shown by everywhere: its file name without the date and time, e.g. es_a1b2c3.png. Never its prompt. */
export const shortName = (name: string | null | undefined) => (name ?? "").replace(/_\d{8}-\d{6}-/, "_");
export const tileName = (r: { fileName?: string | null; kind?: string }) => shortName(r.fileName) || (r.kind === "video" ? "Video" : "Picture");
