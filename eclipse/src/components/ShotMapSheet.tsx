import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Modal, View } from "react-native";
import { webSave } from "@/lib/save";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { WebView, WebViewMessageEvent } from "react-native-webview";
import { SHOT_CSS, SHOT_JS } from "@/generated/shot-page";
import { AtlasPanel } from "@/components/AtlasPanel";
import { usePageSignIn, WebPage } from "@/components/WebPage";
import { bundledPage, EDITOR_BASE_CSS } from "@/lib/web-page";
import { ManualSheet } from "@/components/ManualSheet";
import { PrevisScreen } from "@/components/PrevisScreen";
import { useApi } from "@/lib/api";
import { getHost, setHost, type Host } from "@/lib/atlas/store";
import { getLocalModel } from "@/lib/local-model";
import { webHost, onWebMessage, type WebCtx, type WebRefs } from "@/lib/atlas/webhost";
import { useTheme } from "@/theme";
import { useAppearance } from "@/lib/appearance";

// ShotMap on the phone: the website's own ShotMap editor (bundled by scripts/build-shot.mjs) runs in a web view. It talks to Eclipse with the app's sign-in token, which is refreshed while it is open.
export type ShotUse = { guide: { id: string; url: string; seconds: number }; prompt: string; aspect: string; seconds: number; refs: { type: "upload" | "render"; id: string; label?: string; url: string }[] };

export function ShotMapSheet({ open, onClose, onUse, projectId, model, film }: { /** Opens this Previs film (from the bell). */ film?: string | null; open: boolean; onClose: () => void; onUse: (u: ShotUse) => void; projectId?: string | null; model?: { id: string; name: string } | null }) {
  const t = useTheme(); const app = useAppearance();
  const api = useApi();
  const router = useRouter();
  const web = useRef<WebView>(null);
  const insets = useSafeAreaInsets();
  const signIn = usePageSignIn(web, open);
  const [atlasOpen, setAtlasOpen] = useState(false);
  const [help, setHelp] = useState(false);
  const [previs, setPrevis] = useState(false); // the Previs card on the start page opens the app's own Previs screen over this one
  const ctx = useRef<WebCtx>({ prompt: "", settings: [], screen: [] });
  const opts = useRef<string[]>([]);
  const waits = useRef(new Map<string, (r: { set: string[]; refused: string[] }) => void>());
  const toolWaits = useRef(new Map<string, (why: string) => void>());
  const refs: WebRefs = { ctx, opts, waits, tools: toolWaits };
  const run = (js: string) => web.current?.injectJavaScript(`${js};true;`);
  // While ShotMap is open, Atlas works on ShotMap: what the editor reports is his context, and what he proposes is applied inside the editor. The screen's own host comes back on close.
  useEffect(() => {
    if (!open) { setAtlasOpen(false); setPrevis(false); return; }
    const prev = getHost();
    const h: Host = webHost("shotmap", run, refs, "ShotMap", "ShotMap makes the guide video when you press Use video.");
    setHost(h);
    return () => { setHost(prev); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => { if (open && film) setPrevis(true); }, [open, film]);
  // The page is built once per opening (the token inside it is refreshed by the timer above).
  const source = useMemo(() => {
    if (!signIn) return null;
    const local = model?.id === "local" ? getLocalModel() : null;
    const data = { accent: app.accent, token: signIn.token, user: signIn.user, theme: t.mode, project: projectId ?? null, model: local ? null : model?.id ?? null, modelName: model?.name ?? null, modelB64: local?.b64 ?? null };
    return bundledPage({ js: SHOT_JS, css: `${SHOT_CSS}${EDITOR_BASE_CSS}html,body{background:var(--a-bg,#000)}#root{min-height:100%}`, width: 570, data });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the page is built once for each opening; a change of theme does not restart it
  }, [signIn, projectId, model?.id]);
  function onMessage(e: WebViewMessageEvent) {
    try {
      const m = JSON.parse(e.nativeEvent.data) as { k: string; u?: ShotUse; ctx?: typeof ctx.current; options?: string[]; id?: string; r?: { set: string[]; refused: string[] }; on?: boolean; name?: string; data?: string };
      if (m.k === "close") onClose();
      else if (m.k === "manual") setHelp(true);
      else if (m.k === "design3d") { onClose(); router.navigate({ pathname: "/design", params: { tab: "3d" } }); }
      else if (m.k === "previs") { setAtlasOpen(false); setPrevis(true); }
      else if (webSave(api, m)) { /* saved on the phone */ }
      else if (m.k === "use" && m.u) onUse(m.u);
      else if (onWebMessage(m as never, refs)) { /* context, applied settings and tool answers */ }
      else if (m.k === "atlas") { setAtlasOpen(!!m.on); run(`window.dispatchEvent(new CustomEvent("eclipse-atlas",{detail:${m.on ? "true" : "false"}}))`); }
    } catch { /* ignore */ }
  }
  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top, paddingBottom: insets.bottom }}>
        {source ? <WebPage ref={web} source={source} onMessage={onMessage} onContentProcessDidTerminate={signIn?.restart} domStorageEnabled allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} style={{ flex: 1, backgroundColor: "transparent" }} bounces={false} /> : <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={t.accent} /></View>}
        {previs ? null : <AtlasPanel open={atlasOpen} onClose={() => { setAtlasOpen(false); run(`window.dispatchEvent(new CustomEvent("eclipse-atlas",{detail:false}))`); }} />}
      </View>
      <ManualSheet id={help ? "shotmap" : null} onClose={() => setHelp(false)} />
      {open && previs ? <PrevisScreen key={film ?? ""} openFilm={film ?? undefined} projectId={projectId ?? null} onUse={onUse} onBack={() => setPrevis(false)} onBilling={() => { onClose(); router.navigate({ pathname: "/settings", params: { tab: "billing" } }); }} /> : null}
    </Modal>
  );
}
