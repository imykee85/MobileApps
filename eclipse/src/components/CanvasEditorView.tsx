import { useEffect, useMemo, useRef, useState } from "react";
import type { ComponentType, Ref } from "react";
import { ActivityIndicator, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { CANVAS_CSS, CANVAS_JS } from "@/generated/canvas-page";
import { AtlasPanel } from "@/components/AtlasPanel";
import { useApi } from "@/lib/api";
import { getHost, setHost, type ControlPatch, type Host } from "@/lib/atlas/store";
import { API_URL } from "@/lib/config";
import { useTheme } from "@/theme";

const WV = WebView as unknown as ComponentType<Record<string, unknown> & { ref?: Ref<WebView> }>;

// The Canvas editor on the phone: the website's own CanvasView (bundled by scripts/build-canvas.mjs) runs in a web view and talks to Eclipse with the app's sign-in token, refreshed while it is open.
export function CanvasEditorView({ projectId, canvasId, onClose }: { projectId: string; canvasId: string; onClose: () => void }) {
  const t = useTheme();
  const api = useApi(); const apiRef = useRef(api); apiRef.current = api;
  const web = useRef<WebView>(null);
  const [token, setToken] = useState<string | null>(null);
  const [atlasOpen, setAtlasOpen] = useState(false);
  const ctx = useRef<{ prompt: string; settings: string[]; screen: string[]; message?: string }>({ prompt: "", settings: [], screen: [] });
  const opts = useRef<string[]>([]);
  const waits = useRef(new Map<string, (r: { set: string[]; refused: string[] }) => void>());
  const run = (js: string) => web.current?.injectJavaScript(`${js};true;`);
  // While the canvas is open, Atlas works on it: what the editor reports is his context, and what he proposes is applied inside the editor. The screen's own host comes back on close.
  useEffect(() => {
    const prev = getHost();
    const h: Host = {
      page: "studio",
      context: () => ({ prompt: ctx.current.prompt, settings: ctx.current.settings, screen: ctx.current.screen, message: ctx.current.message }),
      setPrompt: (text) => run(`window.__aSetPrompt(${JSON.stringify(text)})`),
      generate: async () => "Press Generate on the node to run it.",
      controls: {
        options: () => opts.current,
        apply: (p: ControlPatch) => new Promise((res) => {
          const id = String(Date.now()) + Math.random();
          waits.current.set(id, res);
          setTimeout(() => { if (waits.current.delete(id)) res({ set: [], refused: ["The canvas did not answer."] }); }, 8000);
          run(`window.__aApply(${JSON.stringify(id)}, ${JSON.stringify(p)})`);
        }),
      },
    };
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
  const source = useMemo(() => {
    if (!token) return null;
    const ecl = { token, theme: t.mode === "light" ? "light" : "dark", project: projectId, canvas: canvasId };
    const html = `<!doctype html><html data-app-theme="${ecl.theme}"><head><meta name="viewport" content="width=570,user-scalable=no"><style>${CANVAS_CSS}</style><style>html{-webkit-text-size-adjust:100%;text-size-adjust:100%}*{box-sizing:border-box}html,body{margin:0;height:100%;overflow:hidden;background:var(--a-bg,#000);color:var(--a-fg,#fff);font-family:-apple-system,BlinkMacSystemFont,"Inter",system-ui,sans-serif;-webkit-text-size-adjust:100%}#root{height:100%}.cv-wrap:not(.is-full),.cv-loading{top:0!important;bottom:0!important;z-index:1!important}.cv-dock .cv-pop{bottom:0!important}</style></head><body><div id="root" class="a-theme"></div><script>window.__ECL=${JSON.stringify(ecl)}</script><script>${CANVAS_JS}</script></body></html>`;
    return { html, baseUrl: API_URL };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token === null, projectId, canvasId]);
  function onMessage(e: WebViewMessageEvent) {
    try {
      const m = JSON.parse(e.nativeEvent.data) as { k: string; ctx?: typeof ctx.current; options?: string[]; id?: string; r?: { set: string[]; refused: string[] }; on?: boolean };
      if (m.k === "close") onClose();
      else if (m.k === "ctx" && m.ctx) { ctx.current = m.ctx; opts.current = m.options ?? []; }
      else if (m.k === "ares" && m.id) { const w = waits.current.get(m.id); waits.current.delete(m.id); w?.(m.r ?? { set: [], refused: [] }); }
      else if (m.k === "atlas") { setAtlasOpen(!!m.on); run(`window.dispatchEvent(new CustomEvent("eclipse-atlas",{detail:${m.on ? "true" : "false"}}))`); }
    } catch { /* ignore */ }
  }
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      {source ? <WV ref={web} source={source} originWhitelist={["*"]} onMessage={onMessage} javaScriptEnabled domStorageEnabled allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} style={{ flex: 1, backgroundColor: "transparent" }} bounces={false} /> : <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={t.accent} /></View>}
      <AtlasPanel open={atlasOpen} onClose={() => { setAtlasOpen(false); run(`window.dispatchEvent(new CustomEvent("eclipse-atlas",{detail:false}))`); }} />
    </View>
  );
}
