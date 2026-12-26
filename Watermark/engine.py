"""Watermark removal engine.

Frames are decoded in the video's own pixel format and only the pixels under the
mark are rewritten, so the rest of the picture reaches the encoder unchanged.

Each marked pixel is rebuilt from, in order of preference:
  1. real picture from nearby frames, where motion shows what is behind the mark
  2. the previous cleaned frame, which keeps the fill steady
  3. inpainting from the surrounding pixels
"""
import os
import re
import shutil
import subprocess
import tempfile
import threading
from collections import deque
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from fractions import Fraction

import cv2
import numpy as np

import textfinder

FLOW_SIZE = 320      # longest side used for motion estimation
INPAINT_SIZE = 480   # longest side used for inpainting
MAX_ERROR = 9        # luma difference (0-255) around a pixel above which a match is rejected

# pixel format -> (horizontal chroma shift, vertical chroma shift, bits)
FORMATS = {
    f"yuv{p}{name}{suffix}": (sx, sy, bits)
    for name, sx, sy in (("420p", 1, 1), ("422p", 1, 0), ("444p", 0, 0))
    for p, suffix, bits in (("", "", 8), ("j", "", 8), ("", "10le", 10))
}


# Ctrl+C in the terminal must reach the app only, not the ffmpeg it is feeding.
APART = dict(creationflags=getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)) if os.name == "nt" \
    else dict(start_new_session=True)


class Cancelled(Exception):
    pass


def ffmpeg_exe():
    found = shutil.which("ffmpeg")
    if found:
        return found
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


@dataclass
class Info:
    width: int
    height: int
    fps: Fraction
    duration: float
    pix_fmt: str
    color: dict
    sar: str
    audio: str
    offset: float   # seconds the picture starts after the file does


def probe(path):
    log = subprocess.run([ffmpeg_exe(), "-hide_banner", "-i", str(path)],
                         stdin=subprocess.DEVNULL, capture_output=True).stderr.decode("utf8", "replace")
    video = re.search(r"Stream #0.*?: Video: (.*)", log)
    if not video:
        raise ValueError("This file has no video in it that can be read.")
    line = video.group(1)

    m = re.search(r"([\d.]+)(k?) fps", line) or re.search(r"([\d.]+)(k?) tbr", line)
    rate = float(m.group(1)) * (1000 if m.group(2) else 1) if m else 25.0
    rate = min(max(rate, 1), 240)
    fps = Fraction(rate).limit_denominator(100)
    for base in (24, 30, 60, 120):   # ffmpeg prints 23.98, 29.97, 59.94, 119.88
        if abs(rate - base / 1.001) < 0.006:
            fps = Fraction(base * 1000, 1001)

    d = re.search(r"Duration: (\d+):(\d+):([\d.]+)", log)
    duration = int(d[1]) * 3600 + int(d[2]) * 60 + float(d[3]) if d else 0.0

    # e.g. "yuv420p10le(tv, bt2020nc/bt2020/arib-std-b67, progressive)"
    p = re.search(r"\b(yuv\w+|nv\w+|p0\w+|rgb\w+|bgr\w+|gbr\w+|gray\w*|pal8)(?:\(([^)]*)\))?", line)
    source_fmt, tags = (p.group(1), p.group(2) or "") if p else ("yuv420p", "")
    pix_fmt = source_fmt
    if pix_fmt not in FORMATS:
        deep = re.search(r"(1[0246])(le|be)", pix_fmt)
        pix_fmt = "yuv444p" if re.match("rgb|bgr|gbr|pal|yuv4[14]", pix_fmt) else \
                  "yuv422p" if "422" in pix_fmt or "yuyv" in pix_fmt else "yuv420p"
        if deep:
            pix_fmt += "10le"
    color = {}
    parts = [t.strip() for t in tags.split(",")]
    if "pc" in parts or pix_fmt.startswith("yuvj"):
        color["color_range"] = "pc"
    elif "tv" in parts:
        color["color_range"] = "tv"
    if source_fmt.startswith("yuv"):
        known = re.compile(r"(bt|smpte|arib|iec|fcc)[\w-]*$")
        for part in parts:
            names = part.split("/")
            names = names * 3 if len(names) == 1 else names
            if len(names) == 3 and any(known.match(n) for n in names):
                for key, name in zip(("colorspace", "color_primaries", "color_trc"), names):
                    if known.match(name):
                        color[key] = name
    s = re.search(r"SAR (\d+):(\d+)", line)
    a = re.search(r"Stream #0.*?: Audio: (\w+)", log)
    first = subprocess.run([ffmpeg_exe(), "-hide_banner", "-i", str(path), "-map", "0:v:0", "-vf", "showinfo",
                            "-frames:v", "1", "-f", "null", "-"],
                           stdin=subprocess.DEVNULL, capture_output=True).stderr.decode("utf8", "replace")
    o = re.search(r"pts_time:\s*(-?[\d.]+)", first)
    # A decoded frame gives the size after any phone rotation is applied.
    h, w = frame_at(path, 0).shape[:2]
    return Info(w, h, fps, duration, pix_fmt, color,
                f"{s[1]}/{s[2]}" if s and s[1] != "0" else "1", a.group(1) if a else "",
                float(o[1]) if o else 0.0)


def frame_at(path, seconds):
    """One frame as BGR, for display."""
    for t in (seconds, max(0, seconds - 1), 0):
        out = subprocess.run(
            [ffmpeg_exe(), "-v", "error", "-ss", f"{t:.3f}", "-i", str(path), "-map", "0:v:0",
             "-frames:v", "1", "-f", "image2pipe", "-c:v", "bmp", "-"],
            stdin=subprocess.DEVNULL, capture_output=True).stdout
        if out:
            return cv2.imdecode(np.frombuffer(out, np.uint8), cv2.IMREAD_COLOR)
    raise ValueError("Could not read a picture from this video.")


# --- native frames -----------------------------------------------------------

class Layout:
    """Where the Y, U and V planes sit in a raw frame."""

    def __init__(self, info):
        self.w, self.h = info.width, info.height
        self.sx, self.sy, bits = FORMATS[info.pix_fmt]
        self.dtype = np.dtype("<u2") if bits > 8 else np.dtype("u1")
        self.peak = (1 << bits) - 1
        self.scale = float(1 << (bits - 8))
        self.cw, self.ch = -(-self.w >> self.sx), -(-self.h >> self.sy)
        self.size = (self.w * self.h + 2 * self.cw * self.ch) * self.dtype.itemsize

    def planes(self, buf):
        a = np.frombuffer(buf, self.dtype)
        n, c = self.w * self.h, self.cw * self.ch
        return (a[:n].reshape(self.h, self.w), a[n:n + c].reshape(self.ch, self.cw),
                a[n + c:].reshape(self.ch, self.cw))

    def chroma_box(self, box):
        x0, y0, x1, y1 = box
        return x0 >> self.sx, y0 >> self.sy, -(-x1 >> self.sx), -(-y1 >> self.sy)

    def read(self, planes, box):
        """Crop as float YUV 4:4:4 on a 0-255 scale."""
        x0, y0, x1, y1 = box
        cx0, cy0, cx1, cy1 = self.chroma_box(box)
        out = [planes[0][y0:y1, x0:x1].astype(np.float32)]
        for p in planes[1:]:
            c = p[cy0:cy1, cx0:cx1].astype(np.float32)
            if self.sx or self.sy:
                c = cv2.resize(c, ((cx1 - cx0) << self.sx, (cy1 - cy0) << self.sy),
                               interpolation=cv2.INTER_LINEAR)[:y1 - y0, :x1 - x0]
            out.append(c)
        return np.dstack(out) / self.scale

    def write(self, planes, box, yuv, alpha):
        """Blend a crop back; pixels where alpha is 0 are not modified."""
        x0, y0, x1, y1 = box
        cx0, cy0, cx1, cy1 = self.chroma_box(box)
        self._blend(planes[0][y0:y1, x0:x1], yuv[..., 0], alpha)
        size = (cx1 - cx0, cy1 - cy0)
        pad = ((0, (size[1] << self.sy) - (y1 - y0)), (0, (size[0] << self.sx) - (x1 - x0)))
        small = lambda a: cv2.resize(np.pad(a, pad, mode="edge"), size, interpolation=cv2.INTER_AREA)
        chroma_alpha = small(alpha)
        for i in (1, 2):
            self._blend(planes[i][cy0:cy1, cx0:cx1], small(yuv[..., i]), chroma_alpha)

    def _blend(self, dst, src, alpha):
        on = alpha > 0
        a = alpha[on]
        mixed = dst[on] * (1 - a) + src[on] * self.scale * a
        dst[on] = np.clip(np.rint(mixed), 0, self.peak).astype(self.dtype)


def decode(path, info, start=0.0, length=None, every=1):
    """Raw frames; with `every`, only each n-th one."""
    layout = Layout(info)
    cmd = [ffmpeg_exe(), "-v", "error"]
    if start:
        cmd += ["-ss", f"{start:.3f}"]
    cmd += ["-i", str(path)]
    if length:
        cmd += ["-t", f"{length:.3f}"]
    cmd += ["-map", "0:v:0",
            # Counting from the first picture stops frames being doubled or dropped.
            "-vf", f"setpts=PTS-STARTPTS,fps={info.fps}" + (f",select=not(mod(n\\,{every}))" if every > 1 else ""),
            "-fps_mode", "passthrough", "-pix_fmt", info.pix_fmt, "-f", "rawvideo", "-"]
    proc = subprocess.Popen(cmd, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                            stderr=subprocess.DEVNULL, bufsize=layout.size, **APART)
    try:
        while True:
            buf = bytearray(layout.size)
            if proc.stdout.readinto(buf) < layout.size:
                break
            yield layout.planes(buf)
    finally:
        proc.kill()
        proc.stdout.close()
        proc.wait()


# --- finding the mark ---------------------------------------------------------

def find_mark(samples, region, enough=8, margin=0.05):
    """Mask of the mark inside `region` of the sampled luma crops.

    The mark stays put while the video moves, so its edges are the ones that
    survive a median over time. Returns the whole region when unsure.
    """
    x0, y0, x1, y1 = region
    full = np.zeros(samples[0].shape, np.uint8)
    full[y0:y1, x0:x1] = 255
    if len(samples) < enough:
        return full
    gx = np.median([cv2.Sobel(s, cv2.CV_32F, 1, 0) for s in samples], axis=0)
    gy = np.median([cv2.Sobel(s, cv2.CV_32F, 0, 1) for s in samples], axis=0)
    edges = np.hypot(gx, gy)[y0:y1, x0:x1]
    top = np.percentile(edges, 99)
    if top < 12:
        return full
    strong = (edges > max(8, top * 0.12)).astype(np.uint8)
    h, w = strong.shape
    k = max(3, round(min(h, w) * 0.08)) | 1
    pad = k + 1
    ell = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
    strong = cv2.morphologyEx(cv2.copyMakeBorder(strong, *[pad] * 4, cv2.BORDER_CONSTANT),
                              cv2.MORPH_CLOSE, ell(k))
    outlines, _ = cv2.findContours(strong, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    outlines = [c for c in outlines if len(c) > 6]
    if not outlines:
        return full
    solid = np.zeros_like(strong)
    cv2.drawContours(solid, outlines, -1, 255, -1)
    grow = max(5, round(min(h, w) * margin)) | 1     # covers soft edges and glow
    solid = cv2.dilate(solid, ell(grow))[pad:-pad, pad:-pad]
    if solid.mean() / 255 < 0.02:
        return full
    out = np.zeros_like(full)
    out[y0:y1, x0:x1] = solid
    return out


# --- rebuilding ----------------------------------------------------------------

def inpaint(yuv, mask):
    h, w = mask.shape
    s = min(1.0, INPAINT_SIZE / max(h, w))
    size = (max(1, round(w * s)), max(1, round(h * s)))
    small = cv2.resize(yuv, size, interpolation=cv2.INTER_AREA)
    m = (cv2.resize(mask, size, interpolation=cv2.INTER_AREA) > 0).astype(np.uint8) * 255
    small = np.clip(small, 0, 255).astype(np.uint8)
    filled = cv2.inpaint(small, m, 4, cv2.INPAINT_TELEA)
    return cv2.resize(filled, (w, h), interpolation=cv2.INTER_LINEAR).astype(np.float32)


def fit_motion(a, b, usable, scale):
    """Affine taking points of `a` to `b` in full-size pixels, or None."""
    flow = flow_engine().calc(a, b, None)
    ys, xs = np.nonzero(usable)
    if len(xs) < 60:
        return None
    step = max(1, len(xs) // 1500)
    xs, ys = xs[::step], ys[::step]
    src = np.stack([xs, ys], 1).astype(np.float32)
    m, inliers = cv2.estimateAffine2D(src, src + flow[ys, xs], method=cv2.RANSAC,
                                      ransacReprojThreshold=0.7)
    if m is None or inliers.mean() < 0.3 or not 0.5 < np.linalg.det(m[:, :2]) < 2:
        return None
    out = np.eye(3)
    out[:2] = m
    out[:2, 2] /= scale
    return out


MATCHERS = ThreadPoolExecutor(min(6, os.cpu_count() or 1))
LOCAL = threading.local()


def flow_engine():
    """Flow engines keep state, so each thread has its own."""
    if not hasattr(LOCAL, "flow"):
        LOCAL.flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST)
    return LOCAL.flow


def spread(values, known, sigmas=(3, 10, 40)):
    """Carry known values into unknown areas, trusting the nearest ones most."""
    total = weight = 0
    trust = 1.0
    for sigma in sigmas:
        # Two box blurs: close to a Gaussian, and as fast for wide ones.
        box = (2 * sigma + 1, 2 * sigma + 1)
        soft = lambda a: cv2.blur(cv2.blur(a, box), box)
        w = soft(known) * trust
        v = soft(values * (known if values.ndim == 2 else known[..., None])) * trust
        total, weight = total + v, weight + w
        trust *= 0.03
    weight = np.maximum(weight, 1e-9)
    return total / (weight if values.ndim == 2 else weight[..., None])


class Patch:
    """One box on the video, with enough surroundings to track the motion."""

    def __init__(self, rect, start, end, layout, mask=None):
        W, H = layout.w, layout.h
        x0, y0, x1, y1 = rect
        margin = max(48, min(max(x1 - x0, y1 - y0), max(W, H) // 4))
        # Even origin keeps the chroma planes aligned.
        cx0, cy0 = max(0, x0 - margin) & ~1, max(0, y0 - margin) & ~1
        self.crop = (cx0, cy0, min(W, x1 + margin), min(H, y1 + margin))
        self.region = (x0 - cx0, y0 - cy0, x1 - cx0, y1 - cy0)
        self.start, self.end = start, end
        self.layout = layout
        self.shape = (self.crop[3] - cy0, self.crop[2] - cx0)
        self.region_mask = mask      # None means the whole region
        self.ready = False
        self.previous = None

    def wake(self):
        """Build the working arrays; done late because a video can hold hundreds of captions."""
        self.ready = True
        x0, y0, x1, y1 = self.region
        mask = np.zeros(self.shape, np.uint8)
        mask[y0:y1, x0:x1] = 255 if self.region_mask is None else self.region_mask
        self.mask = mask
        reach = max(9, min(y1 - y0, x1 - x0) // 4, min(mask.shape) // 12) | 1
        near = cv2.dilate(mask, np.ones((reach, reach), np.uint8))
        self.ring = (near > 0) & (mask == 0)
        soft = cv2.GaussianBlur(cv2.dilate(mask, np.ones((3, 3), np.uint8)), (5, 5), 0)
        self.alpha = np.where(mask > 0, 1.0, soft / 255.0).astype(np.float32)
        # Bound the soft edge so nothing beyond it is ever written.
        self.alpha[self.alpha < 0.02] = 0
        self.work = self.alpha > 0
        h, w = mask.shape
        self.scale = min(1.0, FLOW_SIZE / max(h, w))
        self.small_size = (round(w * self.scale), round(h * self.scale))
        sw, sh = self.small_size
        gx, gy = np.meshgrid(np.arange(sw, dtype=np.float32), np.arange(sh, dtype=np.float32))
        self.small_grid = np.dstack([gx, gy])
        # Only this part of the crop is ever rebuilt or compared.
        ys, xs = np.nonzero(self.ring | self.work)
        self.view = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
        x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        gx, gy = np.meshgrid(np.arange(x0, x1, dtype=np.float32), np.arange(y0, y1, dtype=np.float32))
        self.grid = np.dstack([gx, gy])
        # Centres of full-size pixels in the small picture.
        self.to_small = ((self.grid + 0.5) * np.float32([sw / w, sh / h]) - 0.5).astype(np.float32)

    def small(self, img):
        return cv2.resize(img, self.small_size, interpolation=cv2.INTER_AREA)

    def active(self, t):
        return self.start <= t <= self.end

    def prepare(self, planes, t, marked):
        """What later frames need to know about this one.

        `marked` covers every mark on the frame, so one mark is never rebuilt
        out of another.
        """
        x0, y0, x1, y1 = self.crop
        yuv = self.layout.read(planes, self.crop)
        dirty = marked[y0:y1, x0:x1] > 0
        base = yuv
        if dirty.any():
            base = yuv.copy()
            base[dirty] = inpaint(yuv, dirty.astype(np.uint8) * 255)[dirty]
        clean = (~dirty).astype(np.uint8)
        return dict(yuv=yuv, active=self.active(t), base=base, clean=clean,
                    luma=np.clip(self.small(base[..., 0]), 0, 255).astype(np.uint8),
                    small_clean=cv2.resize(clean, self.small_size, interpolation=cv2.INTER_NEAREST),
                    step=None)

    def link(self, before, after):
        """Motion from one frame to the next."""
        after["step"] = fit_motion(before["luma"], after["luma"],
                                   (before["small_clean"] & after["small_clean"]) > 0, self.scale)

    def warp(self, img, m, nearest=False):
        h, w = self.mask.shape
        return cv2.warpAffine(img, m[:2], (w, h), borderMode=cv2.BORDER_CONSTANT, borderValue=0,
                              flags=(cv2.INTER_NEAREST if nearest else cv2.INTER_CUBIC) | cv2.WARP_INVERSE_MAP)

    def candidate(self, now, other, m):
        """`other` lined up with `now`: (error per pixel, picture), for self.view.

        `m` is only the starting point: things in front and behind move
        differently, so the motion is refined locally around the mark.
        """
        s = self.scale
        to_small = np.diag([s, s, 1.0])
        ms = to_small @ m @ np.linalg.inv(to_small)
        flags = cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP
        luma = cv2.warpAffine(other["luma"], ms[:2], self.small_size, flags=flags)
        ok = cv2.warpAffine(other["small_clean"], ms[:2], self.small_size,
                            flags=cv2.INTER_NEAREST | cv2.WARP_INVERSE_MAP)
        known = (ok & now["small_clean"]).astype(np.float32)
        if known.sum() < 60:
            return None
        flow = spread(flow_engine().calc(now["luma"], luma, None), known).astype(np.float32)

        # How well the surroundings of each pixel agree once aligned.
        at = self.small_grid + flow
        lined_up = cv2.remap(luma, at, None, cv2.INTER_LINEAR).astype(np.float32)
        known *= cv2.remap(ok, at, None, cv2.INTER_NEAREST)
        diff = now["luma"].astype(np.float32) - lined_up
        diff -= np.median(diff[known > 0]) if (known > 0).any() else 0
        error = spread(np.abs(diff), known).astype(np.float32)
        error = cv2.remap(error, self.to_small, None, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)

        full = self.grid + cv2.remap(flow, self.to_small, None, cv2.INTER_LINEAR,
                                     borderMode=cv2.BORDER_REPLICATE) / s
        full = (full @ m[:2, :2].T + m[:2, 2]).astype(np.float32)
        usable = cv2.remap(other["clean"], full, None, cv2.INTER_NEAREST) > 0
        if not (usable & self.work[self.view]).any():
            return None
        picture = cv2.remap(other["yuv"], full, None, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        ring = self.ring[self.view] & (now["clean"][self.view] > 0) & usable & (error < MAX_ERROR)
        if ring.sum() < 30:
            return None
        picture += np.median(now["yuv"][self.view][ring] - picture[ring], axis=0)
        return np.where(usable & (error < MAX_ERROR), error, np.inf), picture

    def clean(self, planes, items, i, offsets):
        """Rebuild frame `i` of the window `items` and write it into `planes`."""
        now = items[i]
        if not now["active"]:
            self.previous = now["base"]
            return
        # Chain the per-frame motion outwards from this frame.
        maps = {}
        for sign in (1, -1):
            m = np.eye(3)
            for k in range(1, offsets[-1] + 1):
                j = i + sign * k
                if not 0 <= j < len(items) or items[j] is None:
                    break
                step = items[j if sign > 0 else j + 1]["step"]
                if step is None:         # a cut, or motion that could not be read
                    break
                m = (step if sign > 0 else np.linalg.inv(step)) @ m
                if k in offsets:
                    maps[j] = m
        total = weight = 0
        for c in MATCHERS.map(lambda jm: self.candidate(now, items[jm[0]], jm[1]), maps.items()):
            if c:
                error, picture = c
                w = (1 / (error + 0.5) ** 4).astype(np.float32)   # the best match dominates
                total, weight = total + picture * w[..., None], weight + w

        out = now["yuv"].copy()
        todo = self.work.copy()
        found = not np.isscalar(weight)
        if found:
            take = self.work[self.view] & (weight > 0)
            out[self.view][take] = total[take] / weight[take][:, None]
            todo[self.view] &= ~take
        if todo.any():
            fill = now["base"]
            step = now["step"]
            if self.previous is not None and step is not None:
                back = np.linalg.inv(step)
                last = self.warp(self.previous, back)
                inside = self.warp(np.ones(self.mask.shape, np.uint8), back, nearest=True) > 0
                ring = self.ring & inside & (now["clean"] > 0)
                if ring.any():
                    d = now["yuv"][ring] - last[ring]
                    if np.abs(d[:, 0]).mean() < MAX_ERROR:
                        steady = 0.9 * (last + np.median(d, axis=0)) + 0.1 * fill
                        fill = np.where(inside[..., None], steady, fill)
            out[todo] = fill[todo]
            if found:   # hide the seam between real and filled picture
                soft = cv2.GaussianBlur(todo.astype(np.float32), (7, 7), 0)[..., None]
                mixed = out * (1 - soft) + fill * soft
                out[self.work] = mixed[self.work]
        out = np.clip(out, 0, 255).astype(np.float32)
        self.layout.write(planes, self.crop, out, self.alpha)
        self.previous = now["base"].copy()
        self.previous[self.work] = out[self.work]


def mark_mask(path, info, patch, check):
    """Mask of a mark that stays the same: sampled over the time it is there."""
    layout = patch.layout
    end = min(patch.end, info.duration or patch.start + 10)

    def sample(t):
        check()
        for planes in decode(path, info, float(t), 1.5 / float(info.fps)):
            return layout.read(planes, patch.crop)[..., 0]

    with ThreadPoolExecutor(4) as pool:
        samples = list(pool.map(sample, np.linspace(patch.start, max(patch.start, end - 0.1), 30)))
    samples = [s for s in samples if s is not None]
    if not samples:
        return None
    x0, y0, x1, y1 = patch.region
    return find_mark(samples, patch.region)[y0:y1, x0:x1]


def make_patches(path, info, layout, boxes, start, length, check, progress):
    """Turn the boxes drawn by the user into patches."""
    W, H = info.width, info.height
    fps = float(info.fps)
    patches, areas = [], []
    for box in boxes:
        x, y, w, h = (min(max(float(box[k]), 0), 1) for k in "xywh")
        rect = (int(x * W), int(y * H), min(W, round((x + w) * W)), min(H, round((y + h) * H)))
        if rect[2] - rect[0] < 4 or rect[3] - rect[1] < 4:
            raise ValueError("A box is too small.")
        first = float(box.get("start") or 0)
        last = float(box["end"]) if box.get("end") not in (None, "") else float("inf")
        if box.get("kind") == "text":
            areas.append((rect, first, last, bool(box.get("whole"))))
            continue
        patch = Patch(rect, first, last, layout)
        if not box.get("whole"):
            patch.region_mask = mark_mask(path, info, patch, check)
        patches.append(patch)

    if areas:
        every = max(1, round(fps / 5))     # look for text five times a second
        gap = every / fps
        seconds = length or max(gap, info.duration - start)

        def frames(first, last):
            for n, planes in enumerate(decode(path, info, start, length, every)):
                check()
                t = start + n * gap
                progress(min(1, n * gap / seconds))
                if t > last + gap:
                    break
                if t >= first - gap:
                    yield t, planes

        # Areas with the same times share one pass over the video.
        groups = {}
        for rect, first, last, whole in areas:
            groups.setdefault((first, last, whole), []).append(rect)
        for (first, last, whole), rects in groups.items():
            for rect, a, b, samples in textfinder.find(frames(first, last), layout, rects, gap):
                mask = None
                if samples and not whole:
                    size = (0, 0, rect[2] - rect[0], rect[3] - rect[1])
                    mask = find_mark(samples, size, enough=3, margin=0.12)
                a, b = max(a, first), min(b, last)
                if b >= a:
                    patches.append(Patch(rect, a, b, layout, mask))
        if not patches:
            raise ValueError("No text was found there.")
    return patches


FORMATS_OUT = {"mp4": ".mp4", "prores": ".mov", "lossless": ".mkv"}


def encoder(src, dst, info, output, preview, start, length):
    cmd = [ffmpeg_exe(), "-v", "error", "-y"]
    if not start and info.offset:
        cmd += ["-itsoffset", f"{info.offset:.6f}"]     # keeps sound in sync
    cmd += ["-f", "rawvideo", "-pix_fmt", info.pix_fmt,
           "-s", f"{info.width}x{info.height}", "-r", str(info.fps), "-i", "-"]
    if start:
        cmd += ["-ss", f"{start:.3f}"]
    if length:
        cmd += ["-t", f"{length:.3f}"]
    cmd += ["-i", str(src), "-map", "0:v", "-map", "1:a?"]
    vf = f"setsar={info.sar}"
    odd = info.width % 2 or info.height % 2
    if preview:
        cmd += ["-vf", vf + ",scale=trunc(iw/2)*2:trunc(ih/2)*2", "-c:v", "libx264", "-preset", "veryfast",
                "-crf", "16", "-pix_fmt", "yuv420p", "-c:a", "aac"]
    elif output == "prores":
        cmd += ["-vf", vf, "-c:v", "prores_ks", "-profile:v", "3", "-vendor", "apl0",
                "-pix_fmt", "yuv422p10le", "-c:a", "pcm_s24le"]
    elif output == "lossless":
        cmd += ["-vf", vf, "-c:v", "ffv1", "-level", "3", "-g", "1", "-pix_fmt", info.pix_fmt, "-c:a", "copy"]
    else:
        # x264 cannot store odd sizes with subsampled chroma: pad by one pixel, never rescale.
        cmd += ["-vf", vf + (",pad=ceil(iw/2)*2:ceil(ih/2)*2" if odd else ""), "-c:v", "libx264",
                "-preset", "slow", "-crf", "12", "-pix_fmt", info.pix_fmt]
        cmd += ["-c:a", "copy"] if info.audio in ("aac", "mp3", "ac3", "eac3") else ["-c:a", "aac", "-b:a", "320k"]
    for key, value in info.color.items():
        cmd += [f"-{key}", value]
    if str(dst).endswith((".mp4", ".mov")):
        cmd += ["-movflags", "+faststart"]
    return cmd + [str(dst)]


def remove(src, dst, boxes, output="mp4", start=0.0, length=None, preview=False,
           progress=lambda f: None, cancelled=lambda: False):
    def check():
        if cancelled():
            raise Cancelled()

    info = probe(src)
    layout = Layout(info)
    if not boxes:
        raise ValueError("Draw a box around the watermark or text first.")
    share = 0.3 if any(b.get("kind") == "text" for b in boxes) else 0.0
    waiting = make_patches(src, info, layout, boxes, start, length, check, lambda f: progress(f * share))
    waiting.sort(key=lambda p: p.start, reverse=True)
    live = []

    fps = float(info.fps)
    reach = max(4, min(30, round(fps)))
    offsets = sorted({max(1, round(reach * f)) for f in (0.1, 0.2, 0.35, 0.5, 0.75, 1)})
    total = max(1, (length or max(0, info.duration - start)) * fps)

    with tempfile.TemporaryFile() as log:
        enc = subprocess.Popen(encoder(src, dst, info, output, preview, start, length),
                               stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=log, **APART)
        source = decode(src, info, start, length)
        window = deque()     # (planes, {patch: prepared crop})
        at = count = done = 0
        ended = False
        try:
            while True:
                while not ended and len(window) - at <= reach:
                    planes = next(source, None)
                    if planes is None:
                        ended = True
                        break
                    t = start + count / fps
                    # A patch is needed a little before and after its own time.
                    while waiting and waiting[-1].start <= t + (reach + 1) / fps:
                        live.append(waiting.pop())
                        live[-1].wake()
                    live = [p for p in live if p.end >= t - (reach + 1) / fps]
                    marked = np.zeros((layout.h, layout.w), np.uint8)
                    for p in live:
                        if p.active(t):
                            x0, y0, x1, y1 = p.crop
                            marked[y0:y1, x0:x1] |= p.work.view(np.uint8)
                    crops = {p: p.prepare(planes, t, marked) for p in live}
                    for p, crop in crops.items():
                        if window and p in window[-1][1]:
                            p.link(window[-1][1][p], crop)
                    window.append((planes, crops))
                    count += 1
                if at >= len(window):
                    break
                check()
                planes = window[at][0]
                for p in window[at][1]:
                    p.clean(planes, [w[1].get(p) for w in window], at, offsets)
                for plane in planes:
                    enc.stdin.write(plane.tobytes())
                window[at] = (None, window[at][1])    # free the full frame
                at += 1
                if at > reach:
                    window.popleft()
                    at -= 1
                done += 1
                progress(min(0.99, share + (1 - share) * done / total))
            if not done:
                raise ValueError("No pictures could be read from this video.")
            enc.stdin.close()
            code = enc.wait()
        except BrokenPipeError:
            code = enc.wait() or 1
        except BaseException:
            enc.kill()
            enc.wait()
            raise
        finally:
            source.close()
        if code:
            log.seek(0)
            raise RuntimeError("Saving the video failed: " + log.read().decode("utf8", "replace")[-400:])
    progress(1.0)
    return done
