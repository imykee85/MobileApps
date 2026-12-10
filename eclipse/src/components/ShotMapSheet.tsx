import { useEffect, useMemo, useRef, useState } from "react";
import type { ComponentType, Ref } from "react";
import { ActivityIndicator, Modal, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { SHOT_CSS, SHOT_JS } from "@/generated/shot-page";
import { AtlasPanel } from "@/components/AtlasPanel";
import { useApi } from "@/lib/api";
import { getHost, setHost, type ControlPatch, type Host } from "@/lib/atlas/store";
import { API_URL } from "@/lib/config";
import { useTheme } from "@/theme";

// ShotMap on the phone: the website's own ShotMap editor (bundled by scripts/build-shot.mjs) runs in a web view. It talks to Eclipse with the app's sign-in token, which is refreshed while it is open.
export type ShotUse = { guide: { id: string; url: string; seconds: number }; prompt: string; aspect: string; seconds: number; refs: { type: "upload" | "render"; id: string; label?: string; url: string }[] };
const WV = WebView as unknown as ComponentType<Record<string, unknown> & { ref?: Ref<WebView> }>;

export function ShotMapSheet({ open, onClose, onUse, projectId, model }: { open: boolean; onClose: () => void; onUse: (u: ShotUse) => void; projectId?: string | null; model?: { id: string; name: string } | null }) {
  const t = useTheme();
  const api = useApi(); const apiRef = useRef(api); apiRef.current = api;
  const web = useRef<WebView>(null);
  const insets = useSafeAreaInsets();
  const [token, setToken] = useState<string | null>(null);
  const [atlasOpen, setAtlasOpen] = useState(false);
  const ctx = useRef<{ prompt: string; settings: string[]; screen: string[]; message?: string }>({ prompt: "", settings: [], screen: [] });
  const opts = useRef<string[]>([]);
  const waits = useRef(new Map<string, (r: { set: string[]; refused: string[] }) => void>());
  const run = (js: string) => web.current?.injectJavaScript(`${js};true;`);
  // While ShotMap is open, Atlas works on ShotMap: what the editor reports is his context, and what he proposes is applied inside the editor. The screen's own host comes back on close.
  useEffect(() => {
    if (!open) { setAtlasOpen(false); return; }
    const prev = getHost();
    const h: Host = {
      page: "shotmap",
      context: () => ({ prompt: ctx.current.prompt, settings: ctx.current.settings, screen: ctx.current.screen, message: ctx.current.message }),
      setPrompt: (text) => run(`window.__aSetPrompt(${JSON.stringify(text)})`),
      generate: async () => "ShotMap makes the guide video when you press Use video.",
      controls: {
        options: () => opts.current,
        apply: (p: ControlPatch) => new Promise((res) => {
          const id = String(Date.now()) + Math.random();
          waits.current.set(id, res);
          setTimeout(() => { if (waits.current.delete(id)) res({ set: [], refused: ["ShotMap did not answer."] }); }, 8000);
          run(`window.__aApply(${JSON.stringify(id)}, ${JSON.stringify(p)})`);
        }),
      },
    };
    setHost(h);
    return () => { setHost(prev); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    if (!open) { setToken(null); return; }
    let live = true;
    const refresh = () => apiRef.current.getToken().then((x) => { if (!live || !x) return; setToken((c) => c ?? x); web.current?.injectJavaScript(`window.__ECL&&(window.__ECL.token=${JSON.stringify(x)});true;`); }).catch(() => {});
    void refresh();
    const id = setInterval(refresh, 40_000);
    return () => { live = false; clearInterval(id); };
  }, [open]);
  // The page is built once per opening (the token inside it is refreshed by the timer above).
  const source = useMemo(() => {
    if (!open || !token) return null;
    const ecl = { token, theme: t.mode === "light" ? "light" : "dark", project: projectId ?? null, model: model?.id ?? null, modelName: model?.name ?? null };
    const html = `<!doctype html><html data-app-theme="${ecl.theme}"><head><meta name="viewport" content="width=570,user-scalable=no"><style>${SHOT_CSS}</style><style>html{-webkit-text-size-adjust:100%;text-size-adjust:100%}*{box-sizing:border-box}html,body{margin:0;height:100%;background:var(--a-bg,#000);color:var(--a-fg,#fff);font-family:-apple-system,BlinkMacSystemFont,"Inter",system-ui,sans-serif;-webkit-text-size-adjust:100%}#root{min-height:100%}</style></head><body><div id="root" class="a-theme"></div><script>window.__ECL=${JSON.stringify(ecl)}</script><script>${SHOT_JS}</script></body></html>`;
    return { html, baseUrl: API_URL };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, token === null, projectId, model?.id]);
  function onMessage(e: WebViewMessageEvent) {
    try {
      const m = JSON.parse(e.nativeEvent.data) as { k: string; u?: ShotUse; ctx?: typeof ctx.current; options?: string[]; id?: string; r?: { set: string[]; refused: string[] }; on?: boolean };
      if (m.k === "close") onClose();
      else if (m.k === "use" && m.u) onUse(m.u);
      else if (m.k === "ctx" && m.ctx) { ctx.current = m.ctx; opts.current = m.options ?? []; }
      else if (m.k === "ares" && m.id) { const w = waits.current.get(m.id); waits.current.delete(m.id); w?.(m.r ?? { set: [], refused: [] }); }
      else if (m.k === "atlas") { setAtlasOpen(!!m.on); run(`window.dispatchEvent(new CustomEvent("eclipse-atlas",{detail:${m.on ? "true" : "false"}}))`); }
    } catch { /* ignore */ }
  }
  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top, paddingBottom: insets.bottom }}>
        {source ? <WV ref={web} source={source} originWhitelist={["*"]} onMessage={onMessage} javaScriptEnabled domStorageEnabled allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} style={{ flex: 1, backgroundColor: "transparent" }} bounces={false} /> : <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={t.accent} /></View>}
        <AtlasPanel open={atlasOpen} onClose={() => { setAtlasOpen(false); run(`window.dispatchEvent(new CustomEvent("eclipse-atlas",{detail:false}))`); }} />
      </View>
    </Modal>
  );
}
