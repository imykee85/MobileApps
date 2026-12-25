import { webSave } from "@/lib/save";
import { useEffect, useMemo, useRef, useState } from "react";
import { Modal, View } from "react-native";
import type { WebView, WebViewMessageEvent } from "react-native-webview";
import { EDITOR_CSS, EDITOR_JS } from "@/generated/editor-page";
import { AtlasPanel } from "@/components/AtlasPanel";
import { usePageSignIn, WebPage } from "@/components/WebPage";
import { bundledPage, EDITOR_BASE_CSS } from "@/lib/web-page";
import { getHost, setHost, type Host } from "@/lib/atlas/store";
import { webHost, onWebMessage, type WebCtx, type WebRefs } from "@/lib/atlas/webhost";
import { useApi } from "@/lib/api";
import { useTheme } from "@/theme";
import { useAppearance } from "@/lib/appearance";

// The video editor on the phone: the website's own timeline editor (bundled by scripts/build-editor.mjs) runs in a web view and talks to Eclipse with the app's sign-in token.
// Cut, trim, split, titles, grade and mix on a timeline; Save to Library makes the new video from the person's clip.
export type EditorVideo = { id: string; fileName?: string | null; durationSec?: number | null; aspectRatio?: string | null };


export function VideoEditorView({ open, video, projectId, onClose, onSaved }: { open: boolean; video: EditorVideo | null; projectId: string; onClose: () => void; onSaved: (id?: string) => void }) {
  const t = useTheme(); const app = useAppearance();
  const api = useApi();
  const web = useRef<WebView>(null);
  const [atlasOpen, setAtlasOpen] = useState(false);
  const signIn = usePageSignIn(web, open);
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
  const source = useMemo(() => (signIn && video ? bundledPage({ js: EDITOR_JS, css: `${EDITOR_CSS}${EDITOR_BASE_CSS}html,body{overflow:hidden;background:transparent}#root{height:100%}`, width: 570, data: { accent: app.accent, token: signIn.token, user: signIn.user, theme: t.mode, project: projectId, video } }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the page is built once for each opening; a change of theme does not restart it
    [signIn, projectId, video?.id]);
  function onMessage(e: WebViewMessageEvent) {
    try {
      const m = JSON.parse(e.nativeEvent.data) as { k: string; id?: string };
      if (onWebMessage(m as never, refs)) return;
      if (m.k === "atlas") { const on = !!(m as { on?: boolean }).on; setAtlasOpen(on); run(`window.dispatchEvent(new CustomEvent("eclipse-atlas",{detail:${on ? "true" : "false"}}))`); return; }
      if (webSave(api, m as never)) return;
      if (m.k === "close") onClose();
      else if (m.k === "saved") onSaved(m.id);
    } catch { /* ignore */ }
  }
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "transparent" }}>
        <AtlasPanel open={atlasOpen} onClose={() => { setAtlasOpen(false); run(`window.dispatchEvent(new CustomEvent("eclipse-atlas",{detail:false}))`); }} />
        {source ? <WebPage ref={web} source={source} onMessage={onMessage} onContentProcessDidTerminate={signIn?.restart} domStorageEnabled allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} style={{ flex: 1, backgroundColor: "transparent" }} /> : null}
      </View>
    </Modal>
  );
}
