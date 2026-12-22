import * as ImageManipulator from "expo-image-manipulator";
import { Directory, File as FsFile, Paths } from "expo-file-system";
import { type ComponentType, type Ref, useContext, useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { Text } from "@/components/AppText";
import { STAGE_JS } from "@/generated/stage-page";
import { useApi } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { useTheme } from "@/theme";
import { ScrollLock } from "./kit";

// The 3D stage of Relight and Change Camera. It is the website's own three.js scene (ThreeLight / ThreeCamera, bundled by scripts/build-stage.mjs) running in a web view:
// the picture stands on a floor and lamps or real camera equipment stand round it. The app keeps the state and sends it in; drags come back as messages.
const WV = WebView as unknown as ComponentType<Record<string, unknown> & { ref?: Ref<WebView> }>;
const MAX_SIDE = 1280; // plenty for the stage; a 4K original would be a very large message to the web view

/** Runs `use` on a downloaded copy. Every download has its own file name: the phone refuses to download over a file that is already there, and the same picture always comes with the same name. */
async function withCopy<T>(url: string, headers: Record<string, string> | undefined, use: (file: string) => Promise<T>): Promise<T> {
  const to = new FsFile(new Directory(Paths.cache), `stage-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  try {
    const f = await FsFile.downloadFileAsync(url, to, { idempotent: true, ...(headers ? { headers } : {}) });
    return await use(f.uri);
  } finally {
    try { if (to.exists) to.delete(); } catch { /* the phone clears the cache itself */ }
  }
}
async function asDataAddress(file: string): Promise<string> {
  const ctx = ImageManipulator.ImageManipulator.manipulate(file);
  let img = await ctx.renderAsync();
  if (Math.max(img.width, img.height) > MAX_SIDE) img = await ctx.resize(img.width >= img.height ? { width: MAX_SIDE } : { height: MAX_SIDE }).renderAsync();
  const out = await img.saveAsync({ base64: true, compress: 0.85, format: ImageManipulator.SaveFormat.JPEG });
  if (!out.base64) throw new Error("no picture");
  return `data:image/jpeg;base64,${out.base64}`;
}

export function Stage<T extends { rotate: number }>({ uri, sourceId, items, sel, kind, onSelect, onMove }: { uri: string; sourceId?: string; items: T[]; sel: number; kind: "light" | "camera"; onSelect: (i: number) => void; onMove: (i: number, patch: Record<string, number>) => void }) {
  const t = useTheme();
  const api = useApi();
  const web = useRef<WebView>(null);
  const [ready, setReady] = useState(0); // counts page loads, so a page that was reloaded gets everything again
  const [page, setPage] = useState(0);
  const [failed, setFailed] = useState(false);
  const lock = useContext(ScrollLock);
  const live = useRef({ onSelect, onMove });
  live.current = { onSelect, onMove };
  const source = useMemo(() => ({
    html: `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><style>html{-webkit-text-size-adjust:100%;text-size-adjust:100%}*{box-sizing:border-box}html,body{margin:0;height:100%;overflow:hidden;background:${t.input};--a-input:${t.input}}#root{position:fixed;inset:0}.cr-cam-3d{position:relative;width:100%;height:100%}</style></head><body><div id="root"></div><script>${STAGE_JS}</script></body></html>`,
    baseUrl: API_URL,
  }), [t.input]);
  // The web view cannot read the storage address itself (another site), so the app hands it the picture as a data address. The picture's own link lasts ten minutes, so an
  // old one falls back to the signed-in address; a still taken from a clip is already a file on the phone. Without any picture the scene still runs, as it does on the website.
  const [pic, setPic] = useState<string | null>(null);
  useEffect(() => {
    let off = false;
    setPic(null);
    if (!uri) return;
    (async () => {
      let data = "";
      try {
        data = /^https?:/i.test(uri) ? await withCopy(uri, undefined, asDataAddress) : await asDataAddress(uri);
      } catch {
        try { if (sourceId) data = await withCopy(`${API_URL}/api/generations/${sourceId}/file`, await api.headers(), asDataAddress); } catch { /* shown without the picture */ }
      }
      if (!off) setPic(data);
    })();
    return () => { off = true; };
  }, [uri, sourceId, api]);
  // The picture is sent once; after that only the lights or cameras travel, so a slider stays smooth.
  const state = JSON.stringify({ kind, items, sel });
  const first = useRef(state);
  first.current = state;
  useEffect(() => { if (ready && pic !== null) web.current?.injectJavaScript(`window.__stage&&window.__stage(Object.assign(${first.current},{thumb:${JSON.stringify(pic)}}));true;`); }, [ready, pic]);
  useEffect(() => { if (ready && pic !== null) web.current?.injectJavaScript(`window.__stage&&window.__stage(${state});true;`); }, [ready, pic, state]);
  function onMessage(e: WebViewMessageEvent) {
    try {
      const m = JSON.parse(e.nativeEvent.data) as { k: string; i?: number; p?: Record<string, number> };
      if (m.k === "ready") setReady((n) => n + 1);
      else if (m.k === "fail") setFailed(true);
      else if (m.k === "select" && m.i != null) live.current.onSelect(m.i);
      else if (m.k === "move" && m.i != null && m.p) live.current.onMove(m.i, m.p);
    } catch { /* ignore */ }
  }
  return (
    <View onStartShouldSetResponderCapture={() => { lock(true); return false; }} onResponderRelease={() => lock(false)} onResponderTerminate={() => lock(false)} onTouchStart={() => lock(true)} onTouchEnd={() => lock(false)} onTouchCancel={() => lock(false)} style={{ width: "100%", aspectRatio: 1, borderRadius: 16, overflow: "hidden", backgroundColor: t.input }}>
      {failed
        ? <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 20 }}><Text style={{ color: "#bbb", fontSize: 14, textAlign: "center" }}>The 3D preview isn&apos;t available on this device. Use the controls below.</Text></View>
        : <WV key={page} ref={web} onContentProcessDidTerminate={() => setPage((n) => n + 1)} source={source} originWhitelist={["*"]} onMessage={onMessage} javaScriptEnabled domStorageEnabled style={{ flex: 1, backgroundColor: "transparent" }} bounces={false} scrollEnabled={false} />}
    </View>
  );
}

/** The rainbow square: the browser's own colour control, the same one the website uses, so a tap opens the phone's colour picker. */
export function CustomColor({ value, on, onChange }: { value: string; on: boolean; onChange: (hex: string) => void }) {
  const t = useTheme();
  const web = useRef<WebView>(null);
  const html = useMemo(() => ({ html: `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><style>html,body{margin:0;height:100%;overflow:hidden;background:conic-gradient(red,yellow,lime,cyan,blue,magenta,red)}input{position:fixed;inset:0;width:100%;height:100%;opacity:0;margin:0;padding:0;border:0}</style></head><body><input id="c" type="color" aria-label="Custom colour"><script>var c=document.getElementById("c");c.addEventListener("input",function(){window.ReactNativeWebView.postMessage(c.value)})</script></body></html>` }), []);
  const set = `document.getElementById("c").value=${JSON.stringify(value)};true;`;
  useEffect(() => { web.current?.injectJavaScript(set); }, [set]);
  return (
    <View style={{ width: 26, height: 26, borderRadius: 9, borderWidth: 2, borderColor: on ? "#4f6bff" : "transparent", alignItems: "center", justifyContent: "center" }}>
      <View style={{ width: 22, height: 22, borderRadius: 7, overflow: "hidden", backgroundColor: t.input }}>
        <WV ref={web} source={html} originWhitelist={["*"]} onLoadEnd={() => web.current?.injectJavaScript(set)} onMessage={(e: WebViewMessageEvent) => { if (/^#[0-9a-f]{6}$/i.test(e.nativeEvent.data)) onChange(e.nativeEvent.data); }} scrollEnabled={false} bounces={false} style={{ flex: 1 }} />
      </View>
    </View>
  );
}
