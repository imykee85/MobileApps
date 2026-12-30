// A 3D file the person opened from their device in Design Studio, handed to ShotMap without going through the server (the file can be large, so it is kept here, not in a route address).
export type LocalModel = { b64: string; name: string; ext: string };
let cur: LocalModel | null = null;
export const setLocalModel = (m: LocalModel | null) => { cur = m; };
export const getLocalModel = () => cur;
