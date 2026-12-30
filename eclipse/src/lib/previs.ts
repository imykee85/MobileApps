// Previs, as the server hands it to the phone: words, pictures and videos. The same shapes as the website's, so a film started there carries on here.
import { scriptJson } from "@/lib/web-page";

export type PrevisAspect = "16:9" | "9:16" | "1:1";
export const PREVIS_ASPECTS: PrevisAspect[] = ["16:9", "9:16", "1:1"];
// The two levels and who writes the scenes, the same lists as the website's (src/lib/shot/code/models.ts).
export type PrevisId = "1" | "2";
export const PREVIS_MODELS: { id: PrevisId; name: string; /** Shows pictures and a price before it films. */ cards?: true }[] = [{ id: "1", name: "Previs 1" }, { id: "2", name: "Previs 2", cards: true }];
export type Writer = "atlas" | "midas";
export const WRITERS: { id: Writer; name: string }[] = [{ id: "atlas", name: "Atlas" }, { id: "midas", name: "Midas" }];
export const writerName = (w: Writer): string => (w === "midas" ? "Midas" : "Atlas");
export type GpuId = "l40s" | "rtx";
export const GPUS: { id: GpuId; name: string }[] = [{ id: "l40s", name: "L40S" }, { id: "rtx", name: "RTX PRO 6000" }];
export const readGpu = (v: unknown): GpuId => (v === "rtx" ? "rtx" : "l40s");
export const gpuName = (id: GpuId): string => GPUS.find((g) => g.id === id)!.name;
export const previsName = (id: PrevisId): string => (id === "2" ? "Previs 2" : "Previs 1");
/** A level named in the person's own words ("use Previs 2"), else the one chosen before. */
export function modelFrom(text: string, now: PrevisId): PrevisId {
  const v = /\bprevis\s*(1|2)(?![\d.]*\d)/i.exec(text)?.[1];
  return v === "1" || v === "2" ? v : now;
}

export type PrevisRef = { type: "upload" | "render"; id: string; url: string; label: string };
export type PrevisLine = { role: "me" | "atlas"; text: string; pics?: PrevisRef[]; clip?: string; docs?: string[]; scene?: string; take?: string; shots?: true };
export type PrevisScene = { id: string; title: string; seconds: number; camera: string; /** What happens in it, in the plan's words. */ action?: string; take: string; takes: number; /** Pictures waiting for the person's yes, and what filming them costs (ledger tenths; 0 = nothing is charged). */ draft?: { id: string; credits: number }; /** It can be opened with Inspect. */ inspect?: true };
export type PrevisReady = { id: string; to: "device" | "studio"; video: string; name: string; prompt: string; seconds: number; width: number; height: number };
export type PrevisFilm = { gpu?: GpuId; id: string; name: string; aspect: PrevisAspect; model: PrevisId; writer: Writer; refs: PrevisRef[]; chat: PrevisLine[]; replies: string[]; scenes: PrevisScene[]; working: boolean; status: string; error: string; ready: PrevisReady | null; /** It stopped half-way; "Carry on" goes on from there. */ paused?: true };
export type PrevisRow = { id: string; name: string; scenes: number; built: number };

/** A scene's pictures (0 start, 1 middle, 2 end) and its video. The address changes with every version. */
export const sceneFile = (film: string, scene: string, take: string, what: 0 | 1 | 2 | "video"): string => `/api/previs/${film}/file/${scene}/${take}/${what}`;
/** What a scene looks like now: the pictures waiting for a yes, else its newest video. */
export const shown = (s: PrevisScene): string => s.draft?.id ?? s.take;
export const fileName = (s: string): string => s.replace(/[^\w-]+/g, "-").slice(0, 50) || "film";

/** A page for a hidden web view that puts the storyboard together as one picture (each scene's start, middle and end with its name and camera) and posts it back. */
export function sheetPage(f: PrevisFilm, headers: Record<string, string>): string {
  const job = { headers, name: f.name, aspect: f.aspect, scenes: f.scenes.flatMap((s, i) => (shown(s) ? [{ title: `${i + 1}. ${s.title} (${s.seconds} s)`, camera: s.camera, pics: ([0, 1, 2] as const).map((k) => sceneFile(f.id, s.id, shown(s), k)) }] : [])) };
  return `<!doctype html><html><body><script>
const J=${scriptJson(job)},post=(m)=>window.ReactNativeWebView.postMessage(JSON.stringify(m));
(async()=>{
  const [a,b]=J.aspect.split(":").map(Number),w=a>=b?480:300,h=Math.round(w*b/a),pad=32,gap=14,row=h+78;
  const c=document.createElement("canvas");c.width=pad*2+w*3+gap*2;c.height=96+row*J.scenes.length+16;
  const g=c.getContext("2d"),font="-apple-system, sans-serif",wide=c.width-pad*2;
  g.fillStyle="#141211";g.fillRect(0,0,c.width,c.height);g.fillStyle="#f4f1ed";g.font="700 30px "+font;g.fillText(J.name,pad,60,wide);
  for(let i=0;i<J.scenes.length;i++){
    const s=J.scenes[i],y=96+i*row;
    await Promise.all(s.pics.map(async(u,k)=>{try{const r=await fetch(u,{headers:J.headers});if(!r.ok)return;const im=new Image();im.src=URL.createObjectURL(await r.blob());await im.decode();g.drawImage(im,pad+k*(w+gap),y,w,h);}catch(e){}}));
    g.fillStyle="#f4f1ed";g.font="600 19px "+font;g.fillText(s.title,pad,y+h+28,wide);
    g.fillStyle="#a39e97";g.font="400 16px "+font;g.fillText(s.camera,pad,y+h+52,wide);
  }
  post({data:c.toDataURL("image/jpeg",0.92).split(",")[1]});
})().catch(()=>post({failed:true}));
</script></body></html>`;
}
