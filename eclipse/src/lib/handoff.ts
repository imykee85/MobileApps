// A message that Skills or Tools hands to Core to send at once. It is kept in memory, not in the screen's address: an address can be opened by any link outside the app and is opened again after a restart,
// and either would send the message (and spend credits) without the person asking.
export type CoreMessage = { text: string; /** pictures picked with it: a render's id, or `up_` and an upload's id */ attach: string[] };
let waiting: CoreMessage | null = null;
export const handToCore = (m: CoreMessage) => { waiting = m; };
export const takeForCore = (): CoreMessage | null => { const m = waiting; waiting = null; return m; };
