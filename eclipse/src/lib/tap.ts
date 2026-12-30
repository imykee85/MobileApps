import { requireOptionalNativeModule } from "expo";
import * as Haptics from "expo-haptics";

// What the hand feels. Our own small module (modules/tap) fires at once; expo-haptics is only the stand-in where that module is missing (Android, an older build).
const own = requireOptionalNativeModule<{ ready: () => void; thud: () => void; tick: () => void }>("EclipseTap");
/** A finger came down that may become a hold: the motor wakes up, so the tap comes without a delay. */
export const tapReady = () => { own?.ready(); };
export const thud = () => { if (own) own.thud(); else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}); };
export const tick = () => { if (own) own.tick(); else Haptics.selectionAsync().catch(() => {}); };
