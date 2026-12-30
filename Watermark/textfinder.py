"""Finds text in a video and how long each piece of it stays in place."""
import logging

import cv2
import numpy as np

DETECT_SIZE = 960   # longest side given to the detector
MIN_SCORE = 0.55
_detector = None


def detector():
    global _detector
    if _detector is None:
        from rapidocr import RapidOCR   # the model comes with the package
        _detector = RapidOCR(params={"Global.log_level": "critical", "Global.text_score": 0.3})
        logging.getLogger("RapidOCR").setLevel(logging.CRITICAL)
        # Only the detection step: the full reader reports the whole picture
        # as text when it finds none.
        _detector = _detector._load_det_model()
        _detector.limit_side_len = 32     # do not enlarge: it finds less that way
    return _detector


def detect(planes, layout, areas=None):
    """Padded boxes (x0, y0, x1, y1) around each line of text in a frame.

    Only the part of the frame holding `areas` is looked at, so small text is
    seen in more detail when the area is small.
    """
    left, top, right, bottom = 0, 0, layout.w, layout.h
    if areas:
        spare = 32
        left = max(0, min(a[0] for a in areas) - spare) & ~1
        top = max(0, min(a[1] for a in areas) - spare) & ~1
        right = min(layout.w, max(a[2] for a in areas) + spare)
        bottom = min(layout.h, max(a[3] for a in areas) + spare)
    s = min(1.0, DETECT_SIZE / max(right - left, bottom - top))
    size = (max(32, round((right - left) * s)), max(32, round((bottom - top) * s)))
    zoom = np.array([size[0] / (right - left), size[1] / (bottom - top)])
    parts = [planes[0][top:bottom, left:right]]
    x0, y0, x1, y1 = layout.chroma_box((left, top, right, bottom))
    parts += [p[y0:y1, x0:x1] for p in planes[1:]]
    yuv = np.dstack([cv2.resize(p, size, interpolation=cv2.INTER_AREA) / layout.scale for p in parts])
    bgr = cv2.cvtColor(np.clip(yuv, 0, 255).astype(np.uint8), cv2.COLOR_YUV2BGR)
    found = detector()(bgr)
    if found.boxes is None:
        return []
    out = []
    for quad, score in zip(found.boxes, found.scores):
        if score < MIN_SCORE:
            continue
        (x0, y0), (x1, y1) = np.min(quad, 0) / zoom + (left, top), np.max(quad, 0) / zoom + (left, top)
        pad = max(4, 0.22 * min(x1 - x0, y1 - y0))    # outlines and shadows
        box = (max(0, int(x0 - pad)), max(0, int(y0 - pad)),
               min(layout.w, int(np.ceil(x1 + pad))), min(layout.h, int(np.ceil(y1 + pad))))
        w, h = box[2] - box[0], box[3] - box[1]
        if w >= 6 and h >= 6 and w * h < 0.6 * layout.w * layout.h:
            out.append(box)
    return out


def overlap(a, b):
    w, h = min(a[2], b[2]) - max(a[0], b[0]), min(a[3], b[3]) - max(a[1], b[1])
    if w <= 0 or h <= 0:
        return 0.0
    area = lambda r: (r[2] - r[0]) * (r[3] - r[1])
    return w * h / (area(a) + area(b) - w * h)


def edges(luma):
    f = luma.astype(np.float32)
    return np.stack([cv2.Sobel(f, cv2.CV_32F, 1, 0), cv2.Sobel(f, cv2.CV_32F, 0, 1)])


def same_text(a, b):
    a, b = edges(a), edges(b)
    return (a * b).sum() / (np.sqrt((a * a).sum() * (b * b).sum()) + 1e-6) > 0.6


class Piece:
    """One line of text that stays in one place."""

    def __init__(self, box, t, luma):
        self.box, self.first, self.last = box, t, t
        self.samples = [self.cut(luma)]
        self.latest = self.samples[0]

    def cut(self, luma):
        x0, y0, x1, y1 = self.box
        return luma[y0:y1, x0:x1].copy()

    def matches(self, box, luma):
        slack = max(4, 0.2 * (self.box[3] - self.box[1]))
        return max(abs(p - q) for p, q in zip(self.box, box)) <= slack and same_text(self.latest, self.cut(luma))

    def extend(self, t, luma):
        self.last = t
        self.latest = self.cut(luma)
        self.samples.append(self.latest)
        if len(self.samples) > 40:
            self.samples = self.samples[::2]


def find(frames, layout, areas, gap):
    """Yields (box, first second, last second, samples) for each piece of text.

    `frames` gives (seconds, planes) every `gap` seconds; only text centred in
    one of `areas` counts. Samples are None where the text was changing or moving.
    """
    live = []
    for t, planes in frames:
        luma = planes[0] if layout.scale == 1 else (planes[0] / layout.scale).astype(np.uint8)
        kept = []
        for box in detect(planes, layout, areas):
            cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
            if not any(a[0] <= cx <= a[2] and a[1] <= cy <= a[3] for a in areas):
                continue
            near = max(live, key=lambda p: overlap(p.box, box), default=None)
            if near and near.matches(box, luma):
                near.extend(t, luma)
                continue
            if near and overlap(near.box, box) > 0.1:
                # Changed between two looks: cover both places in the meantime.
                a = near.box
                yield ((min(a[0], box[0]), min(a[1], box[1]), max(a[2], box[2]), max(a[3], box[3])),
                       near.last, t, None)
            kept.append(Piece(box, t, luma))
        for p in live:
            if t - p.last > 2.5 * gap:
                yield p.box, p.first - gap, p.last + gap, p.samples
            else:
                kept.append(p)
        live = kept
    for p in live:
        yield p.box, p.first - gap, p.last + gap, p.samples
