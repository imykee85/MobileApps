// The phone's ShotMap page: the website's own ShotStudio, bundled for the app's web view (see scripts/build-shot.mjs). Same-origin requests carry the app's sign-in token.
import { given, post } from "./web-boot";
import "./web-swipe";
import { createRoot } from "react-dom/client";
import ShotStudio from "@/components/shot/studio/ShotStudio";
import { putModel } from "@/lib/shot/world-store";
import "@/components/app-theme.css";
import "@/components/create/create.css";
// @ts-expect-error bundled as a data address by the build
import CAMERA_GLB from "@/../public/shot-models/camera.glb";

type Ecl = { theme: string; project: string | null; model: string | null; modelName: string | null; modelB64?: string | null };
const E = given<Ecl>();
document.documentElement.dataset.appTheme = E.theme === "light" ? "light" : "dark";

// the DSLR camera model is carried inside the page, so it always shows
const signedFetch = window.fetch;
window.fetch = (input: RequestInfo | URL, init?: RequestInit) => (String(input instanceof Request ? input.url : input).includes("/shot-models/camera.glb") ? signedFetch(CAMERA_GLB as string) : signedFetch(input, init));

// "Image to 3D" and the "?" are links into the website; on the phone they open the app's own Design Studio and manual.
document.addEventListener("click", (e) => {
  const a = (e.target as Element | null)?.closest?.('a[href="/design"],a[href="/manual/shotmap"]');
  if (!a) return;
  e.preventDefault(); e.stopPropagation();
  post({ k: a.getAttribute("href") === "/design" ? "design3d" : "manual" });
}, true);

async function boot() {
  let addModel: { key: string; name: string } | undefined;
  if (E.modelB64) {
    // a 3D file opened from the device: the bytes come with the page
    try { const bin = atob(E.modelB64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); addModel = { key: await putModel(E.modelName ?? "Model", bytes.buffer), name: E.modelName ?? "Model" }; } catch { /* the scene opens without it */ }
  } else if (E.model) {
    try { const r = await fetch(`/api/design/3d/${E.model}/file?view=1`); if (r.ok) addModel = { key: await putModel(E.modelName ?? "Model", await r.arrayBuffer()), name: E.modelName ?? "Model" }; } catch { /* the scene opens without it */ }
  }
  createRoot(document.getElementById("root")!).render(<ShotStudio projectId={E.project} addModel={addModel} onUse={(u) => post({ k: "use", u })} onClose={() => post({ k: "close" })} />);
}
void boot();
