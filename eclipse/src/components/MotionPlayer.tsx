import { save } from "@/lib/save";
import { useApi } from "@/lib/api";
import { File as FsFile, Paths } from "expo-file-system";
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import type { ComponentType, Ref } from "react";
import { API_URL } from "@/lib/config";
import { logicalSize, pixelSize, type MotionAspect, type MotionAudio } from "@/lib/motion-spec";
import { useTheme } from "@/theme";

// The live preview of one motion (website MotionPlayer + client.ts): the SAME sandboxed runtime frame the website uses (/api/design/motion/frame) runs inside a web view; this page feeds it the code,
// pictures and font, plays it by asking for every moment, plays the sound files in step, and draws the MP4 frame by frame for Download.
export type PlayerSpec = { code: string; aspect: MotionAspect; duration: number; loop: boolean; palette: { bg: string; fg: string; accent: string; colors: string[] }; images: { type: "upload" | "render"; id: string; label?: string }[] };
export type PlayerApi = { play: () => void; pause: () => void; seek: (t: number) => void; setLoop: (v: boolean) => void; exportMp4: (o: { short: 1080 | 2160; fps: 24 | 30 | 60; blur: boolean; name: string; keep: (uri: string, name: string) => Promise<void> }) => void; cancelExport: () => void };
const WV = WebView as unknown as ComponentType<Record<string, unknown> & { ref?: Ref<WebView> }>;

const page = (token: string, audio: { id: string; gain: number }[]) => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe{border:0;position:fixed;inset:0;width:100%;height:100%}</style></head>
<body><iframe id="f" sandbox="allow-scripts" src="/api/design/motion/frame"></iframe><script type="module">
const post=(m)=>window.ReactNativeWebView.postMessage(JSON.stringify(m));
const TOKEN=${JSON.stringify(token)}, AUDIO=${JSON.stringify(audio)};
const auth={headers:{Authorization:"Bearer "+TOKEN}};
const frame=document.getElementById("f");let ready=false;const q=[];const waits=new Map();let nid=1;
const send=(m,tr=[])=>{const go=()=>frame.contentWindow.postMessage(m,"*",tr);ready?go():q.push(go)};
addEventListener("message",(e)=>{if(e.source!==frame.contentWindow)return;const m=e.data||{};
 if(m.type==="hello"){ready=true;fetch("/motion/Inter.woff2").then(r=>r.ok?r.arrayBuffer():null).then(b=>b&&send({type:"font",bytes:b.slice(0)})).catch(()=>{});q.splice(0).forEach(f=>f());return}
 if(m.type==="frame"){const w=waits.get(m.id);waits.delete(m.id);w&&w(m.bitmap||null);return}
 if(m.type==="error"){post({k:"err",msg:(m.where==="compile"?"The motion did not start":"The motion stopped drawing")+": "+m.message});return}
 if(m.type==="sound"){const w=waits.get(m.id);waits.delete(m.id);w&&w(m.sound||null);return}
 if(m.type==="ready"){takeOwn();post({k:"ready"})}});
const logical=(a)=>{const[w,h]=a.split(":").map(Number),r=w/h;return r>=1?{W:Math.round(1000*r),H:1000}:{W:1000,H:Math.round(1000/r)}};
const pix=(a,s)=>{const{W,H}=logical(a),ev=(n)=>Math.max(2,Math.round(n/2)*2);return W>=H?{w:ev(s*W/H),h:s}:{w:s,h:ev(s*H/W)}};
const imgs=new Map();
const loadImg=(r)=>{const k=r.type+":"+r.id;if(!imgs.has(k))imgs.set(k,fetch(r.type==="upload"?"/api/uploads/"+r.id+"/file":"/api/generations/"+r.id+"/file",auth).then(x=>x.ok?x.blob():null).then(b=>b?createImageBitmap(b):null).catch(()=>null));return imgs.get(k)};
let spec=null,t=0,playing=false,loop=true,raf=0,sounds=[],own=null,ownA=null;
const drawAt=(x)=>send({type:"seek",t:x});
async function load(s){spec=s;const bm=(await Promise.all(s.images.map(loadImg))).filter(Boolean);const{W,H}=logical(s.aspect);
 send({type:"load",code:s.code,W,H,duration:s.duration,fps:30,loop:s.loop,palette:s.palette,images:bm,names:s.images.map(i=>i.label||"picture"),clipNames:[],clipDur:[],t});}
async function loadSounds(){sounds.forEach(a=>a.pause());sounds=[];for(const s of AUDIO){try{const r=await fetch("/api/audio/"+s.id+"/file",auth);if(!r.ok)continue;const a=new Audio(URL.createObjectURL(await r.blob()));a.volume=s.gain;sounds.push(a)}catch(e){}}if(ownA&&!sounds.includes(ownA))sounds.push(ownA)}
loadSounds();
// The sound the motion makes itself (stereo samples from the frame), played and saved with the files above.
const ownSound=()=>{const id=nid++;return new Promise((res)=>{waits.set(id,res);send({type:"sound",id});setTimeout(()=>{if(waits.delete(id))res(null)},60000)})};
const wav=(s)=>{const n=s.l.length,v=new DataView(new ArrayBuffer(44+n*4)),w=(o,x)=>{for(let i=0;i<x.length;i++)v.setUint8(o+i,x.charCodeAt(i))};w(0,"RIFF");v.setUint32(4,36+n*4,true);w(8,"WAVEfmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,s.rate,true);v.setUint32(28,s.rate*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);w(36,"data");v.setUint32(40,n*4,true);for(let i=0;i<n;i++){v.setInt16(44+i*4,s.l[i]*32767,true);v.setInt16(46+i*4,s.r[i]*32767,true)}return new Blob([v.buffer],{type:"audio/wav"})};
async function takeOwn(){const s=await ownSound();if(ownA){ownA.pause();sounds=sounds.filter(a=>a!==ownA);URL.revokeObjectURL(ownA.src);ownA=null}own=s;if(!s)return;ownA=new Audio(URL.createObjectURL(wav(s)));sounds.push(ownA);if(playing){ownA.currentTime=t;ownA.play().catch(()=>{})}}
const sync=()=>post({k:"time",t});
function seek(x){t=Math.max(0,Math.min(spec?spec.duration:0,x));drawAt(t);sounds.forEach(a=>{try{a.currentTime=t}catch(e){}});sync()}
function stopPlay(){playing=false;cancelAnimationFrame(raf);sounds.forEach(a=>a.pause());post({k:"playing",p:false})}
function play(){if(!spec)return;if(t>=spec.duration-0.01)seek(0);playing=true;post({k:"playing",p:true});sounds.forEach(a=>{try{a.currentTime=t;a.play().catch(()=>{})}catch(e){}});let last=performance.now();
 const step=(now)=>{const dt=(now-last)/1000;last=now;let nt=t+dt;if(nt>=spec.duration){if(loop){nt=0;sounds.forEach(a=>{a.currentTime=0;a.play().catch(()=>{})})}else{t=spec.duration;drawAt(t);sync();stopPlay();return}}t=nt;drawAt(t);sync();raf=requestAnimationFrame(step)};raf=requestAnimationFrame(step)}
const frameAt=(x,w,h,blur,fps)=>{const id=nid++;return new Promise((res)=>{waits.set(id,res);send({type:"frame",id,t:x,w,h,blur,fps});setTimeout(()=>{if(waits.has(id)){waits.delete(id);res(null)}},20000)})};
let abort=false;
async function exportMp4(o){abort=false;stopPlay();
 try{const mb=await import("https://cdn.jsdelivr.net/npm/mediabunny@1.65.2/+esm");const{w,h}=pix(spec.aspect,o.short);
  const codec=await mb.getFirstEncodableVideoCodec(["avc","vp9","av1"],{width:w,height:h});if(!codec)throw new Error(o.short===2160?"This phone cannot save 4K video. Try 1080p.":"This phone cannot save video.");
  const cv=document.createElement("canvas");cv.width=w;cv.height=h;const g=cv.getContext("2d");const target=new mb.BufferTarget();const out=new mb.Output({format:new mb.Mp4OutputFormat(),target});
  const src=new mb.CanvasSource(cv,{codec,bitrate:mb.QUALITY_HIGH});out.addVideoTrack(src,{frameRate:o.fps});
  let asrc=null,mix=null;
  if(AUDIO.length||own){try{const rate=48000,ctx=new OfflineAudioContext(2,Math.max(1,Math.ceil(spec.duration*rate)),rate);let any=false;
   if(own){const b=ctx.createBuffer(2,own.l.length,own.rate);b.copyToChannel(own.l,0);b.copyToChannel(own.r,1);const sr=ctx.createBufferSource(),gn=ctx.createGain();gn.gain.value=AUDIO.length?0.7:1;sr.buffer=b;sr.connect(gn).connect(ctx.destination);sr.start(0);any=true}
   for(const s of AUDIO){try{const buf=await ctx.decodeAudioData(await (await fetch("/api/audio/"+s.id+"/file",auth)).arrayBuffer());const sr=ctx.createBufferSource(),gn=ctx.createGain();sr.buffer=buf;gn.gain.value=s.gain;gn.gain.setValueAtTime(s.gain,Math.max(0,spec.duration-0.4));gn.gain.linearRampToValueAtTime(0,spec.duration);sr.connect(gn).connect(ctx.destination);sr.start(0);any=true}catch(e){}}
   if(any){mix=await ctx.startRendering();const ac=await mb.getFirstEncodableAudioCodec(["aac","opus"],{numberOfChannels:2,sampleRate:48000});if(ac){asrc=new mb.AudioBufferSource({codec:ac,bitrate:mb.QUALITY_HIGH});out.addAudioTrack(asrc)}}}catch(e){}}
  await out.start();const total=Math.max(1,Math.round(spec.duration*o.fps));
  for(let i=0;i<total;i++){if(abort){await out.cancel();throw new Error("Cancelled.")}const x=i/o.fps;const bmp=await frameAt(x,w,h,o.blur?4:0,o.fps);if(!bmp){await out.cancel();throw new Error("A frame could not be drawn.")}g.drawImage(bmp,0,0);bmp.close();await src.add(x,1/o.fps);if(i%3===0)post({k:"progress",p:i/total})}
  if(asrc&&mix)await asrc.add(mix);await out.finalize();
  const bytes=new Uint8Array(target.buffer);let s="";for(let i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode.apply(null,bytes.subarray(i,i+0x8000));
  post({k:"file",name:o.name,b64:btoa(s)})}catch(e){post({k:"exportErr",msg:(e&&e.message)||"The video could not be made."})}}
window.cmd=(c)=>{if(c.t==="load")load(c.spec).then(()=>{if(spec)drawAt(t)});else if(c.t==="play")play();else if(c.t==="pause")stopPlay();else if(c.t==="seek"){stopPlay();seek(c.x)}else if(c.t==="loop")loop=c.v;else if(c.t==="export")exportMp4(c.o);else if(c.t==="cancel")abort=true};
post({k:"boot"});
</script></body></html>`;

export const MotionPlayer = forwardRef<PlayerApi, { spec: PlayerSpec | null; audio?: MotionAudio | null; token: string; onTime?: (t: number) => void; onPlaying?: (p: boolean) => void; onError?: (m: string | null) => void; onProgress?: (p: number) => void; onExportDone?: (msg: string | null, err?: string) => void }>(
  function MotionPlayer({ spec, audio, token, onTime, onPlaying, onError, onProgress, onExportDone }, ref) {
    const api = useApi();
    const t = useTheme();
    const web = useRef<WebView>(null);
    const [booted, setBooted] = useState(false);
    const keepRef = useRef<((uri: string, name: string) => Promise<void>) | null>(null);
    const sounds = useMemo(() => (["music", "voice", "sfx"] as const).flatMap((k) => (audio?.[k]?.jobId && audio[k]!.status === "done" ? [{ id: audio[k]!.jobId as string, gain: k === "music" ? 0.55 : 1 }] : [])), [audio]);
    const source = useMemo(() => ({ html: page(token, sounds), baseUrl: API_URL }), [token, sounds]);
    const send = (c: object) => web.current?.injectJavaScript(`window.cmd(${JSON.stringify(c)});true;`);
    useEffect(() => { if (booted && spec) send({ t: "load", spec }); }, [booted, spec]); // eslint-disable-line react-hooks/exhaustive-deps
    useImperativeHandle(ref, () => ({
      play: () => send({ t: "play" }), pause: () => send({ t: "pause" }), seek: (x) => send({ t: "seek", x }), setLoop: (v) => send({ t: "loop", v }),
      exportMp4: (o) => { keepRef.current = o.keep; send({ t: "export", o: { short: o.short, fps: o.fps, blur: o.blur, name: o.name } }); }, cancelExport: () => send({ t: "cancel" }),
    }));
    async function onMessage(e: WebViewMessageEvent) {
      let m: { k: string; t?: number; p?: boolean | number; msg?: string; name?: string; b64?: string };
      try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
      if (m.k === "boot") setBooted(true);
      else if (m.k === "time") onTime?.(m.t ?? 0);
      else if (m.k === "playing") onPlaying?.(!!m.p);
      else if (m.k === "err") onError?.(m.msg ?? "");
      else if (m.k === "ready") onError?.(null);
      else if (m.k === "progress") onProgress?.(Number(m.p ?? 0));
      else if (m.k === "exportErr") onExportDone?.(null, m.msg);
      else if (m.k === "file" && m.name && m.b64) {
        try {
          const bin = atob(m.b64), bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          const f = new FsFile(Paths.cache, m.name); if (f.exists) f.delete(); f.create(); f.write(bytes);
          let note = "";
          if (keepRef.current) { try { await keepRef.current(f.uri, m.name); note = "Saved to your Library."; } catch (x) { note = `Could not save it to the Library: ${x instanceof Error ? x.message : "try again"}`; } }
          const ok = await save(api, { uri: f.uri, name: m.name }, true);
          onExportDone?.(note || (ok ? "Saved to Photos." : "The file could not be saved."));
        } catch { onExportDone?.(null, "The file could not be saved."); }
      }
    }
    return (
      <View style={{ flex: 1, backgroundColor: t.card }}>
        <WV ref={web} source={source} originWhitelist={["*"]} onMessage={onMessage} javaScriptEnabled allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} style={{ flex: 1, backgroundColor: "transparent" }} scrollEnabled={false} bounces={false} />
      </View>
    );
  });
void logicalSize; void pixelSize;
