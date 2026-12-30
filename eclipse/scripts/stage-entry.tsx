// The 3D stage of Relight and Change Camera: the website's own three.js scenes (ThreeLight, ThreeCamera) bundled for a web view (see scripts/build-stage.mjs).
// The app owns the state; it sends it with window.__stage(state) (the picture once, then only what changed) and gets selection and drag changes back as messages.
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import ThreeCamera from "@/components/create/ThreeCamera";
import ThreeLight from "@/components/create/ThreeLight";
// @ts-expect-error bundled as a data address by the build
import CAMERA_GLB from "@/../public/shot-models/camera.glb";

// The camera model is carried inside the page, so the real 3D camera shows even when the site cannot be reached for it.
const realFetch = window.fetch.bind(window);
window.fetch = (input: RequestInfo | URL, init?: RequestInit) => (String(input instanceof Request ? input.url : input).includes("/shot-models/camera.glb") ? realFetch(CAMERA_GLB as string) : realFetch(input, init));

const post = (m: unknown) => (window as unknown as { ReactNativeWebView?: { postMessage: (s: string) => void } }).ReactNativeWebView?.postMessage(JSON.stringify(m));
type State = { kind: "light" | "camera"; thumb: string; items: any[]; sel: number };
function App() {
  const [s, setS] = useState<State | null>(null);
  useEffect(() => { (window as any).__stage = (x: Partial<State>) => setS((p) => ({ ...p, ...x }) as State); post({ k: "ready" }); }, []);
  if (!s || s.thumb === undefined) return null;
  const common = { thumb: s.thumb, sel: s.sel, onSelect: (i: number) => post({ k: "select", i }), onFail: () => post({ k: "fail" }) };
  return s.kind === "light"
    ? <ThreeLight {...common} lights={s.items} onMove={(i, p) => post({ k: "move", i, p })} />
    : <ThreeCamera {...common} cams={s.items} onMove={(i, p) => post({ k: "move", i, p })} />;
}
createRoot(document.getElementById("root")!).render(<App />);
