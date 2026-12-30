import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import type { WebView, WebViewMessageEvent } from "react-native-webview";
import { Text } from "@/components/AppText";
import { usePageSignIn, WebPage } from "@/components/WebPage";
import { bundledPage } from "@/lib/web-page";
import { VIEWER_JS } from "@/generated/viewer-page";
import { useApi } from "@/lib/api";
import { save } from "@/lib/save";
import { useTheme } from "@/theme";

// The turntable viewer: scripts/viewer-entry.ts (three.js) runs inside a web view. Drag to turn, pinch to zoom, wireframe, grid, light,
// background, a still picture of the angle and downloads in other formats (made from the loaded model).
export type Bg = "dark" | "light" | "studio";
export type ModelInfo = { faces: number; parts: number; w: number; h: number; d: number };
export type Format = "glb" | "obj" | "stl" | "usdz";
export const FORMATS = [["glb", "GLB", "Textures and colours kept"], ["obj", "OBJ", "Shape only, no colours"], ["stl", "STL", "Shape only, for 3D printing"], ["usdz", "USDZ", "For Apple AR"]] as const;
export type ViewerApi = { still: () => void; download: (f: Format) => void };
export type ViewerProps = { /** the model's path on our server; empty for a file from the phone */ path: string; label: string; wire?: boolean; grid?: boolean; bg?: Bg; bright?: boolean; b64?: string; ext?: string; onInfo?: (i: ModelInfo | null) => void; onNote?: (t: string) => void };

const CSS = "html,body{margin:0;height:100%;overflow:hidden;background:transparent}#root{position:fixed;inset:0}canvas{display:block;width:100%;height:100%;touch-action:none}";
const BACK: Record<Bg, string> = { light: "#efece8", studio: "#2a1212", dark: "#16161a" };
const PIECE = 180_000; // a model from the phone is handed over in pieces of this many characters

export const Viewer3D = forwardRef<ViewerApi, ViewerProps>(function Viewer3D({ b64, ext = "glb", path, label, wire = false, grid = true, bg = "dark", bright = false, onInfo, onNote }, ref) {
  const api = useApi();
  const t = useTheme();
  const web = useRef<WebView>(null);
  const signIn = usePageSignIn(web);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const local = !!b64;
  const source = useMemo(() => signIn && bundledPage({ js: VIEWER_JS, css: CSS, data: { token: signIn.token, user: signIn.user, path, local, ext } }), [signIn, path, local, ext]);
  useEffect(() => { setState("loading"); onInfo?.(null); }, [source]); // eslint-disable-line react-hooks/exhaustive-deps -- only a new page starts over
  const call = (name: "view" | "cmd" | "part" | "partsDone", value?: unknown) => web.current?.injectJavaScript(`window.__${name}&&window.__${name}(${value === undefined ? "" : JSON.stringify(value)});true;`);
  useEffect(() => { call("view", { wire, grid, bright }); }, [wire, grid, bright, state]);
  useImperativeHandle(ref, () => ({ still: () => call("cmd", { t: "still" }), download: (f) => call("cmd", { t: "download", f }) }), []);
  function onMessage(e: WebViewMessageEvent) {
    let m: { k: string; info?: ModelInfo; ext?: string; b64?: string; text?: string };
    try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
    if (m.k === "send" && b64) { for (let i = 0; i < b64.length; i += PIECE) call("part", b64.slice(i, i + PIECE)); call("partsDone"); }
    else if (m.k === "ready") { setState("ready"); onInfo?.(m.info ?? null); }
    else if (m.k === "error") setState("error");
    else if (m.k === "note") onNote?.(m.text ?? "");
    else if (m.k === "file" && m.ext && m.b64) void save(api, { data: m.b64, name: `${label.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "model"}.${m.ext}` });
  }
  return (
    <View style={{ flex: 1, alignSelf: "stretch", width: "100%", backgroundColor: BACK[bg] }}>
      {source ? <WebPage ref={web} source={source} onMessage={onMessage} onContentProcessDidTerminate={signIn?.restart} style={{ flex: 1, backgroundColor: "transparent" }} scrollEnabled={false} bounces={false} /> : null}
      {state !== "ready" ? <View pointerEvents="none" style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", gap: 8 }}>{state === "error" ? <Text style={{ color: t.muted, fontSize: 14 }}>The model could not be shown.</Text> : <><ActivityIndicator color={t.accent} /><Text style={{ color: t.muted, fontSize: 14 }}>Loading model…</Text></>}</View> : null}
    </View>
  );
});
