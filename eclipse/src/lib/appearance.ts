// The accent colour and project folder style chosen in Settings > Appearance, kept on the phone (the web keeps them in the browser). The lists are the web's (src/lib/accent.ts, folder-style.ts).
import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";

export const ACCENTS = [
  { id: "red", name: "Red", light: "#c00707", dark: "#c00707" },
  { id: "blue", name: "Blue and orange", light: "#1d4ed8", dark: "#ff9f1c" },
  { id: "green", name: "Green and pink", light: "#15803d", dark: "#ff6fb5" },
  { id: "violet", name: "Violet and lime", light: "#6d28d9", dark: "#b6f23a" },
  { id: "teal", name: "Teal and coral", light: "#0f766e", dark: "#ff7a59" },
  { id: "navy", name: "Navy and gold", light: "#1e3a8a", dark: "#f5c542" },
  { id: "magenta", name: "Magenta and cyan", light: "#be185d", dark: "#22d3ee" },
  { id: "orange", name: "Orange and blue", light: "#ea580c", dark: "#4da3ff" },
  { id: "mono", name: "Black and white", light: "#111111", dark: "#f5f5f5" },
] as const;
export type AccentId = (typeof ACCENTS)[number]["id"];

export const FOLDER_STYLES = [
  { id: "default", name: "Classic blue" }, { id: "fur", name: "Pink fur" }, { id: "concrete", name: "Concrete" }, { id: "print", name: "Cow print" }, { id: "holo", name: "Holographic" },
  { id: "clouds", name: "Clouds" }, { id: "glass", name: "Black glass" }, { id: "spikes", name: "Spikes" }, { id: "collage", name: "Street collage" }, { id: "metal", name: "Brushed metal" },
] as const;
export type FolderStyle = (typeof FOLDER_STYLES)[number]["id"];
/** Names and dates sit in white on these folders and in dark ink on the others (the web's --fs-ink). */
export const LIGHT_INK: FolderStyle[] = ["glass", "spikes", "print", "concrete"];

type State = { accent: AccentId; folder: FolderStyle };
let state: State = { accent: "red", folder: "default" };
const subs = new Set<() => void>();
const emit = () => { state = { ...state }; subs.forEach((f) => f()); };
void SecureStore.getItemAsync("eclipse-accent").then((v) => { if (ACCENTS.some((a) => a.id === v)) { state.accent = v as AccentId; emit(); } }).catch(() => {});
void SecureStore.getItemAsync("eclipse-folder-style").then((v) => { if (FOLDER_STYLES.some((a) => a.id === v)) { state.folder = v as FolderStyle; emit(); } }).catch(() => {});
export const setAccent = (id: AccentId) => { state.accent = id; emit(); SecureStore.setItemAsync("eclipse-accent", id).catch(() => {}); };
export const setFolderStyle = (id: FolderStyle) => { state.folder = id; emit(); SecureStore.setItemAsync("eclipse-folder-style", id).catch(() => {}); };
export const useAppearance = (): State => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state, () => state);
