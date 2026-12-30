import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import type { WebView, WebViewMessageEvent } from "react-native-webview";
import { usePageSignIn, WebPage } from "@/components/WebPage";
import { bundledPage } from "@/lib/web-page";
import { MOTION_JS } from "@/generated/motion-page";
import { errText, useApi } from "@/lib/api";
import type { MotionAspect, MotionAudio } from "@/lib/motion-spec";
import { save, withFile } from "@/lib/save";
import { useTheme } from "@/theme";

// The live preview of one motion: scripts/motion-entry.ts runs inside a web view and plays the motion in the website's own sandboxed frame, plays the sound files in step,
// and draws the MP4 frame by frame for Download.
export type PlayerSpec = { code: string; aspect: MotionAspect; duration: number; loop: boolean; palette: { bg: string; fg: string; accent: string; colors: string[] }; images: { type: "upload" | "render"; id: string; label?: string }[]; clips: { id: string; label?: string; duration?: number }[] };
export type ExportOptions = { short: 1080 | 2160; fps: 24 | 30 | 60; blur: boolean; name: string; /** also puts the finished file in the Library */ keep?: (uri: string, name: string) => Promise<void> };
export type PlayerApi = { play: () => void; pause: () => void; seek: (t: number) => void; setLoop: (v: boolean) => void; exportMp4: (o: ExportOptions) => void; cancelExport: () => void };
export type PlayerProps = { spec: PlayerSpec | null; audio?: MotionAudio | null; onTime?: (t: number) => void; onPlaying?: (p: boolean) => void; onError?: (m: string | null) => void; onProgress?: (p: number) => void; onExportDone?: (msg: string | null, err?: string) => void };

const CSS = "html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe{border:0;position:fixed;inset:0;width:100%;height:100%}";
type Message = { k: "boot" | "ready" } | { k: "time"; t: number } | { k: "playing"; p: boolean } | { k: "err" | "exportErr"; msg: string } | { k: "progress"; p: number } | { k: "file"; name: string; b64: string };

export const MotionPlayer = forwardRef<PlayerApi, PlayerProps>(function MotionPlayer({ spec, audio, onTime, onPlaying, onError, onProgress, onExportDone }, ref) {
  const api = useApi();
  const t = useTheme();
  const web = useRef<WebView>(null);
  const signIn = usePageSignIn(web);
  const [booted, setBooted] = useState(0); // counts page loads, so a page that was built again gets the motion again
  const keep = useRef<ExportOptions["keep"]>(undefined);
  const sounds = useMemo(() => (["music", "voice", "sfx"] as const).flatMap((k) => { const part = audio?.[k]; return part?.jobId && part.status === "done" ? [{ id: part.jobId, gain: k === "music" ? 0.55 : 1 }] : []; }), [audio]);
  const source = useMemo(() => signIn && bundledPage({ js: MOTION_JS, css: CSS, data: { token: signIn.token, user: signIn.user, audio: sounds } }), [signIn, sounds]);
  const send = (c: object) => web.current?.injectJavaScript(`window.__cmd&&window.__cmd(${JSON.stringify(c)});true;`);
  useEffect(() => { if (booted && spec) send({ t: "load", spec }); }, [booted, spec]);
  useImperativeHandle(ref, () => ({
    play: () => send({ t: "play" }), pause: () => send({ t: "pause" }), seek: (x) => send({ t: "seek", x }), setLoop: (v) => send({ t: "loop", v }),
    exportMp4: ({ keep: k, ...o }) => { keep.current = k; send({ t: "export", o }); }, cancelExport: () => send({ t: "cancel" }),
  }), []);
  async function finished(name: string, b64: string) {
    try {
      const done = await withFile(name, b64, async (uri) => {
        const ok = await save(api, { uri, name }, true);
        const phone = ok ? "Saved to Photos." : "The file could not be saved on this phone.";
        if (!keep.current) return phone;
        try { await keep.current(uri, name); return ok ? "Saved to your Library and to Photos." : `Saved to your Library. ${phone}`; } catch (e) { return `${phone} It could not be added to the Library: ${errText(e, "please try again.")}`; }
      });
      onExportDone?.(done);
    } catch { onExportDone?.(null, "The file could not be saved."); }
  }
  function onMessage(e: WebViewMessageEvent) {
    let m: Message;
    try { m = JSON.parse(e.nativeEvent.data) as Message; } catch { return; }
    switch (m.k) {
      case "boot": setBooted((n) => n + 1); break;
      case "ready": onError?.(null); break;
      case "time": onTime?.(m.t); break;
      case "playing": onPlaying?.(m.p); break;
      case "err": onError?.(m.msg); break;
      case "progress": onProgress?.(m.p); break;
      case "exportErr": onExportDone?.(null, m.msg); break;
      case "file": void finished(m.name, m.b64);
    }
  }
  return (
    <View style={{ flex: 1, backgroundColor: t.card }}>
      {source ? <WebPage ref={web} source={source} onMessage={onMessage} onContentProcessDidTerminate={signIn?.restart} allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} style={{ flex: 1, backgroundColor: "transparent" }} scrollEnabled={false} bounces={false} /> : null}
    </View>
  );
});
