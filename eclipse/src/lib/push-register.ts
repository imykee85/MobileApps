// Registers this phone for alerts, once per token. Kept apart from the phone's own parts so it can be tested without a phone.
export type DeviceToken = { data: unknown };
/** `ask` gives the Expo token (for a phone token already in hand, or it fetches one, which makes the phone ANNOUNCE its token again); `send` hands it to the server. */
export function pushRegistrar<D extends DeviceToken>(ask: (device?: D) => Promise<string | null>, send: (token: string) => Promise<unknown>) {
  let live = true, sent = "", announced = "", tries = 0;
  const register = async (device?: D) => {
    const token = await ask(device).catch(() => null);
    if (!live || !token || token === sent || tries >= 5) return; // already on the server, or it keeps refusing: tried again the next time the app opens
    sent = token; tries++;
    await send(token).catch(() => { sent = ""; });
  };
  return {
    start: () => register(),
    /** The phone announced its token. It is handed on, never asked for afresh, and a repeat is ignored: otherwise asking and announcing call each other without end. */
    announce: async (device: D) => { const key = JSON.stringify(device.data); if (key === announced) return; announced = key; await register(device); },
    stop: () => { live = false; },
  };
}
