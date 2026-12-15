// The homepage slides of the app's login screen: the website's own Landing sections, one at a time, each scaled to fit the panel.
// The site's header, pop-ups and sign-in parts are hidden; only the section for the current slide shows. Driven by window.__slide(i).
import { createRoot } from "react-dom/client";
import Landing from "@/components/landing/Landing";

// Slide order: One canvas, What do you want to create, Atlas, Got an idea, Made to look like you meant it, Start creating, Core.
const SLIDES = ["#examples", ".audience-section", ".atl-section", "#try-it", ".results-section", ".try-cta", ".core-section"];
const PANEL_W = 570;
const PANEL_H = 861;
const LAYOUT_W = 856; // the width the site lays its landing page out at on a 428 pt phone (Page Zoom 50%)
const MIN_SCALE = 0.45; // the smallest a section may be drawn; taller ones scroll inside the panel
const APPLE = [11, 12, 13, 15, 16, 17, 20, 22, 28, 34]; // Apple's standard text sizes in points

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
  let scale = 1, natural = 0, scrolls = false;
  if (want) {
    want.style.zoom = "";
    want.style.boxSizing = "border-box"; want.style.width = LAYOUT_W + "px"; want.style.margin = "auto 0"; want.style.flex = "none";
    // Every text is set to Apple's nearest standard size (11 pt at the smallest), then the section is shrunk around the text to fit the panel.
    // One layout px is 0.5 pt at scale 1, so a text of `pt` points needs pt / (0.5 * scale) px.
    const els = Array.from(want.querySelectorAll<HTMLElement>("*")).filter((el) => el.tagName === "TEXTAREA" || el.tagName === "INPUT" || Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent || "").trim()) && !el.closest("svg") && !el.closest(".wow-slide"));  // the text over the carousel pictures keeps the website's own size
    els.forEach((el) => { if (!el.dataset.o) el.dataset.o = String(parseFloat(getComputedStyle(el).fontSize)); });
    const apply = (sc: number) => els.forEach((el) => {
      const pt0 = parseFloat(el.dataset.o || "16") * 0.5;
      if (pt0 > APPLE[APPLE.length - 1]) { el.style.fontSize = ""; return; } // display headings keep their size
      const pt = pt0 < APPLE[0] ? APPLE[0] : APPLE.reduce((best, a) => (Math.abs(a - pt0) < Math.abs(best - pt0) ? a : best), APPLE[0]);
      el.style.fontSize = pt / (0.5 * sc) + "px";
    });
    for (let i = 0; i < 8; i++) {
      apply(scale);
      want.style.zoom = "";
      want.style.width = LAYOUT_W / scale + "px"; // drawn at the scale, so widen the layout by the same factor to fill the panel
      natural = want.scrollHeight;
      const next = Math.max(MIN_SCALE, Math.min(1, (PANEL_H / k) / natural));
      if (Math.abs(next - scale) < 0.01) { scale = next; break; }
      scale = next;
    }
    // a section that cannot fit the panel without shrinking below MIN_SCALE is drawn at full size and scrolls up and down inside the panel
    if (scale <= MIN_SCALE + 0.011) { scale = 1; want.style.width = LAYOUT_W + "px"; scrolls = true; }
    apply(scale);
    want.style.zoom = scale < 1 ? String(scale) : "";
  }
  // the panel takes the slide's own background, so the space under a short slide matches it
  main.style.background = want ? (getComputedStyle(want).backgroundColor || "#000") : "#000";
  main.scrollTop = 0;
  document.body.dataset.scale = scale.toFixed(3);
  document.body.dataset.natural = String(natural);
  (window as unknown as { ReactNativeWebView?: { postMessage: (s: string) => void } }).ReactNativeWebView?.postMessage(JSON.stringify({ k: "slide", i, scale: scale.toFixed(3), natural, scrolls }));
}
// The whole page for the "Why Eclipse?" screen: the sections one under the other (the website's own order and curves), every text on Apple's standard sizes, no buttons.
const PAGE = ["#examples", ".audience-section", ".atl-section", "#try-it", ".results-section", ".try-cta", ".core-section"];
function showPage() {
  const main = document.querySelector("main.site-shell") as HTMLElement | null;
  if (!main) return;
  const k = PANEL_W / LAYOUT_W;
  document.querySelectorAll("header, .creators-club, .mcp-banner, .why-video, .club-back").forEach((el) => ((el as HTMLElement).style.display = "none"));
  Object.assign(main.style, { position: "relative", width: LAYOUT_W + "px", margin: "0", padding: "0", background: "#000", overflow: "visible" });
  const want = PAGE.map((q) => main.querySelector(q) as HTMLElement | null).filter(Boolean) as HTMLElement[];
  Array.from(main.children).forEach((el) => { (el as HTMLElement).style.display = want.includes(el as HTMLElement) ? "" : "none"; });
  want.forEach((sec) => {
    sec.style.boxSizing = "border-box";
    const els = Array.from(sec.querySelectorAll<HTMLElement>("*")).filter((el) => (el.tagName === "TEXTAREA" || el.tagName === "INPUT" || Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent || "").trim())) && !el.closest("svg") && !el.closest(".wow-slide") && !el.closest(".audience-grid"));
    els.forEach((el) => {
      if (!el.dataset.o) el.dataset.o = String(parseFloat(getComputedStyle(el).fontSize));
      const pt0 = parseFloat(el.dataset.o || "16") * 0.5;
      if (pt0 > APPLE[APPLE.length - 1]) { el.style.fontSize = ""; return; }
      const pt = pt0 < APPLE[0] ? APPLE[0] : APPLE.reduce((best, a) => (Math.abs(a - pt0) < Math.abs(best - pt0) ? a : best), APPLE[0]);
      el.style.fontSize = pt / 0.5 + "px";
    });
  });
  // A text box is as tall as its rows at the website's own text size; with the larger Apple size its rows need more room (the placeholder's second line was cut off).
  main.querySelectorAll<HTMLTextAreaElement>("textarea").forEach((t) => {
    const c = getComputedStyle(t), lh = parseFloat(c.lineHeight), pad = parseFloat(c.paddingTop) + parseFloat(c.paddingBottom) + parseFloat(c.borderTopWidth) + parseFloat(c.borderBottomWidth);
    const hh = Math.ceil(t.rows * lh + pad) + "px";
    t.style.minHeight = hh; t.style.maxHeight = hh; t.style.height = hh;
  });
  // the line under each section heading is 15 pt, so it reads as large as the "ALL CREATED WITH ECLIPSE." line (capitals look bigger than small letters at the same size)
  main.querySelectorAll<HTMLElement>("#examples .wow-reveal, .audience-sub, .atl-sub, .results-head p, .core-head p").forEach((el) => { el.style.fontSize = "30px"; el.style.lineHeight = "1.4"; });
  // Owner's markup: the "One canvas" heading takes the size of "What would you like to make?", and its paragraph the size of the line under that heading.
  const makeH2 = main.querySelector<HTMLElement>(".audience-section h2");
  const makeSub = main.querySelector<HTMLElement>(".audience-sub");
  if (makeH2) main.querySelectorAll<HTMLElement>("#examples .section-kicker span").forEach((el) => { el.style.fontSize = getComputedStyle(makeH2).fontSize; });
  if (makeSub) main.querySelectorAll<HTMLElement>("#examples .wow-reveal").forEach((el) => { el.style.fontSize = getComputedStyle(makeSub).fontSize; });
  // The film belongs to the One canvas section: a 16:9 slot at the top of it, as wide as the section's own text. The app draws its player exactly over this slot.
  const ex = main.querySelector<HTMLElement>("#examples");
  let slot = main.querySelector<HTMLElement>("#film-slot");
  if (ex && !slot) { slot = document.createElement("div"); slot.id = "film-slot"; ex.insertBefore(slot, ex.firstChild); }
  if (slot) {
    // exactly where the separate player was: 28 pt in from each side (the section's own padding is 28.5, so widen by half a point each way) and 32 pt above the heading
    const e = 0.5 / k, gap = 32 / k;
    Object.assign(slot.style, { aspectRatio: "16 / 9", width: "calc(100% + " + 2 * e + "px)", margin: "0 0 " + gap + "px " + -e + "px", boxSizing: "border-box" });
  }
  // The Atlas line runs from the first step's dot to the last one's (the web's fixed row height drifts in the app's layout).
  const demo = main.querySelector<HTMLElement>(".atl-demo");
  const dots = demo ? Array.from(demo.querySelectorAll<HTMLElement>(".atl-dot")) : [];
  const line = demo ? demo.querySelector<HTMLElement>(".atl-line") : null;
  if (demo && line && dots.length > 1) {
    const dr = demo.getBoundingClientRect(), a = dots[0].getBoundingClientRect(), z = dots[dots.length - 1].getBoundingClientRect();
    line.style.top = (a.top + a.height / 2 - dr.top) + "px";
    line.style.height = (z.top + z.height / 2 - (a.top + a.height / 2)) + "px";
  }
  // The "Start creating" bars and numbers are drawn by the web's script, which the app's page does not run: they start when the section scrolls into view (window.__vis) and play again each time it comes back.
  const studio = main.querySelector<HTMLElement>(".try-cta");
  const cols = Array.from(main.querySelectorAll<HTMLElement>(".sf-col"));
  const figures = cols.map((col) => {
    const num = col.querySelector<HTMLElement>("b");
    const txt = num ? ((num.getAttribute("aria-label") || "").split(" ")[0] || num.textContent || "") : "";
    const mt = txt.match(/^([\d.]+)(.*)$/);
    return { col, num, target: mt ? parseFloat(mt[1]) : 0, suffix: mt ? mt[2] : "" };
  });
  const timers: number[] = [];
  const reset = () => { timers.splice(0).forEach((t) => { window.clearTimeout(t); window.clearInterval(t); }); figures.forEach((f) => { f.col.querySelectorAll<HTMLElement>(".sf-bar i").forEach((el) => el.classList.remove("on")); if (f.num) f.num.textContent = "0" + f.suffix; }); };
  const play = () => {
    reset();
    figures.forEach((f) => {
      // the stripes light from the bottom up, like the website's chart
      Array.from(f.col.querySelectorAll<HTMLElement>(".sf-bar i")).reverse().forEach((el, i) => timers.push(window.setTimeout(() => el.classList.add("on"), i * 90)));
      if (!f.num) return;
      const num = f.num, t0 = Date.now(), dur = 1600;
      const id = window.setInterval(() => {
        const p = Math.min(1, (Date.now() - t0) / dur), v = f.target * (1 - Math.pow(1 - p, 3));
        num.textContent = (p < 1 ? Math.round(v) : f.target) + f.suffix;
        if (p >= 1) window.clearInterval(id);
      }, 30);
      timers.push(id);
    });
  };
  reset();
  let inView = false;
  (window as unknown as { __vis: (top: number, bottom: number) => void }).__vis = (top, bottom) => {
    if (!studio) return;
    const r = studio.getBoundingClientRect(), mid = r.top + window.scrollY + r.height / 2;
    const now = mid > top && mid < bottom;
    if (now && !inView) play();
    if (!now && inView && (r.top + window.scrollY > bottom || r.top + window.scrollY + r.height < top)) reset();
    inView = now;
  };
  const h = Math.ceil(main.getBoundingClientRect().height);
  const rn = (window as unknown as { ReactNativeWebView?: { postMessage: (s: string) => void } }).ReactNativeWebView;
  rn?.postMessage(JSON.stringify({ k: "height", h }));
  if (slot) {
    // fractions of the page, so they do not depend on the zoom
    const mr = main.getBoundingClientRect(), sr = slot.getBoundingClientRect();
    rn?.postMessage(JSON.stringify({ k: "film", l: (sr.left - mr.left) / mr.width, t: (sr.top - mr.top) / mr.height, w: sr.width / mr.width }));
  }
}
(window as unknown as { __page: () => void }).__page = () => setTimeout(showPage, 0);

(window as unknown as { __slide: (i: number) => void }).__slide = (i: number) => setTimeout(() => show(i), 0);

createRoot(document.getElementById("root")!).render(<Landing />);
