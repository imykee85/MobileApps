// The 3D stage of Relight and Change Camera: the website's own three.js scenes (ThreeLight, ThreeCamera) bundled for a web view (see scripts/build-stage.mjs).
// The app owns the state; it sends it with window.__stage(state) and gets selection and drag changes back as messages.
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import ThreeCamera from "@/components/create/ThreeCamera";
import ThreeLight from "@/components/create/ThreeLight";

const post = (m: unknown) => (window as unknown as { ReactNativeWebView?: { postMessage: (s: string) => void } }).ReactNativeWebView?.postMessage(JSON.stringify(m));
type State = { kind: "light" | "camera"; thumb: string; items: any[]; sel: number };
function App() {
  const [s, setS] = useState<State | null>(null);
  useEffect(() => { (window as any).__stage = (x: State) => setS(x); post({ k: "ready" }); }, []);
  if (!s) return null;
  const common = { thumb: s.thumb, sel: s.sel, onSelect: (i: number) => post({ k: "select", i }), onFail: () => post({ k: "fail" }) };
  return s.kind === "light"
    ? <ThreeLight {...common} lights={s.items} onMove={(i, p) => post({ k: "move", i, p })} />
    : <ThreeCamera {...common} cams={s.items} onMove={(i, p) => post({ k: "move", i, p })} />;
}
createRoot(document.getElementById("root")!).render(<App />);
