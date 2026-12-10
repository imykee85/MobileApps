import { type ComponentType, type Ref, useMemo, useRef } from "react";
import { View } from "react-native";
import { WebView } from "react-native-webview";
import { SLIDES_CSS, SLIDES_JS } from "@/generated/slides-page";
import { API_URL } from "@/lib/config";

// One homepage section on the sign-in panel: the website's own section (scripts/build-slides.mjs), shown alone and scaled to fit. No buttons.
// Index: 0 One canvas, 1 What do you want to create, 2 Meet Atlas, 3 Got an idea, 4 Made to look like you meant it, 5 Start creating, 6 Core.
const WV = WebView as unknown as ComponentType<Record<string, unknown> & { ref?: Ref<WebView> }>;
const PANEL_W = 570;

export function SectionSlide({ index }: { index: number }) {
  const web = useRef<WebView>(null);
  const source = useMemo(() => ({
    html: `<!doctype html><html><head><meta name="viewport" content="width=${PANEL_W}"><style>${SLIDES_CSS}</style><style>html,body{margin:0;height:100%;overflow:hidden}</style></head><body><div id="root"></div><script>${SLIDES_JS}</script></body></html>`,
    baseUrl: API_URL,
  }), []);
  return (
    // touches go to the swipe of the panel, not to the page
    <View pointerEvents="none" style={{ flex: 1 }}>
      <WV
        ref={web}
        source={source}
        originWhitelist={["*"]}
        scrollEnabled={false}
        bounces={false}
        javaScriptEnabled
        injectedJavaScript={`(function(){var n=0;var t=setInterval(function(){if(window.__slide||n++>40){clearInterval(t);window.__slide&&window.__slide(${index});}},100);})();true;`}
        style={{ flex: 1, backgroundColor: "transparent" }}
      />
    </View>
  );
}
