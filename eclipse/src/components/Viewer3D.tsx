import { save } from "@/lib/save";
import { useApi } from "@/lib/api";
import { File as FsFile, Paths } from "expo-file-system";
import { forwardRef, type ComponentType, type Ref, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { Text } from "@/components/AppText";
import { API_URL } from "@/lib/config";
import { useTheme } from "@/theme";

// The turntable viewer, copied from the website (Viewer3D.tsx): the same three.js code runs inside a web view. Drag to turn, pinch to zoom, wireframe, grid, light,
// background, a still picture of the angle and downloads in other formats (made from the loaded model).
export type Bg = "dark" | "light" | "studio";
export type ModelInfo = { faces: number; parts: number; w: number; h: number; d: number };
export type Format = "glb" | "obj" | "stl" | "usdz";
export const FORMATS = [["glb", "GLB", "Textures and colours kept"], ["obj", "OBJ", "Shape only, no colours"], ["stl", "STL", "Shape only, for 3D printing"], ["usdz", "USDZ", "For Apple AR"]] as const;
export type ViewerApi = { still: () => void; download: (f: Format) => void };
const WV = WebView as unknown as ComponentType<Record<string, unknown> & { ref?: Ref<WebView> }>;
const BG: Record<Bg, string> = { dark: "radial-gradient(80% 80% at 50% 30%, #2a2a31, #0d0d10)", light: "#efece8", studio: "radial-gradient(80% 80% at 50% 30%, #6b3a3a, #1a0c0c)" };

const html = (path: string, token: string, label: string, local: boolean, ext: string) => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>html,body{margin:0;height:100%;overflow:hidden;background:transparent}#h{position:fixed;inset:0}canvas{display:block;width:100%;height:100%;touch-action:none}</style>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"}}</script></head>
<body><div id="h"></div><script>window.__parts = []; window.__done = false;</script><script type="module">
const EXT = ${JSON.stringify(ext)};
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OBJLoader } from "three/addons/loaders/OBJLoader.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { PLYLoader } from "three/addons/loaders/PLYLoader.js";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { ColladaLoader } from "three/addons/loaders/ColladaLoader.js";
import { ThreeMFLoader } from "three/addons/loaders/3MFLoader.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { OBJExporter } from "three/addons/exporters/OBJExporter.js";
import { STLExporter } from "three/addons/exporters/STLExporter.js";
import { USDZExporter } from "three/addons/exporters/USDZExporter.js";
const post = (m) => window.ReactNativeWebView.postMessage(JSON.stringify(m));
const el = document.getElementById("h");
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); el.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 0.01, 1000);
const hemi = new THREE.HemisphereLight(0xffffff, 0x444455, 1.6), key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(3, 5, 4); scene.add(hemi, key);
const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.autoRotate = true; controls.autoRotateSpeed = 1.2;
controls.addEventListener("start", () => { controls.autoRotate = false; });
const size = () => { const w = el.clientWidth || 300, h = el.clientHeight || 300; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
size(); addEventListener("resize", size);
let obj, grid, known = 0;
const get = async (q) => { const res = await fetch(${JSON.stringify(path)} + q, { headers: { Authorization: "Bearer " + ${JSON.stringify(token)} } }); if (!res.ok) throw new Error("load"); return res; };
window.setView = (v) => {
  if (obj) obj.traverse((o) => { if (!o.isMesh) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach((x) => { x.wireframe = !!v.wire; }); });
  if (grid) grid.visible = !!v.grid;
  hemi.intensity = v.bright ? 2.6 : 1.6; key.intensity = v.bright ? 3.4 : 2.2;
};
window.cmd = async (c) => {
  if (c.t === "still") { renderer.render(scene, camera); post({ k: "file", name: ${JSON.stringify(label.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "model")} + ".png", b64: renderer.domElement.toDataURL("image/png").split(",")[1] }); return; }
  if (!obj) return;
  const base = ${JSON.stringify(label.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "model")};
  const b64 = (buf) => { let s = ""; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
  try {
    const bytes = ${local} ? null : await (await get("")).arrayBuffer();
    if (bytes && c.f === "glb") { post({ k: "file", name: base + ".glb", b64: b64(bytes) }); return; }
    const obj = bytes ? (await new GLTFLoader().parseAsync(bytes, "")).scene : window.__obj;
    if (c.f === "obj") post({ k: "file", name: base + ".obj", b64: btoa(unescape(encodeURIComponent(new OBJExporter().parse(obj)))) });
    else if (c.f === "stl") post({ k: "file", name: base + ".stl", b64: b64(new STLExporter().parse(obj, { binary: true }).buffer) });
    else if (c.f === "usdz") post({ k: "file", name: base + ".usdz", b64: b64(await new USDZExporter().parseAsync(obj)) });
    else post({ k: "file", name: base + ".glb", b64: b64(await new GLTFExporter().parseAsync(obj, { binary: true })) });
  } catch (e) { post({ k: "note", text: "That format could not be made from this model." }); }
};
try {
  let blob;
  if (${local}) { // a file on this phone: its bytes arrive in pieces after the page loads (a whole model in the page itself is too large for the web view)
    while (!window.__done) await new Promise((r) => setTimeout(r, 50));
    const bin = atob(window.__parts.join("")); window.__parts = null; const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); blob = new Blob([u8]); }
  else { const res = await get("?view=1"); known = Number(res.headers.get("X-Model-Faces")) || 0; blob = await res.blob(); } // a lighter copy to look at; downloads are made from the original
  const url = URL.createObjectURL(blob);
  const fail = () => post({ k: "error" });
  const plain = () => new THREE.MeshStandardMaterial({ color: 0xbfbfc4, roughness: 0.6, metalness: 0.05 });
  const mesh = (g) => { if (!g.attributes.normal) g.computeVertexNormals(); return new THREE.Mesh(g, plain()); };
  const parseAny = async (buf, kind) => {
    if (kind === "gltf") return (await new GLTFLoader().parseAsync(new TextDecoder().decode(buf), "")).scene;
    if (kind === "obj") { const o = new OBJLoader().parse(new TextDecoder().decode(buf)); o.traverse((c) => { if (c.isMesh) { if (!c.geometry.attributes.normal) c.geometry.computeVertexNormals(); c.material = plain(); } }); return o; }
    if (kind === "stl") return mesh(new STLLoader().parse(buf));
    if (kind === "ply") return mesh(new PLYLoader().parse(buf));
    if (kind === "fbx") return new FBXLoader().parse(buf, "");
    if (kind === "dae") { const d = new ColladaLoader().parse(new TextDecoder().decode(buf), ""); if (!d) throw new Error("empty"); return d.scene; }
    if (kind === "3mf") return new ThreeMFLoader().parse(buf);
    throw new Error("unsupported");
  };
  const show = (root) => {
    obj = window.__obj = root; const box = new THREE.Box3().setFromObject(obj), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
    obj.position.sub(c); scene.add(obj);
    const r = Math.max(s.x, s.y, s.z) || 1, d = r * 1.9;
    grid = new THREE.GridHelper(r * 4, 20, 0x5a5a66, 0x33333b); grid.position.y = -s.y / 2; scene.add(grid);
    let faces = 0, parts = 0;
    obj.traverse((o) => { if (o.isMesh) { parts++; const g = o.geometry; faces += Math.round((g.index ? g.index.count : g.attributes.position.count) / 3); } });
    camera.position.set(d * 0.8, d * 0.5, d); camera.near = r / 100; camera.far = r * 100; camera.updateProjectionMatrix(); controls.update();
    post({ k: "ready", info: { faces: known || faces, parts, w: s.x, h: s.y, d: s.z } }); if (window.__v) window.setView(window.__v);
  };
  if (EXT === "glb") new GLTFLoader().load(url, (gltf) => show(gltf.scene), undefined, fail);
  else blob.arrayBuffer().then((buf) => parseAny(buf, EXT)).then(show).catch(fail);
} catch (e) { post({ k: "error" }); }
(function loop() { requestAnimationFrame(loop); controls.update(); renderer.render(scene, camera); })();
</script></body></html>`;

export const Viewer3D = forwardRef<ViewerApi, { path: string; label: string; wire?: boolean; grid?: boolean; bg?: Bg; bright?: boolean; token: string; b64?: string; ext?: string; onInfo?: (i: ModelInfo | null) => void; onNote?: (t: string) => void }>(
  function Viewer3D({ b64, ext = "glb", path, label, wire = false, grid = true, bg = "dark", bright = false, token, onInfo, onNote }, ref) {
    const api = useApi();
    const t = useTheme();
    const web = useRef<WebView>(null);
    const [state, setState] = useState<"loading" | "ready" | "error">("loading");
    const source = useMemo(() => ({ html: html(`${API_URL}${path}`, token, label, !!b64, ext), baseUrl: API_URL }), [path, token, label, b64 ? 1 : 0, ext]);
    useEffect(() => { setState("loading"); onInfo?.(null); }, [path]); // eslint-disable-line react-hooks/exhaustive-deps
    const push = () => web.current?.injectJavaScript(`window.__v=${JSON.stringify({ wire, grid, bright })};window.setView&&window.setView(window.__v);true;`);
    useEffect(() => { if (state === "ready") push(); }, [wire, grid, bright, state]); // eslint-disable-line react-hooks/exhaustive-deps
    useImperativeHandle(ref, () => ({
      still: () => web.current?.injectJavaScript(`window.cmd({t:"still"});true;`),
      download: (f) => web.current?.injectJavaScript(`window.cmd({t:"dl",f:${JSON.stringify(f)}});true;`),
    }));
    async function onMessage(e: WebViewMessageEvent) {
      let m: { k: string; info?: ModelInfo; name?: string; b64?: string; text?: string };
      try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
      if (m.k === "ready") { setState("ready"); onInfo?.(m.info ?? null); }
      else if (m.k === "error") setState("error");
      else if (m.k === "note") onNote?.(m.text ?? "");
      else if (m.k === "file" && m.name && m.b64) {
        try {
          const bin = atob(m.b64), bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          const f = new FsFile(Paths.cache, m.name); if (f.exists) f.delete(); f.create(); f.write(bytes);
          await save(api, { uri: f.uri, name: m.name });
        } catch { onNote?.("The file could not be saved."); }
      }
    }
    return (
      <View style={{ flex: 1, alignSelf: "stretch", width: "100%", backgroundColor: bg === "light" ? "#efece8" : bg === "studio" ? "#2a1212" : "#16161a" }}>
        <WV ref={web} source={source} originWhitelist={["*"]} onMessage={onMessage} onLoadEnd={() => { if (!b64) return; const CH = 180000; for (let i = 0; i < b64.length; i += CH) web.current?.injectJavaScript(`window.__parts.push(${JSON.stringify(b64.slice(i, i + CH))});true;`); web.current?.injectJavaScript("window.__done=true;true;"); }} javaScriptEnabled style={{ flex: 1, backgroundColor: "transparent" }} scrollEnabled={false} bounces={false} />
        {state !== "ready" ? <View pointerEvents="none" style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", gap: 8 }}>{state === "error" ? <Text style={{ color: t.muted, fontSize: 14 }}>The model could not be shown.</Text> : <><ActivityIndicator color={t.accent} /><Text style={{ color: t.muted, fontSize: 14 }}>Loading model…</Text></>}</View> : null}
      </View>
    );
  });
void BG;
