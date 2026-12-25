// The phone's video editor: the website's own VideoEditor, bundled for the app's web view (see scripts/build-editor.mjs). Same-origin requests carry the app's sign-in token.
import { given, post } from "./web-boot";
import { createRoot } from "react-dom/client";
import VideoEditor from "@/components/generate/VideoEditor";
import "@/components/app-theme.css";
import "@/components/create/create.css";
import "@/components/workspace/workspace.css";

type Ecl = { theme: string; project: string; video: { id: string; fileName?: string | null; durationSec?: number | null; aspectRatio?: string | null } };
const E = given<Ecl>();
document.documentElement.dataset.appTheme = E.theme === "light" ? "light" : "dark";
try { localStorage.setItem("eclipse-project", JSON.stringify({ id: E.project, name: "" })); } catch {}

createRoot(document.getElementById("root")!).render(<VideoEditor video={E.video} projectId={E.project} onClose={() => post({ k: "close" })} onSaved={(id) => post({ k: "saved", id })} />);
