import { type ComponentType, type Ref, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ScrollLock } from "./kit";
import { View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { Text } from "@/components/AppText";
import { STAGE_JS } from "@/generated/stage-page";
import { Directory, File as FsFile, Paths } from "expo-file-system";
import { API_URL } from "@/lib/config";
import { useTheme } from "@/theme";

// The 3D stage of Relight and Change Camera. It is the website's own three.js scene (ThreeLight / ThreeCamera, bundled by scripts/build-stage.mjs) running in a web view:
// the picture stands on a floor and lamps or real camera equipment stand round it. The app keeps the state and sends it in; drags come back as messages.
const WV = WebView as unknown as ComponentType<Record<string, unknown> & { ref?: Ref<WebView> }>;

export function Stage<T extends { rotate: number }>({ uri, items, sel, kind, onSelect, onMove }: { uri: string; items: T[]; sel: number; kind: "light" | "camera"; onSelect: (i: number) => void; onMove: (i: number, patch: Record<string, number>) => void }) {
  const t = useTheme();
  const web = useRef<WebView>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const lock = useContext(ScrollLock);
  const live = useRef({ onSelect, onMove });
  live.current = { onSelect, onMove };
  const source = useMemo(() => ({
    html: `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><style>html{-webkit-text-size-adjust:100%;text-size-adjust:100%}*{box-sizing:border-box}html,body{margin:0;height:100%;overflow:hidden;background:${t.input};--a-input:${t.input}}#root{position:fixed;inset:0}.cr-cam-3d{position:relative;width:100%;height:100%}</style></head><body><div id="root"></div><script>${STAGE_JS}</script></body></html>`,
    baseUrl: API_URL,
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [t.input]);
  // The 3D scene draws the picture as a texture. The picture is fetched by the app and handed to the scene as a data address: the web view cannot read the storage address (it is on another site and blocks it), which left the grey square.
  const [pic, setPic] = useState<string | null>(null);
  // Loaded the way the website's scene loads its picture: the bytes of the same picture address, handed to the scene as one data address.
  useEffect(() => {
    let off = false;
    setPic(null);
    (async () => {
      try {
        const f = await FsFile.downloadFileAsync(uri, new Directory(Paths.cache));
        if (!off) setPic(`data:image/jpeg;base64,${f.base64Sync()}`);
      } catch {
        if (!off) setFailed(true);
      }
    })();
    return () => { off = true; };
  }, [uri]);
  const state = JSON.stringify({ kind, thumb: pic ?? "", items, sel });
  useEffect(() => { if (ready && pic) web.current?.injectJavaScript(`window.__stage&&window.__stage(${state});true;`); }, [ready, pic, state]);
  function onMessage(e: WebViewMessageEvent) {
    try {
      const m = JSON.parse(e.nativeEvent.data) as { k: string; i?: number; p?: Record<string, number> };
      if (m.k === "ready") setReady(true);
      else if (m.k === "fail") setFailed(true);
      else if (m.k === "select" && m.i != null) live.current.onSelect(m.i);
      else if (m.k === "move" && m.i != null && m.p) live.current.onMove(m.i, m.p);
    } catch { /* ignore */ }
  }
  return (
    <View onStartShouldSetResponderCapture={() => { lock(true); return false; }} onResponderRelease={() => lock(false)} onResponderTerminate={() => lock(false)} onTouchStart={() => lock(true)} onTouchEnd={() => lock(false)} onTouchCancel={() => lock(false)} style={{ width: "100%", aspectRatio: 300 / 240, borderRadius: 16, overflow: "hidden", backgroundColor: t.input }}>
      {failed
        ? <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 20 }}><Text style={{ color: "#bbb", fontSize: 14, textAlign: "center" }}>The 3D preview isn&apos;t available on this device. Use the controls below.</Text></View>
        : <WV ref={web} source={source} originWhitelist={["*"]} onMessage={onMessage} javaScriptEnabled domStorageEnabled style={{ flex: 1, backgroundColor: "transparent" }} bounces={false} scrollEnabled={false} />}
    </View>
  );
}
