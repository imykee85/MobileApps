"""Runs the engine on generated clips. Usage: python tests/test_engine.py"""
import subprocess
import sys
import tempfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import engine

W, H, N = 640, 360, 75
BOX = dict(x=0.68, y=0.76, w=0.29, h=0.19)


def make(folder, name, speed, pix_fmt="yuv420p", ext=".mkv"):
    """A textured scene drifting at `speed` px/frame, with and without a mark."""
    rng = np.random.default_rng(1)
    big = np.zeros((H + 60, W + 600, 3), np.float32)
    for s in (4, 16, 64):
        big += cv2.resize(rng.uniform(0, 85, (big.shape[0] // s + 1, big.shape[1] // s + 1, 3)).astype(np.float32),
                          big.shape[1::-1], interpolation=cv2.INTER_CUBIC)
    logo = np.zeros((H, W), np.uint8)
    cv2.putText(logo, "OLDBRAND", (448, 316), cv2.FONT_HERSHEY_DUPLEX, 0.95, 190, 2, cv2.LINE_AA)
    logo = logo.astype(np.float32) / 255
    paths = []
    for marked in (False, True):
        path = Path(folder) / f"{name}_{marked}{ext}"
        p = subprocess.Popen([engine.ffmpeg_exe(), "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24",
                              "-s", f"{W}x{H}", "-r", "25", "-i", "-", "-f", "lavfi", "-i", "sine=440:d=3",
                              "-c:v", "ffv1", "-pix_fmt", pix_fmt, "-c:a", "aac", str(path)], stdin=subprocess.PIPE)
        for i in range(N):
            m = np.float32([[1, 0, -i * speed], [0, 1, -i * speed * 0.15]])
            f = cv2.warpAffine(big, m, (W, H))
            if marked:
                f = f * (1 - logo[..., None]) + 255 * logo[..., None]
            p.stdin.write(np.clip(f, 0, 255).astype(np.uint8).tobytes())
        p.stdin.close()
        assert p.wait() == 0
        paths.append(path)
    return paths


def frames(path):
    info = engine.probe(path)
    return info, list(engine.decode(path, info))


def check(folder, name, speed, max_error, **kw):
    truth, marked = make(folder, name, speed, **kw)
    out = Path(folder) / f"{name}_out.mkv"
    engine.remove(marked, out, [BOX], output="lossless")
    (_, t), (mi, m), (oi, o) = frames(truth), frames(marked), frames(out)
    assert len(o) == len(m) == N and (oi.width, oi.height, oi.fps, oi.pix_fmt) == (mi.width, mi.height, mi.fps, mi.pix_fmt)
    assert abs(oi.offset - mi.offset) < 0.03, "sound moved"
    assert oi.audio == mi.audio == "aac"
    x0, y0, x1, y1 = int(.68 * W), int(.76 * H), round(.97 * W), round(.95 * H)
    before = after = 0.0
    k = engine.Layout(mi).scale
    for a, b, c in zip(t, m, o):
        hit = np.abs(a[0].astype(float) - b[0]) / k > 20
        before += np.abs(a[0].astype(float) - b[0])[hit].mean() / k / N
        after += np.abs(a[0].astype(float) - c[0])[hit].mean() / k / N
        # Everything away from the box is bit-for-bit the original.
        for p, q, s in zip(b, c, (0, 1, 1)):
            far = np.ones(p.shape, bool)
            far[max(0, (y0 - 4) >> s):((y1 + 4) >> s) + 1, max(0, (x0 - 4) >> s):((x1 + 4) >> s) + 1] = False
            assert (p[far] == q[far]).all(), "pixels outside the box changed"
    print(f"{name}: error under the mark {before:.1f} -> {after:.1f}")
    assert after < max_error


def check_export(folder, kind):
    marked = make(folder, "x_" + kind, 3)[1]
    out = Path(folder) / ("x_" + kind + engine.FORMATS_OUT[kind])
    engine.remove(marked, out, [dict(BOX, start=1, end=2)], output=kind)
    info, f = frames(out)
    src = frames(marked)[1]
    assert len(f) == N and (info.width, info.height) == (W, H)
    if kind == "mp4":
        e = np.mean([((a[0][:200].astype(float) - b[0][:200]) ** 2).mean() for a, b in zip(src, f)])
        psnr = 10 * np.log10(255 ** 2 / e)
        print(f"mp4 PSNR outside the box: {psnr:.1f} dB")
        assert psnr > 45
        # The mark is only removed between the seconds asked for.
        area = lambda x: x[0][270:345, 440:620].astype(int)
        assert np.abs(area(src[5]) - area(f[5])).mean() < 3 < np.abs(area(src[37]) - area(f[37])).mean()


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as d, ProcessPoolExecutor(3, initializer=cv2.setNumThreads, initargs=(1,)) as pool:
        runs = [pool.submit(check, d, "moving", 3, 6), pool.submit(check, d, "moving10bit", 3, 6, pix_fmt="yuv420p10le"),
                pool.submit(check, d, "static", 0, 25)]
        runs += [pool.submit(check_export, d, kind) for kind in engine.FORMATS_OUT]
        for r in runs:
            r.result()
        print("all good")
