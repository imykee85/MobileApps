/** The phone's own liquid glass tab bar exists on the iPhone only (NativeTabBar.ios.tsx); everywhere else the app draws its bar itself. */
export const nativeTabBar = false;
export function NativeTabBar() { return null; }
