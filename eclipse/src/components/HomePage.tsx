import { type ComponentType, type ReactNode, type Ref, useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { WebView } from "react-native-webview";
import { SLIDES_CSS, SLIDES_JS } from "@/generated/slides-page";
import { API_URL } from "@/lib/config";

// The website's homepage sections under the "Why Eclipse?" film: One canvas, What would you like to make, Meet Atlas, Made to look like you meant it,
// Your studio is waiting, Core. The website's own sections (scripts/build-slides.mjs) with their curves, no buttons, every text on Apple's standard sizes.
// The page is as tall as its content; the screen around it scrolls.
const WV = WebView as unknown as ComponentType<Record<string, unknown> & { ref?: Ref<WebView> }>;
const PAGE_W = 856; // the width the site lays its landing page out at on a 428 pt phone; the web view fits it to the screen

export function HomePage({ film, scrollY, viewH }: { film?: ReactNode; scrollY?: number; viewH?: number } = {}) {
  const wv = useRef<WebView>(null);
  const [width, setWidth] = useState(PAGE_W);
  const [h, setH] = useState(0);
  // Shown only once the page has told its height and had a moment to paint: a web view that is 1 px tall, or still being drawn, shows its black default (a thin line, then a black block) under the film.
  const [shown, setShown] = useState(false);
  const [slot, setSlot] = useState<{ l: number; t: number; w: number } | null>(null);
  useEffect(() => { if (!shown || scrollY === undefined || !viewH) return; const f = PAGE_W / width; wv.current?.injectJavaScript(`window.__vis&&window.__vis(${scrollY * f},${(scrollY + viewH) * f});true;`); }, [shown, scrollY, viewH, width]);
  useEffect(() => { if (!h) return; const id = setTimeout(() => setShown(true), 160); return () => clearTimeout(id); }, [h]);
  const source = useMemo(() => ({
    html: `<!doctype html><html><head><meta name="viewport" content="width=${PAGE_W}"><script>(function(){function f(v){v.preload="none";}function s(){document.querySelectorAll("video").forEach(f);}s();new MutationObserver(s).observe(document.documentElement,{subtree:true,childList:true});})();</script><style>${SLIDES_CSS}</style><style>html,body{margin:0;overflow:hidden;background:#f0ede8}.club-back,.creators-club{display:none!important}.footer-bottom{border-top:0!important}.audience-card{box-sizing:border-box;aspect-ratio:1.64;min-height:0!important;height:auto}.core-section{padding-bottom:0!important}.site-shell .idea-box .create-btn{display:flex!important;font-family:inherit}.audience-section h2,.section-kicker.kicker-center span{font-size:44px!important}.audience-sub,#examples .wow-reveal{font-size:30px!important}</style></head><body><div id="root"></div><script>${SLIDES_JS}</script></body></html>`,
    baseUrl: API_URL,
  }), []);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width || PAGE_W)} style={{ width: "100%", height: h ? Math.round((h * width) / PAGE_W) : 1, overflow: "hidden", opacity: shown ? 1 : 0, backgroundColor: "#f0ede8" }}>
      <WV
        ref={wv}
        source={source}
        originWhitelist={["*"]}
        scrollEnabled={false}
        bounces={false}
        javaScriptEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        allowsFullscreenVideo={false}
        allowsPictureInPictureMediaPlayback={false}
        onMessage={(e: { nativeEvent: { data: string } }) => { try { const m = JSON.parse(e.nativeEvent.data) as { k: string; h?: number; l?: number; t?: number; w?: number }; if (m.k === "height" && m.h) setH(m.h); if (m.k === "film") setSlot({ l: m.l ?? 0, t: m.t ?? 0, w: m.w ?? 0 }); } catch { /* ignore */ } }}
        injectedJavaScript={`(function(){var st=document.createElement("style");st.textContent="video{pointer-events:none!important}video::-webkit-media-controls,video::-webkit-media-controls-panel,video::-webkit-media-controls-start-playback-button{display:none!important;-webkit-appearance:none}";document.head.appendChild(st);var fix=function(){document.querySelectorAll("video").forEach(function(v){v.controls=false;v.setAttribute("playsinline","");v.setAttribute("webkit-playsinline","");v.setAttribute("disablepictureinpicture","");v.setAttribute("controlslist","nodownload nofullscreen noremoteplayback");v.muted=true;});};fix();new MutationObserver(fix).observe(document.body,{childList:true,subtree:true});var n=0;var t=setInterval(function(){if(window.__page||n++>60){clearInterval(t);window.__page&&window.__page();setTimeout(function(){window.__page&&window.__page();},1500);}},100);})();true;`}
        opaque={false}
        style={{ flex: 1, backgroundColor: "#f0ede8" }}
      />
      {/* covers the thin line under the last section with the page's own beige */}
      <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 4, backgroundColor: "#f0ede8" }} />
      {film && slot && h ? <View style={{ position: "absolute", left: slot.l * width, top: slot.t * Math.round((h * width) / PAGE_W), width: slot.w * width, height: (slot.w * width * 9) / 16, borderRadius: 24, overflow: "hidden", backgroundColor: "#000" }}>{film}</View> : null}
    </View>
  );
}
