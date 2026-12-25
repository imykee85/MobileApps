// The turntable that shows one 3D model (Design Studio): drag to turn, pinch to zoom, wireframe, grid, light, a still of the angle, and downloads in other formats.
// Bundled into src/generated/viewer-page.ts by scripts/build-pages.mjs, so no code is fetched from anywhere when it runs.
import { given, post } from "./web-boot";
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

type Job = { /** the model on our server; empty when the bytes come from the phone */ path: string; local: boolean; ext: string };
type View = { wire: boolean; grid: boolean; bright: boolean };
type Command = { t: "still" } | { t: "download"; f: "glb" | "obj" | "stl" | "usdz" };
type Page = Window & { __view?: (v: View) => void; __cmd?: (c: Command) => void; __part?: (b64: string) => void; __partsDone?: () => void };

const job = given<Job>();
const page = window as unknown as Page;
const el = document.getElementById("root")!;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
el.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 0.01, 1000);
const hemi = new THREE.HemisphereLight(0xffffff, 0x444455, 1.6), key = new THREE.DirectionalLight(0xffffff, 2.2);
key.position.set(3, 5, 4);
scene.add(hemi, key);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.autoRotate = true; controls.autoRotateSpeed = 1.2;
controls.addEventListener("start", () => { controls.autoRotate = false; });
const size = () => { const w = el.clientWidth || 300, h = el.clientHeight || 300; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
size();
addEventListener("resize", size);

let model: THREE.Object3D | undefined, grid: THREE.GridHelper | undefined, known = 0;
let view: View = { wire: false, grid: true, bright: false };
const meshes = (root: THREE.Object3D) => { const list: THREE.Mesh[] = []; root.traverse((o) => { if ((o as THREE.Mesh).isMesh) list.push(o as THREE.Mesh); }); return list; };
const get = async (query: string) => { const res = await fetch(job.path + query); if (!res.ok) throw new Error("load"); return res; };

page.__view = (v) => {
  view = v;
  if (model) for (const m of meshes(model)) for (const x of Array.isArray(m.material) ? m.material : [m.material]) (x as THREE.MeshStandardMaterial).wireframe = v.wire;
  if (grid) grid.visible = v.grid;
  hemi.intensity = v.bright ? 2.6 : 1.6;
  key.intensity = v.bright ? 3.4 : 2.2;
};

const base64 = (bytes: Uint8Array) => { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
const file = (ext: string, bytes: Uint8Array) => post({ k: "file", ext, b64: base64(bytes) });
page.__cmd = async (c) => {
  if (c.t === "still") { renderer.render(scene, camera); post({ k: "file", ext: "png", b64: renderer.domElement.toDataURL("image/png").split(",")[1] }); return; }
  if (!model) return;
  try {
    const original = job.local ? null : await (await get("")).arrayBuffer(); // the screen shows a lighter copy; downloads are made from the original
    if (original && c.f === "glb") { file("glb", new Uint8Array(original)); return; }
    const root = original ? (await new GLTFLoader().parseAsync(original, "")).scene : model;
    if (c.f === "obj") file("obj", new TextEncoder().encode(new OBJExporter().parse(root)));
    else if (c.f === "stl") { const v = new STLExporter().parse(root, { binary: true }) as unknown as DataView; file("stl", new Uint8Array(v.buffer as ArrayBuffer)); }
    else if (c.f === "usdz") file("usdz", new Uint8Array(await new USDZExporter().parseAsync(root) as unknown as ArrayBuffer));
    else file("glb", new Uint8Array(await new GLTFExporter().parseAsync(root, { binary: true }) as ArrayBuffer));
  } catch { post({ k: "note", text: "That format could not be made from this model." }); }
};

const plain = () => new THREE.MeshStandardMaterial({ color: 0xbfbfc4, roughness: 0.6, metalness: 0.05 });
const mesh = (g: THREE.BufferGeometry) => { if (!g.attributes.normal) g.computeVertexNormals(); return new THREE.Mesh(g, plain()); };
async function parse(buf: ArrayBuffer): Promise<THREE.Object3D> {
  const text = () => new TextDecoder().decode(buf);
  switch (job.ext) {
    case "glb": return (await new GLTFLoader().parseAsync(buf, "")).scene;
    case "gltf": return (await new GLTFLoader().parseAsync(text(), "")).scene;
    case "obj": { const o = new OBJLoader().parse(text()); for (const m of meshes(o)) { if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals(); m.material = plain(); } return o; }
    case "stl": return mesh(new STLLoader().parse(buf));
    case "ply": return mesh(new PLYLoader().parse(buf));
    case "fbx": return new FBXLoader().parse(buf, "");
    case "dae": { const d = new ColladaLoader().parse(text(), ""); if (!d) throw new Error("empty"); return d.scene; }
    case "3mf": return new ThreeMFLoader().parse(buf);
    default: throw new Error("unsupported");
  }
}
function show(root: THREE.Object3D) {
  model = root;
  const box = new THREE.Box3().setFromObject(root), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  root.position.sub(c); scene.add(root);
  const r = Math.max(s.x, s.y, s.z) || 1, d = r * 1.9;
  grid = new THREE.GridHelper(r * 4, 20, 0x5a5a66, 0x33333b); grid.position.y = -s.y / 2; scene.add(grid);
  const parts = meshes(root), faces = parts.reduce((n, m) => n + Math.round((m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3), 0);
  camera.position.set(d * 0.8, d * 0.5, d); camera.near = r / 100; camera.far = r * 100; camera.updateProjectionMatrix(); controls.update();
  page.__view?.(view);
  post({ k: "ready", info: { faces: known || faces, parts: parts.length, w: s.x, h: s.y, d: s.z } });
}

/** A file on this phone arrives in pieces after the page has loaded: a whole model inside the page itself is too large for the web view. */
const fromPhone = () => new Promise<ArrayBuffer>((resolve) => {
  const pieces: string[] = [];
  page.__part = (b64) => { pieces.push(b64); };
  page.__partsDone = () => { const bin = atob(pieces.join("")), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); resolve(u8.buffer); };
  post({ k: "send" });
});
async function fromServer() { const res = await get("?view=1"); known = Number(res.headers.get("X-Model-Faces")) || 0; return res.arrayBuffer(); }
(job.local ? fromPhone() : fromServer()).then(parse).then(show).catch(() => post({ k: "error" }));
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });
