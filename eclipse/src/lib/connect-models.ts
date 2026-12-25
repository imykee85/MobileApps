import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";

// Core's models, copied from the web (src/lib/connect-models.ts). The choice is kept on the phone and shared by the chip and by Atlas.
export type ConnectModel = { id: string; name: string; blurb?: string; vendor: string; tag?: string; featured?: boolean };
export const connectModels: ConnectModel[] = [
  { id: "auto", name: "Auto", blurb: "Core's recommended model for everyday work", vendor: "Core", tag: "Recommended", featured: true },
  { id: "claude-opus-5-5", name: "Core Max", blurb: "Deepest thinking for big concepts and hard problems. Uses more credits (about 2x Pro)", vendor: "Core", featured: true },
  { id: "claude-sonnet-5-5", name: "Core Pro", blurb: "Balanced speed and quality for everyday work. Standard credit use", vendor: "Core", featured: true },
  { id: "claude-haiku-5-5", name: "Core Lite", blurb: "Fastest, for quick answers and small edits. Uses very few credits", vendor: "Core", featured: true },
];
const KEY = "eclipse-connect-model";
let current = connectModels[0].id;
const subs = new Set<() => void>();
SecureStore.getItemAsync(KEY).then((v) => { if (v && connectModels.some((m) => m.id === v)) { current = v; subs.forEach((f) => f()); } }).catch(() => {});
export const getConnectModel = () => connectModels.find((m) => m.id === current) ?? connectModels[0];
export function setConnectModel(id: string) { if (!connectModels.some((m) => m.id === id)) return; current = id; SecureStore.setItemAsync(KEY, id).catch(() => {}); subs.forEach((f) => f()); }
export function useConnectModel() {
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick((n) => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return { model: getConnectModel(), setModel: setConnectModel };
}
