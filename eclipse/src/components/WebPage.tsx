import { useUser } from "@clerk/expo";
import { forwardRef, useCallback, useEffect, useMemo, useState, type ComponentType, type Ref, type RefObject } from "react";
import { WebView, type WebViewProps } from "react-native-webview";
import { useApi } from "@/lib/api";
import { staysHere } from "@/lib/web-page";

// The package types its component as a class without a usable ref; this is what it really takes.
const NativeWebView = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebView> }>;
/** The one web view of the app: every screen made with web code (Canvas, ShotMap, the video editor, 3D, Motion) uses it, so the same rules hold everywhere. */
export const WebPage = forwardRef<WebView, WebViewProps>(function WebPage(props, ref) {
  return <NativeWebView ref={ref} {...props} javaScriptEnabled originWhitelist={["*"]} onShouldStartLoadWithRequest={staysHere} />;
});

export type PageSignIn = { token: string; user: string; /** Builds the page again with a fresh sign-in, for when the phone has closed it to free memory. */ restart: () => void };
/** The sign-in for a page that calls the server; null until it is there. The page is built with the first token. A token lasts about a minute, so fresh ones are handed to the open page. */
export function usePageSignIn(web: RefObject<WebView | null>, open = true): PageSignIn | null {
  const { getToken } = useApi();
  const user = useUser().user?.id ?? "";
  const [token, setToken] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  useEffect(() => {
    setToken(null);
    if (!open) return;
    let live = true;
    const refresh = () => getToken().then((next) => {
      if (!live || !next) return;
      setToken((first) => first ?? next);
      web.current?.injectJavaScript(`window.__ECL&&(window.__ECL.token=${JSON.stringify(next)});true;`);
    }).catch(() => { /* the next round tries again */ });
    void refresh();
    const timer = setInterval(refresh, 40_000);
    return () => { live = false; clearInterval(timer); };
  }, [open, round, getToken, web]);
  const restart = useCallback(() => setRound((n) => n + 1), []);
  return useMemo(() => (open && token ? { token, user, restart } : null), [open, token, user, restart]);
}
