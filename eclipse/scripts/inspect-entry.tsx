// The phone's Inspect page: one scene of a Previs film in the website's own scene studio, bundled for the app's web view (see scripts/build-inspect.mjs).
import { given, post } from "./web-boot";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import InspectScene from "@/components/previs/InspectScene";
import type { FilmView } from "@/lib/previs/view";
import "@/components/app-theme.css";

const E = given<{ theme: string; film: FilmView; scene: string }>();
document.documentElement.dataset.appTheme = E.theme === "light" ? "light" : "dark";

// The last change is saved as the scene closes. The app takes the page away right after, so it waits for that save first.
const under = new Set<Promise<unknown>>(), signed = window.fetch;
window.fetch = (input: RequestInfo | URL, init?: RequestInit) => { const p = signed(input, init); if (init?.keepalive) { under.add(p); void p.catch(() => undefined).then(() => under.delete(p)); } return p; };
const root = createRoot(document.getElementById("root")!);
let leaving = false;
function leave(film?: FilmView) {
  if (leaving) return; leaving = true;
  root.unmount();
  void Promise.race([Promise.allSettled([...under]), new Promise((r) => setTimeout(r, 2500))]).then(() => post(film ? { k: "film", film } : { k: "close" }));
}
function Page() {
  const [id, setId] = useState(E.scene), scene = E.film.scenes.find((s) => s.id === id) ?? E.film.scenes[0];
  return <InspectScene film={E.film} scene={scene} onScene={(to) => { setId(to); post({ k: "scene", id: to }); }} onBack={() => leave()} onFilm={(f) => leave(f)} />;
}
root.render(<Page />);
