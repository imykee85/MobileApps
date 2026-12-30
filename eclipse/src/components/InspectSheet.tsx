import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Modal, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { WebView, WebViewMessageEvent } from "react-native-webview";
import { AtlasPanel } from "@/components/AtlasPanel";
import { FloatingFigure } from "@/components/FloatingAtlas";
import { usePageSignIn, WebPage } from "@/components/WebPage";
import { INSPECT_CSS, INSPECT_JS } from "@/generated/inspect-page";
import { useAppearance } from "@/lib/appearance";
import { getHost, setHost } from "@/lib/atlas/store";
import { newWebRefs, onWebMessage, sceneHost } from "@/lib/atlas/webhost";
import type { PrevisFilm, PrevisScene } from "@/lib/previs";
import { bundledPage, EDITOR_BASE_CSS } from "@/lib/web-page";
import { useTheme } from "@/theme";

// Inspect: one scene of a Previs film opened live (camera, objects, light, film), the website's own scene studio in a web view (scripts/build-inspect.mjs).
export function InspectSheet({ film, scene, atlas, onBack, onFilm }: { film: PrevisFilm; scene: PrevisScene; /** Whether Atlas is switched on where the person comes from. */ atlas: boolean; onBack: () => void; /** This version was sent to the film, which now has its new pictures under way. */ onFilm: (f: PrevisFilm) => void }) {
  const t = useTheme(), app = useAppearance(), insets = useSafeAreaInsets(), { width, height } = useWindowDimensions();
  const web = useRef<WebView>(null), signIn = usePageSignIn(web);
  const [on, setOn] = useState(atlas), [panel, setPanel] = useState(false);
  const at = useRef(scene.id); // the scene on screen now; the page moves between scenes by itself
  const [refs] = useState(newWebRefs);
  const run = (js: string) => web.current?.injectJavaScript(`${js};true;`);
  // Atlas works on this scene while it is open. The screen's own Atlas comes back when it closes.
  useEffect(() => {
    const before = getHost();
    setHost(sceneHost(run, refs));
    return () => setHost(before);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Built once for each opening; the sign-in inside it is kept fresh from here.
  const source = useMemo(() => (signIn ? bundledPage({ js: INSPECT_JS, css: `${INSPECT_CSS}${EDITOR_BASE_CSS}html,body{background:var(--a-bg,#000);overflow:hidden}`, width: 570, data: { accent: app.accent, token: signIn.token, user: signIn.user, theme: t.mode, film, scene: at.current, atlas: on } }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [signIn]);
  const turn = (v: boolean) => { setOn(v); run(`window.dispatchEvent(new CustomEvent("eclipse-atlas",{detail:${v}}))`); };
  function onMessage(e: WebViewMessageEvent) {
    try {
      const m = JSON.parse(e.nativeEvent.data) as { k: string; id?: string; film?: PrevisFilm; on?: boolean; open?: boolean };
      if (m.k === "close") onBack();
      else if (m.k === "film" && m.film) onFilm(m.film);
      else if (m.k === "scene" && m.id) at.current = m.id;
      else if (m.k === "atlas") { turn(!!m.on); if (m.open) setPanel(true); }
      else onWebMessage(m as never, refs);
    } catch { /* not ours */ }
  }
  // He stands in the lower corner of the picture, clear of the scene's title and buttons.
  const [a, b] = film.aspect.split(":").map(Number), picture = Math.min((width * b) / a, (height - insets.top - insets.bottom) * 0.52);
  return (
    <Modal visible animationType="slide" onRequestClose={onBack}>
      <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top, paddingBottom: insets.bottom }}>
        {source ? <WebPage ref={web} source={source} onMessage={onMessage} onContentProcessDidTerminate={signIn?.restart} domStorageEnabled allowsInlineMediaPlayback bounces={false} scrollEnabled={false} style={{ flex: 1, backgroundColor: "transparent" }} /> : <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={t.accent} /></View>}
      </View>
      <FloatingFigure on={on && !panel} press={() => setPanel(true)} from={{ x: 10, y: insets.top + 39 + picture - 72 }} />
      <AtlasPanel open={panel} onClose={() => setPanel(false)} clear={film.aspect === "9:16" ? 0.4 : 0.46} />
    </Modal>
  );
}
