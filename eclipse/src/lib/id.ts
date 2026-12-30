let made = 0;
/** An id that is new on this phone, for things that are named before the server knows them (chat lines, canvas nodes, a batch of renders). */
export const newId = (prefix = ""): string => `${prefix}${Date.now().toString(36)}${(made++).toString(36)}${Math.random().toString(36).slice(2, 8)}`;
/** A whole number from `low` to `high`, both included. */
export const randomInt = (low: number, high: number): number => low + Math.floor(Math.random() * (high - low + 1));
