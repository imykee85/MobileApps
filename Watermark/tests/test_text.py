"""Changing captions on a moving picture. Usage: python tests/test_text.py"""
import subprocess
import sys
import tempfile
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import engine
import textfinder

W, H, N = 640, 360, 75
LINES = [(5, 30, ["Welcome back", "to my channel"]), (30, 55, ["Today we cook"]), (62, 75, ["Subscribe now"])]


def scene(i, rng=np.random.default_rng(2), cache={}):
    if not cache:
        big = np.zeros((H, W + 400, 3), np.float32)
        for s in (6, 20, 64):
            big += cv2.resize(rng.uniform(0, 75, (H // s + 1, (W + 400) // s + 1, 3)).astype(np.float32),
                              (W + 400, H), interpolation=cv2.INTER_CUBIC)
        cache[0] = np.clip(big, 0, 255).astype(np.uint8)
    return cache[0][:, i * 3:i * 3 + W].copy()


def caption(img, i):
    for a, b, lines in LINES:
        if a <= i < b:
            for n, line in enumerate(lines):
                (w, _), _ = cv2.getTextSize(line, cv2.FONT_HERSHEY_DUPLEX, 1.0, 2)
                at = ((W - w) // 2, 290 + 38 * n)
                cv2.putText(img, line, at, cv2.FONT_HERSHEY_DUPLEX, 1.0, (0, 0, 0), 7, cv2.LINE_AA)
                cv2.putText(img, line, at, cv2.FONT_HERSHEY_DUPLEX, 1.0, (255, 255, 255), 2, cv2.LINE_AA)
    return img


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as d:
        src, out = Path(d) / "in.mkv", Path(d) / "out.mkv"
        p = subprocess.Popen([engine.ffmpeg_exe(), "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}",
                              "-r", "25", "-i", "-", "-c:v", "ffv1", "-pix_fmt", "yuv444p", str(src)], stdin=subprocess.PIPE)
        for i in range(N):
            p.stdin.write(caption(scene(i), i).tobytes())
        p.stdin.close()
        assert p.wait() == 0
        engine.remove(src, out, [dict(x=0, y=0, w=1, h=1, kind="text")], output="lossless")
        info = engine.probe(out)
        layout = engine.Layout(info)
        before, after, left, count = [], [], [], 0
        for i, (a, b) in enumerate(zip(engine.decode(src, info), engine.decode(out, info))):
            count += 1
            truth = cv2.cvtColor(scene(i), cv2.COLOR_BGR2YUV)[..., 0] * (219 / 255) + 16
            hit = np.abs(a[0] - truth) > 20
            if hit.any():
                before.append(np.abs(a[0] - truth)[hit].mean())
                after.append(np.abs(b[0] - truth)[hit].mean())
                # Share of the lettering's shape still in the picture: 1 untouched, 0 gone.
                text = (a[0] - truth)[240:345]
                left.append(((b[0] - truth)[240:345] * text).sum() / (text * text).sum())
        print(f"captions: error under the text {np.mean(before):.1f} -> {np.mean(after):.1f}, "
              f"worst frame {np.max(after):.1f}, most lettering left in a frame: {np.max(left):.0%}")
        blank = [np.full((H, W), 90, np.uint8)] + [np.full((H, W), 128, np.uint8)] * 2
        assert textfinder.detect(blank, layout) == [], "text seen in an empty picture"
        assert count == N and np.mean(after) < 12 and np.max(np.abs(left)) < 0.1
        print("all good")
