import { useEffect, useMemo, useRef, useState, type ComponentType, type Ref } from "react";
import { Modal, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { EDITOR_CSS, EDITOR_JS } from "@/generated/editor-page";
import { useApi } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { useTheme } from "@/theme";

// The video editor on the phone: the website's own timeline editor (bundled by scripts/build-editor.mjs) runs in a web view and talks to Eclipse with the app's sign-in token.
// Cut, trim, split, titles, grade and mix on a timeline; Save to Library makes the new video from the person's clip.
const WV = WebView as unknown as ComponentType<Record<string, unknown> & { ref?: Ref<WebView> }>;
export type EditorVideo = { id: string; fileName?: string | null; durationSec?: number | null; aspectRatio?: string | null };

export const editorHtml = (ecl: object) => `<!doctype html><html data-app-theme="${(ecl as { theme: string }).theme}"><head><meta name="viewport" content="width=570,user-scalable=no"><style>${EDITOR_CSS}</style><style>html{-webkit-text-size-adjust:100%;text-size-adjust:100%}*{box-sizing:border-box}html,body{margin:0;height:100%;overflow:hidden;background:var(--a-bg,#000);color:var(--a-fg,#fff);font-family:-apple-system,BlinkMacSystemFont,"Inter",system-ui,sans-serif}#root{height:100%}</style></head><body><div id="root" class="a-theme"></div><script>window.__ECL=${JSON.stringify(ecl)}</script><script>${EDITOR_JS}</script></body></html>`;

export function VideoEditorView({ open, video, projectId, onClose, onSaved }: { open: boolean; video: EditorVideo | null; projectId: string; onClose: () => void; onSaved: (id?: string) => void }) {
  const t = useTheme();
  const api = useApi(); const apiRef = useRef(api); apiRef.current = api;
  const web = useRef<WebView>(null);
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    let live = true;
    const refresh = () => apiRef.current.getToken().then((x) => { if (!live || !x) return; setToken((c) => c ?? x); web.current?.injectJavaScript(`window.__ECL&&(window.__ECL.token=${JSON.stringify(x)});true;`); }).catch(() => {});
    void refresh();
    const id = setInterval(refresh, 40_000);
    return () => { live = false; clearInterval(id); };
  }, [open]);
  const source = useMemo(() => (open && token && video ? { html: editorHtml({ token, theme: t.mode === "light" ? "light" : "dark", project: projectId, video }), baseUrl: API_URL } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, token === null, projectId, video?.id]);
  function onMessage(e: WebViewMessageEvent) {
    try {
      const m = JSON.parse(e.nativeEvent.data) as { k: string; id?: string };
      if (m.k === "close") onClose();
      else if (m.k === "saved") onSaved(m.id);
    } catch { /* ignore */ }
  }
  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        {source ? <WV ref={web} source={source} originWhitelist={["*"]} onMessage={onMessage} javaScriptEnabled domStorageEnabled allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} style={{ flex: 1, backgroundColor: "transparent" }} /> : null}
      </View>
    </Modal>
  );
}
