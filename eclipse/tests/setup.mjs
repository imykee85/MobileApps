// Lets node run the app's plain modules: "@/" points at src, and the few phone packages they touch are replaced by small stand-ins.
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";

const root = new URL("../", import.meta.url);
const stand = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const phone = {
  "react-native": stand(`export const opened = []; export const Linking = { openURL: async (u) => { opened.push(u); } }; export const AppState = {}; export const Platform = { OS: "ios" };`),
  "expo-secure-store": stand(`export const kept = new Map(); export const getItemAsync = async (k) => kept.get(k) ?? null; export const setItemAsync = async (k, v) => { kept.set(k, v); }; export const deleteItemAsync = async (k) => { kept.delete(k); };`),
};
registerHooks({
  resolve(name, context, next) {
    if (phone[name]) return { url: phone[name], shortCircuit: true };
    if (name.startsWith("@/")) {
      const base = new URL(`src/${name.slice(2)}`, root);
      const url = [".ts", ".tsx", "/index.ts"].map((end) => base.href + end).find((u) => existsSync(new URL(u)));
      return next(url ?? pathToFileURL(base.pathname).href, context);
    }
    return next(name, context);
  },
});
