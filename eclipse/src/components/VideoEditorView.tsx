import { webSave } from "@/lib/save";
import { useEffect, useMemo, useRef, useState, type ComponentType, type Ref } from "react";
import { Modal, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { EDITOR_CSS, EDITOR_JS } from "@/generated/editor-page";
import { AtlasPanel } from "@/components/AtlasPanel";
import { getHost, setHost, type Host } from "@/lib/atlas/store";
import { webHost, onWebMessage, type WebCtx, type WebRefs } from "@/lib/atlas/webhost";
import { useApi } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { useTheme } from "@/theme";
import { useAppearance } from "@/lib/appearance";

// The video editor on the phone: the website's own timeline editor (bundled by scripts/build-editor.mjs) runs in a web view and talks to Eclipse with the app's sign-in token.
// Cut, trim, split, titles, grade and mix on a timeline; Save to Library makes the new video from the person's clip.
const WV = WebView as unknown as ComponentType<Record<string, unknown> & { ref?: Ref<WebView> }>;
export type EditorVideo = { id: string; fileName?: string | null; durationSec?: number | null; aspectRatio?: string | null };

export const editorHtml = (ecl: object) => `<!doctype html><html data-app-theme="${(ecl as { theme: string }).theme}" data-accent="${(ecl as { accent?: string }).accent ?? "red"}"><head><meta name="viewport" content="width=570,user-scalable=no"><style>${EDITOR_CSS}</style><style>html{-webkit-text-size-adjust:100%;text-size-adjust:100%}*{box-sizing:border-box}html,body{margin:0;height:100%;overflow:hidden;background:transparent;color:var(--a-fg,#fff);font-family:-apple-system,BlinkMacSystemFont,"Inter",system-ui,sans-serif}#root{height:100%}</style></head><body><div id="root" class="a-theme"></div><script>window.__ECL=${JSON.stringify(ecl)}</script><script>${EDITOR_JS}</script></body></html>`;

export function VideoEditorView({ open, video, projectId, onClose, onSaved }: { open: boolean; video: EditorVideo | null; projectId: string; onClose: () => void; onSaved: (id?: string) => void }) {
  const t = useTheme(); const app = useAppearance();
  const api = useApi(); const apiRef = useRef(api); apiRef.current = api;
  const web = useRef<WebView>(null);
  const [atlasOpen, setAtlasOpen] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const ctx = useRef<WebCtx>({ prompt: "", settings: [], screen: [] });
  const opts = useRef<string[]>([]);
  const waits = useRef(new Map<string, (r: { set: string[]; refused: string[] }) => void>());
  const toolWaits = useRef(new Map<string, (why: string) => void>());
  const refs: WebRefs = { ctx, opts, waits, tools: toolWaits };
  const run = (js: string) => web.current?.injectJavaScript(`${js};true;`);
  // While the editor is open Atlas works in it: what it reports is his context and the tools it lists run inside it. The screen's own host comes back on close.
  useEffect(() => {
    if (!open) return;
    const prev = getHost();
    const h: Host = webHost("editor", run, refs, "The editor", "Press Save to Library in the editor when it looks right.");
    setHost(h);
    return () => { setHost(prev); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    if (!open) return;
    let live = true;
    const refresh = () => apiRef.current.getToken().then((x) => { if (!live || !x) return; setToken((c) => c ?? x); web.current?.injectJavaScript(`window.__ECL&&(window.__ECL.token=${JSON.stringify(x)});true;`); }).catch(() => {});
    void refresh();
    const id = setInterval(refresh, 40_000);
    return () => { live = false; clearInterval(id); };
  }, [open]);
  const source = useMemo(() => (open && token && video ? { html: editorHtml({ accent: app.accent, token, theme: t.mode === "light" ? "light" : "dark", project: projectId, video }), baseUrl: API_URL } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, token === null, projectId, video?.id]);
  function onMessage(e: WebViewMessageEvent) {
    try {
      const m = JSON.parse(e.nativeEvent.data) as { k: string; id?: string };
      if (onWebMessage(m as never, refs)) return;
      if (m.k === "atlas") { const on = !!(m as { on?: boolean }).on; setAtlasOpen(on); run(`window.dispatchEvent(new CustomEvent("eclipse-atlas",{detail:${on ? "true" : "false"}}))`); return; }
      if (webSave(apiRef.current, m as never)) return;
      if (m.k === "close") onClose();
      else if (m.k === "saved") onSaved(m.id);
    } catch { /* ignore */ }
  }
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "transparent" }}>
        <AtlasPanel open={atlasOpen} onClose={() => { setAtlasOpen(false); run(`window.dispatchEvent(new CustomEvent("eclipse-atlas",{detail:false}))`); }} />
        {source ? <WV ref={web} opaque={false} source={source} originWhitelist={["*"]} onMessage={onMessage} javaScriptEnabled domStorageEnabled allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} style={{ flex: 1, backgroundColor: "transparent" }} /> : null}
      </View>
    </Modal>
  );
}
