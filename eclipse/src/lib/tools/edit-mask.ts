// Retouch selection: shapes drawn on the picture (brush strokes and lasso loops, in 0..1 of the picture) are turned into a small mask PNG.
// The web keeps the selection on a canvas; here it is rasterized by hand and written as a 1-bit palette PNG (blue = selected, transparent = not),
// which the server reads exactly like the web's mask picture.
export type Pt = { x: number; y: number };
export type Shape = { kind: "brush"; pts: Pt[]; size: number } | { kind: "lasso"; pts: Pt[] };

export function rasterize(shapes: Shape[], w: number, h: number, aspect: number): Uint8Array {
  const a = new Uint8Array(w * h);
  const stamp = (cx: number, cy: number, r: number) => {
    const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(w - 1, Math.ceil(cx + r)), y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(h - 1, Math.ceil(cy + r));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) a[y * w + x] = 1;
  };
  for (const s of shapes) {
    if (s.kind === "brush") {
      const r = Math.max(1, (s.size * w) / 2);
      let prev: Pt | null = null;
      for (const p of s.pts) {
        const px = p.x * w, py = p.y * h;
        if (prev) { const qx = prev.x * w, qy = prev.y * h; const n = Math.max(1, Math.ceil(Math.hypot(px - qx, py - qy) / Math.max(1, r / 3))); for (let i = 1; i <= n; i++) stamp(qx + ((px - qx) * i) / n, qy + ((py - qy) * i) / n, r); } else stamp(px, py, r);
        prev = p;
      }
    } else if (s.pts.length > 2) {
      const pts = s.pts.map((p) => ({ x: p.x * w, y: p.y * h }));
      let minY = h, maxY = 0; for (const p of pts) { minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
      for (let y = Math.max(0, Math.floor(minY)); y <= Math.min(h - 1, Math.ceil(maxY)); y++) {
        const yy = y + 0.5; const xs: number[] = [];
        for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; if ((p.y <= yy && q.y > yy) || (q.y <= yy && p.y > yy)) xs.push(p.x + ((yy - p.y) / (q.y - p.y)) * (q.x - p.x)); }
        xs.sort((m, n) => m - n);
        for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.round(xs[k])); x < Math.min(w, Math.round(xs[k + 1])); x++) a[y * w + x] = 1;
      }
    }
  }
  void aspect;
  return a;
}

const crcTable = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc = (b: Uint8Array) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const u32 = (n: number) => new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
const chunk = (type: string, data: Uint8Array) => { const t = new Uint8Array([...type].map((c) => c.charCodeAt(0))); const body = new Uint8Array(t.length + data.length); body.set(t); body.set(data, 4); return [u32(data.length), body, u32(crc(body))]; };

/** A 1-bit palette PNG from a 0/1 mask: colour 0 transparent, colour 1 opaque blue. Uncompressed deflate blocks, so it needs no library. */
export function maskPng(a: Uint8Array, w: number, h: number): Uint8Array {
  const rowBytes = Math.ceil(w / 8);
  const raw = new Uint8Array((rowBytes + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a[y * w + x]) raw[y * (rowBytes + 1) + 1 + (x >> 3)] |= 0x80 >> (x & 7);
  const blocks: Uint8Array[] = [new Uint8Array([0x78, 0x01])];
  for (let i = 0; i < raw.length; i += 65535) { const part = raw.subarray(i, Math.min(raw.length, i + 65535)); const last = i + 65535 >= raw.length ? 1 : 0; blocks.push(new Uint8Array([last, part.length & 255, part.length >> 8, ~part.length & 255, (~part.length >> 8) & 255]), part); }
  let s1 = 1, s2 = 0; for (let i = 0; i < raw.length; i++) { s1 = (s1 + raw[i]) % 65521; s2 = (s2 + s1) % 65521; }
  blocks.push(u32(((s2 << 16) | s1) >>> 0));
  const idat = new Uint8Array(blocks.reduce((n, b) => n + b.length, 0)); let o = 0; for (const b of blocks) { idat.set(b, o); o += b.length; }
  const ihdr = new Uint8Array([...u32(w), ...u32(h), 1, 3, 0, 0, 0]);
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), ...chunk("IHDR", ihdr), ...chunk("PLTE", new Uint8Array([0, 0, 0, 59, 130, 246])), ...chunk("tRNS", new Uint8Array([0, 255])), ...chunk("IDAT", idat), ...chunk("IEND", new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((n, b) => n + b.length, 0)); o = 0; for (const b of parts) { out.set(b, o); o += b.length; }
  return out;
}
export function toBase64(b: Uint8Array): string {
  const k = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"; let s = "";
  for (let i = 0; i < b.length; i += 3) { const n = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0); s += k[(n >> 18) & 63] + k[(n >> 12) & 63] + (i + 1 < b.length ? k[(n >> 6) & 63] : "=") + (i + 2 < b.length ? k[n & 63] : "="); }
  return s;
}
