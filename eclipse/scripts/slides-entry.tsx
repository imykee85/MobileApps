// The homepage slides of the app's login screen: the website's own Landing sections, one at a time, each scaled to fit the panel.
// The site's header, pop-ups and sign-in parts are hidden; only the section for the current slide shows. Driven by window.__slide(i).
import { createRoot } from "react-dom/client";
import Landing from "@/components/landing/Landing";

// Slide order: One canvas, What do you want to create, Atlas, Got an idea, Made to look like you meant it, Start creating, Core.
const SLIDES = ["#examples", ".audience-section", ".atl-section", "#try-it", ".results-section", ".try-cta", ".core-section"];
const PANEL_W = 570;
const PANEL_H = 861;
const LAYOUT_W = 856; // the width the site lays its landing page out at on a 428 pt phone (Page Zoom 50%)
const MIN_SCALE = 0.62; // the smallest a section may be drawn; taller ones scroll inside the panel

function show(i: number) {
  const main = document.querySelector("main.site-shell") as HTMLElement | null;
  if (!main) return;
  const want = SLIDES[i] ? (main.querySelector(SLIDES[i]) as HTMLElement | null) : null;
  // The landing page is laid out at LAYOUT_W (the width the site's landing uses on a phone, Page Zoom 50%) and drawn to fit the panel's PANEL_W.
  const k = PANEL_W / LAYOUT_W;
  Object.assign(main.style, { position: "fixed", inset: "0", margin: "0", padding: "0", width: LAYOUT_W + "px", height: PANEL_H / k + "px", zoom: String(k), overflowY: "auto", overflowX: "hidden", zIndex: "1", display: "flex", flexDirection: "column" });
  document.querySelectorAll("header, .creators-club, .mcp-banner, .why-video, .club-back").forEach((el) => ((el as HTMLElement).style.display = "none"));
  // the site overlaps each section into the one above it (negative margins); with the others hidden that would cut the top off, so the slide sits alone
  Array.from(main.children).forEach((el) => { const h = el as HTMLElement; h.style.display = h === want ? "" : "none"; h.style.marginTop = "auto"; h.style.marginBottom = "auto"; h.style.flex = "none"; h.style.position = "relative"; h.style.top = "0px"; h.style.zoom = ""; });
  let scale = 1, natural = 0;
  if (want) {
    natural = want.scrollHeight;
    // shrink only when the slide is taller than the panel, and never below MIN_SCALE; a taller slide scrolls inside the panel
    scale = Math.max(MIN_SCALE, Math.min(1, (PANEL_H / k) / natural));
    want.style.zoom = scale < 1 ? String(scale) : "";
  }
  // the panel takes the slide's own background, so the space under a short slide matches it
  main.style.background = want ? (getComputedStyle(want).backgroundColor || "#000") : "#000";
  main.scrollTop = 0;
  document.body.dataset.scale = scale.toFixed(3);
  document.body.dataset.natural = String(natural);
  (window as unknown as { ReactNativeWebView?: { postMessage: (s: string) => void } }).ReactNativeWebView?.postMessage(JSON.stringify({ k: "slide", i, scale: scale.toFixed(3), natural, zoom: k.toFixed(3) }));
}
(window as unknown as { __slide: (i: number) => void }).__slide = (i: number) => setTimeout(() => show(i), 0);

createRoot(document.getElementById("root")!).render(<Landing />);
