// The live preview of one motion (the website's MotionPlayer and client.ts). The motion's code runs in the website's own sandboxed frame (/api/design/motion/frame), which has no network and no access
// to this page; this page feeds it the code, pictures and font, plays it by asking for every moment, plays the sound files in step, and draws the MP4 frame by frame for Download.
// Bundled into src/generated/motion-page.ts by scripts/build-pages.mjs, so no code is fetched from anywhere when it runs.
import { given, post } from "./web-boot";
import { AudioBufferSource, BufferTarget, CanvasSource, getFirstEncodableAudioCodec, getFirstEncodableVideoCodec, Mp4OutputFormat, Output, QUALITY_HIGH } from "mediabunny";

type Picture = { type: "upload" | "render"; id: string; label?: string };
type Clip = { id: string; label?: string; duration?: number };
type Spec = { code: string; aspect: string; duration: number; loop: boolean; palette: unknown; images: Picture[]; clips?: Clip[] };
type Stereo = { l: Float32Array<ArrayBuffer>; r: Float32Array<ArrayBuffer>; rate: number };
type Export = { short: number; fps: number; blur: boolean; name: string };
type Command = { t: "load"; spec: Spec } | { t: "play" } | { t: "pause" } | { t: "seek"; x: number } | { t: "loop"; v: boolean } | { t: "export"; o: Export } | { t: "cancel" };

const { audio } = given<{ audio: { id: string; gain: number }[] }>();
const frame = document.createElement("iframe");
frame.setAttribute("sandbox", "allow-scripts");
frame.src = "/api/design/motion/frame";
document.getElementById("root")!.appendChild(frame);

// Messages to the frame wait until it says hello; its answers find the question they belong to by id.
let ready = false, nextId = 1;
const queued: (() => void)[] = [];
const waits = new Map<number, (v: unknown) => void>();
const tell = (m: unknown, transfer: Transferable[] = []) => { const go = () => frame.contentWindow!.postMessage(m, "*", transfer); if (ready) go(); else queued.push(go); };
const askFrame = <T,>(m: object, ms: number, transfer: Transferable[] = []) => { const id = nextId++; return new Promise<T | null>((res) => { waits.set(id, res as (v: unknown) => void); tell({ ...m, id }, transfer); setTimeout(() => { if (waits.delete(id)) res(null); }, ms); }); };
addEventListener("message", (e) => {
  if (e.source !== frame.contentWindow) return;
  const m = (e.data ?? {}) as { type?: string; id?: number; bitmap?: ImageBitmap; sound?: Stereo; where?: string; message?: string };
  if (m.type === "hello") {
    ready = true;
    fetch("/motion/Inter.woff2").then((r) => (r.ok ? r.arrayBuffer() : null)).then((bytes) => { if (bytes) tell({ type: "font", bytes }); }).catch(() => {});
    for (const go of queued.splice(0)) go();
  } else if (m.type === "frame" || m.type === "sound") { const done = waits.get(m.id!); waits.delete(m.id!); done?.((m.type === "frame" ? m.bitmap : m.sound) ?? null); }
  else if (m.type === "error") post({ k: "err", msg: `${m.where === "compile" ? "The motion did not start" : "The motion stopped drawing"}: ${m.message}` });
  else if (m.type === "ready") { void takeOwnSound(); post({ k: "ready" }); }
});

const logical = (a: string) => { const [w, h] = a.split(":").map(Number), r = w / h; return r >= 1 ? { W: Math.round(1000 * r), H: 1000 } : { W: 1000, H: Math.round(1000 / r) }; };
const pixels = (a: string, short: number) => { const { W, H } = logical(a), even = (n: number) => Math.max(2, Math.round(n / 2) * 2); return W >= H ? { w: even((short * W) / H), h: short } : { w: short, h: even((short * H) / W) }; };
const pictures = new Map<string, Promise<ImageBitmap | null>>();
const picture = (p: Picture) => {
  const k = `${p.type}:${p.id}`;
  if (!pictures.has(k)) pictures.set(k, fetch(`/api/${p.type === "upload" ? "uploads" : "generations"}/${encodeURIComponent(p.id)}/file`).then((x) => (x.ok ? x.blob() : null)).then((b) => (b ? createImageBitmap(b) : null)).catch(() => null));
  return pictures.get(k)!;
};
const soundFile = (id: string) => fetch(`/api/audio/${encodeURIComponent(id)}/file`);

let spec: Spec | null = null, t = 0, playing = false, loop = true, raf = 0;
let sounds: HTMLAudioElement[] = [], own: Stereo | null = null, ownPlayer: HTMLAudioElement | null = null;

// The clips a motion plays (M.clips): one muted video each, moved to the motion's moment and handed to the frame as a picture. Fetched as files, because a video tag cannot carry the sign-in.
type Deck = { video: HTMLVideoElement; seconds: number; url: string }[];
let clips: Deck = [], clipKey = "", drawing = false, wanted: number | null = null;
async function loadClips(list: Clip[]) {
  const key = list.map((c) => c.id).join();
  if (key === clipKey) return;
  clipKey = key;
  for (const c of clips) { c.video.pause(); URL.revokeObjectURL(c.url); }
  clips = [];
  const made = await Promise.all(list.map(async (c) => {
    const video = document.createElement("video"), seconds = c.duration ?? 5;
    video.muted = true; video.playsInline = true; video.loop = true; video.preload = "auto";
    try { const r = await fetch(`/api/generations/${encodeURIComponent(c.id)}/file`); if (!r.ok) return { video, seconds, url: "" }; const url = URL.createObjectURL(await r.blob()); await new Promise<void>((res) => { video.onloadeddata = () => res(); video.onerror = () => res(); setTimeout(res, 8000); video.src = url; video.load(); }); return { video, seconds, url }; } catch { return { video, seconds, url: "" }; }
  }));
  if (key === clipKey) clips = made; else for (const c of made) URL.revokeObjectURL(c.url);
}
async function clipFrames(x: number, exact: boolean): Promise<(ImageBitmap | undefined)[]> {
  const out: (ImageBitmap | undefined)[] = [];
  for (const { video, seconds } of clips) {
    const at = seconds > 0 ? x % seconds : x;
    if (Math.abs(video.currentTime - at) > (exact ? 0.002 : playing ? 0.3 : 0.04)) await new Promise<void>((res) => { const done = () => { video.removeEventListener("seeked", done); clearTimeout(late); res(); }, late = setTimeout(done, 1500); video.addEventListener("seeked", done); try { video.currentTime = at; } catch { done(); } });
    try { out.push(await createImageBitmap(video)); } catch { out.push(undefined); }
  }
  return out;
}
function draw(x: number) {
  if (!clips.length) { tell({ type: "seek", t: x }); return; }
  wanted = x; // only the newest moment is drawn when the clips are slower than the screen
  if (drawing) return;
  drawing = true;
  void (async () => { while (wanted !== null) { const at = wanted; wanted = null; const vf = await clipFrames(at, false); tell({ type: "seek", t: at, vf }, vf.filter((b): b is ImageBitmap => !!b)); } })().finally(() => { drawing = false; });
}
const start = (a: HTMLAudioElement, at: number) => { try { a.currentTime = at; a.play().catch(() => {}); } catch { /* not ready yet */ } };
async function load(s: Spec) {
  spec = s;
  await loadClips(s.clips ?? []);
  if (spec !== s) return;
  const images = (await Promise.all(s.images.map(picture))).filter(Boolean), { W, H } = logical(s.aspect);
  tell({ type: "load", code: s.code, W, H, duration: s.duration, fps: 30, loop: s.loop, palette: s.palette, images, names: s.images.map((i) => i.label || "picture"), clipNames: (s.clips ?? []).map((c) => c.label || "clip"), clipDur: (s.clips ?? []).map((c) => c.duration ?? 5), t });
  draw(t);
}
async function loadSounds() {
  for (const s of audio) try { const r = await soundFile(s.id); if (!r.ok) continue; const a = new Audio(URL.createObjectURL(await r.blob())); a.volume = s.gain; sounds.push(a); } catch { /* that part stays silent */ }
}

// The sound the motion makes itself (stereo samples from the frame), played and saved with the files above.
function wav(s: Stereo) {
  const n = s.l.length, v = new DataView(new ArrayBuffer(44 + n * 4)), word = (o: number, x: string) => { for (let i = 0; i < x.length; i++) v.setUint8(o + i, x.charCodeAt(i)); };
  word(0, "RIFF"); v.setUint32(4, 36 + n * 4, true); word(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, s.rate, true); v.setUint32(28, s.rate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); word(36, "data"); v.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, s.l[i] * 32767, true); v.setInt16(46 + i * 4, s.r[i] * 32767, true); }
  return new Blob([v.buffer], { type: "audio/wav" });
}
async function takeOwnSound() {
  const s = await askFrame<Stereo>({ type: "sound" }, 60_000);
  if (ownPlayer) { const old = ownPlayer; old.pause(); sounds = sounds.filter((a) => a !== old); URL.revokeObjectURL(old.src); ownPlayer = null; }
  own = s;
  if (!s) return;
  ownPlayer = new Audio(URL.createObjectURL(wav(s)));
  sounds.push(ownPlayer);
  if (playing) start(ownPlayer, t);
}

const tick = () => post({ k: "time", t });
function seek(x: number) { t = Math.max(0, Math.min(spec?.duration ?? 0, x)); draw(t); for (const a of sounds) try { a.currentTime = t; } catch { /* not ready yet */ } tick(); }
function pause() { playing = false; for (const c of clips) c.video.pause(); cancelAnimationFrame(raf); for (const a of sounds) a.pause(); post({ k: "playing", p: false }); }
function play() {
  if (!spec) return;
  if (t >= spec.duration - 0.01) seek(0);
  playing = true; post({ k: "playing", p: true });
  for (const a of sounds) start(a, t);
  for (const c of clips) { try { c.video.currentTime = t % (c.seconds || 1); } catch { /* not ready */ } c.video.play().catch(() => {}); }
  let last = performance.now();
  const step = (now: number) => {
    const end = spec!.duration, next = t + (now - last) / 1000;
    last = now;
    if (next >= end && !loop) { t = end; draw(t); tick(); pause(); return; }
    if (next >= end) { t = 0; for (const a of sounds) start(a, 0); } else t = next;
    draw(t); tick(); raf = requestAnimationFrame(step);
  };
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(step);
}

async function mixSound(seconds: number): Promise<AudioBuffer | null> {
  if (!audio.length && !own) return null;
  const rate = 48000, ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil(seconds * rate)), rate);
  let any = false;
  const add = (buffer: AudioBuffer, gain: number, fade: boolean) => {
    const source = ctx.createBufferSource(), g = ctx.createGain();
    source.buffer = buffer; g.gain.value = gain;
    if (fade) { g.gain.setValueAtTime(gain, Math.max(0, seconds - 0.4)); g.gain.linearRampToValueAtTime(0, seconds); }
    source.connect(g).connect(ctx.destination); source.start(0); any = true;
  };
  if (own) { const b = ctx.createBuffer(2, own.l.length, own.rate); b.copyToChannel(own.l, 0); b.copyToChannel(own.r, 1); add(b, audio.length ? 0.7 : 1, false); }
  for (const s of audio) try { add(await ctx.decodeAudioData(await (await soundFile(s.id)).arrayBuffer()), s.gain, true); } catch { /* that part stays silent */ }
  return any ? ctx.startRendering() : null;
}
let stop = false;
async function exportMp4(o: Export) {
  stop = false; pause();
  try {
    if (!spec) throw new Error("The motion is still loading.");
    const { duration, aspect } = spec, { w, h } = pixels(aspect, o.short);
    const codec = await getFirstEncodableVideoCodec(["avc", "vp9", "av1"], { width: w, height: h });
    if (!codec) throw new Error(o.short === 2160 ? "This phone cannot save 4K video. Try 1080p." : "This phone cannot save video.");
    const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
    const g = canvas.getContext("2d")!, target = new BufferTarget(), out = new Output({ format: new Mp4OutputFormat(), target });
    const video = new CanvasSource(canvas, { codec, bitrate: QUALITY_HIGH });
    out.addVideoTrack(video, { frameRate: o.fps });
    const mix = await mixSound(duration).catch(() => null), audioCodec = mix ? await getFirstEncodableAudioCodec(["aac", "opus"], { numberOfChannels: 2, sampleRate: 48000 }) : null;
    const sound = audioCodec ? new AudioBufferSource({ codec: audioCodec, bitrate: QUALITY_HIGH }) : null;
    if (sound) out.addAudioTrack(sound);
    await out.start();
    const total = Math.max(1, Math.round(duration * o.fps));
    for (let i = 0; i < total; i++) {
      const at = i / o.fps, vf = stop || !clips.length ? undefined : await clipFrames(at, true);
      const bitmap = stop ? null : await askFrame<ImageBitmap>({ type: "frame", t: at, w, h, blur: o.blur ? 4 : 0, fps: o.fps, ...(vf ? { vf } : {}) }, 20_000, vf?.filter((b): b is ImageBitmap => !!b));
      if (!bitmap) { await out.cancel(); throw new Error(stop ? "Cancelled." : "A frame could not be drawn."); }
      g.drawImage(bitmap, 0, 0); bitmap.close();
      await video.add(at, 1 / o.fps);
      if (i % 3 === 0) post({ k: "progress", p: i / total });
    }
    if (sound && mix) await sound.add(mix);
    await out.finalize();
    const bytes = new Uint8Array(target.buffer!); let s = "";
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    post({ k: "file", name: o.name, b64: btoa(s) });
  } catch (e) { post({ k: "exportErr", msg: (e instanceof Error && e.message) || "The video could not be made." }); }
}

(window as unknown as { __cmd: (c: Command) => void }).__cmd = (c) => {
  switch (c.t) {
    case "load": void load(c.spec); break;
    case "play": play(); break;
    case "pause": pause(); break;
    case "seek": pause(); seek(c.x); break;
    case "loop": loop = c.v; break;
    case "export": void exportMp4(c.o); break;
    case "cancel": stop = true;
  }
};
void loadSounds();
post({ k: "boot" });
