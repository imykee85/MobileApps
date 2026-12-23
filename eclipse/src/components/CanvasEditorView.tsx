import { webSave } from "@/lib/save";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ComponentType, Ref } from "react";
import { ActivityIndicator, Modal, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { CANVAS_CSS, CANVAS_JS } from "@/generated/canvas-page";
import { AtlasPanel } from "@/components/AtlasPanel";
import { useApi } from "@/lib/api";
import { getHost, setHost, type ControlPatch, type Host } from "@/lib/atlas/store";
import { API_URL } from "@/lib/config";
import { webHost, onWebMessage, type WebCtx, type WebRefs } from "@/lib/atlas/webhost";
import { useTheme } from "@/theme";
import { useAppearance } from "@/lib/appearance";

const WV = WebView as unknown as ComponentType<Record<string, unknown> & { ref?: Ref<WebView> }>;

// The Canvas editor on the phone: the website's own CanvasView (bundled by scripts/build-canvas.mjs) runs in a web view and talks to Eclipse with the app's sign-in token, refreshed while it is open.
export function CanvasEditorView({ projectId, canvasId, onClose }: { projectId: string; canvasId: string; onClose: () => void }) {
  const t = useTheme(); const app = useAppearance();
  const api = useApi(); const apiRef = useRef(api); apiRef.current = api;
  const web = useRef<WebView>(null);
  const [token, setToken] = useState<string | null>(null);
  const [atlasOpen, setAtlasOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const [full, setFull] = useState(false); // the editor's full-screen mode covers the whole phone, as on the web
  const ctx = useRef<WebCtx>({ prompt: "", settings: [], screen: [] });
  const opts = useRef<string[]>([]);
  const waits = useRef(new Map<string, (r: { set: string[]; refused: string[] }) => void>());
  const toolWaits = useRef(new Map<string, (why: string) => void>());
  const refs: WebRefs = { ctx, opts, waits, tools: toolWaits };
  const run = (js: string) => web.current?.injectJavaScript(`${js};true;`);
  // While the canvas is open, Atlas works on it: what the editor reports is his context, and what he proposes is applied inside the editor. The screen's own host comes back on close.
  useEffect(() => {
    const prev = getHost();
    const h: Host = webHost("canvas", run, refs, "The canvas", "Press Generate on the node to run it.");
    setHost(h);
    return () => { setHost(prev); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    let live = true;
    const refresh = () => apiRef.current.getToken().then((x) => { if (!live || !x) return; setToken((c) => c ?? x); web.current?.injectJavaScript(`window.__ECL&&(window.__ECL.token=${JSON.stringify(x)});true;`); }).catch(() => {});
    void refresh();
    const id = setInterval(refresh, 40_000);
    return () => { live = false; clearInterval(id); };
  }, []);
  const hasToken = token !== null;
  const source = useMemo(() => {
    if (!token) return null;
    const ecl = { accent: app.accent, token, theme: t.mode === "light" ? "light" : "dark", project: projectId, canvas: canvasId };
    const html = `<!doctype html><html data-app-theme="${ecl.theme}" data-accent="${ecl.accent}"><head><meta name="viewport" content="width=570,user-scalable=no"><style>${CANVAS_CSS}</style><style>html{-webkit-text-size-adjust:100%;text-size-adjust:100%}*{box-sizing:border-box}html,body{margin:0;height:100%;overflow:hidden;background:var(--a-bg,#000);color:var(--a-fg,#fff);font-family:-apple-system,BlinkMacSystemFont,"Inter",system-ui,sans-serif;-webkit-text-size-adjust:100%}#root{height:100%}.cv-wrap:not(.is-full),.cv-loading{top:0!important;bottom:0!important;z-index:1!important}.cv-dock .cv-pop{bottom:0!important}</style></head><body><div id="root" class="a-theme"></div><script>window.__ECL=${JSON.stringify(ecl)}</script><script>${CANVAS_JS}</script></body></html>`;
    return { html, baseUrl: API_URL };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasToken, projectId, canvasId]);
  function onMessage(e: WebViewMessageEvent) {
    try {
      const m = JSON.parse(e.nativeEvent.data) as { k: string; ctx?: typeof ctx.current; options?: string[]; id?: string; r?: { set: string[]; refused: string[] }; on?: boolean };
      if (webSave(apiRef.current, m as never)) return;
      if (m.k === "close") onClose();
      else if (m.k === "full") setFull(!!m.on);
      else if (onWebMessage(m as never, refs)) { /* context, applied settings and tool answers */ }
      else if (m.k === "atlas") { setAtlasOpen(!!m.on); run(`window.dispatchEvent(new CustomEvent("eclipse-atlas",{detail:${m.on ? "true" : "false"}}))`); }
    } catch { /* ignore */ }
  }
  const view = (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      {source ? <WV ref={web} source={source} originWhitelist={["*"]} onMessage={onMessage} javaScriptEnabled domStorageEnabled allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} style={{ flex: 1, backgroundColor: "transparent" }} bounces={false} /> : <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={t.accent} /></View>}
      <AtlasPanel open={atlasOpen} onClose={() => { setAtlasOpen(false); run(`window.dispatchEvent(new CustomEvent("eclipse-atlas",{detail:false}))`); }} />
    </View>
  );
  // Full screen opens the editor in a full-screen layer over the app's header and tab bar. The editor restarts there (its work is saved as you go).
  // The editor's own top bar sits below the phone's status bar and home indicator (the full-screen layer starts at the very top of the phone).
  if (full) return <Modal visible presentationStyle="fullScreen" animationType="fade" supportedOrientations={["portrait"]} onRequestClose={() => { setFull(false); run('document.querySelector(".cv-wrap.is-full .cv-fit")?.click();true;'); }}><View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom, backgroundColor: t.bg }}>{view}</View></Modal>;
  return view;
}
