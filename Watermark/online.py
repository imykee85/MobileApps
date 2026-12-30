"""The online version, hosted on Modal.

    modal deploy online.py

One small web container serves the page; each video is cleaned in its own
worker, which keeps going whether or not anyone has the page open. Both stop by
themselves when idle. Needs a Modal secret named "watermark-login" holding
PASSWORD_SHA256 and SESSION_KEY.
"""
import hashlib
import hmac
import os
import shutil
import sys
import threading
import time
from pathlib import Path

import modal

HERE = Path(__file__).resolve().parent
CODE = "/root/watermark"
VOL = Path("/vol")
SIGNED_IN = 60 * 60 * 24 * 30      # seconds a sign-in lasts

image = (
    modal.Image.debian_slim(python_version="3.13")
    .apt_install("ffmpeg")
    .pip_install("flask>=3.0,<4", "numpy>=2,<3", "opencv-python-headless>=4.9,<6", "rapidocr==3.10.*", "onnxruntime>=1.20,<2")
    .env({"WATERMARK_DATA": str(VOL / "data"), "WATERMARK_OUT": str(VOL / "cleaned")})
    .add_local_dir(HERE, CODE, ignore=lambda p: p.parts[0] not in ("static", "app.py", "engine.py", "textfinder.py", "awake.py"))
)
app = modal.App("watermark-remover", image=image)
volume = modal.Volume.from_name("watermark-files", create_if_missing=True, version=2)
progress = modal.Dict.from_name("watermark-progress", create_if_missing=True)


# At most two videos at a time, which also caps what can be spent per hour.
@app.function(cpu=4, memory=(4096, 24576), volumes={str(VOL): volume}, timeout=24 * 3600, max_containers=2, scaledown_window=60,
              retries=0)
def clean(jid, src, dst, args):
    sys.path.insert(0, CODE)
    import engine

    def tell(**now):
        progress[jid] = dict(now, at=time.time())

    tell(state="working", progress=0)
    volume.reload()
    here = Path("/tmp") / jid
    here.mkdir(exist_ok=True)
    try:
        source, out = here / Path(src).name, here / ("out" + Path(dst).suffix)
        shutil.copyfile(src, source)
        latest, stop = [0.0], threading.Event()

        def report():       # apart from the work, so slow stretches still show signs of life
            while not stop.wait(2):
                tell(state="working", progress=latest[0])

        reporter = threading.Thread(target=report, daemon=True)
        reporter.start()
        try:
            engine.remove(source, out, progress=lambda f: latest.__setitem__(0, f), **args)
            Path(dst).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(out, dst)
            volume.commit()
        finally:
            stop.set()
            reporter.join()
        tell(state="done", progress=1)
    except Exception as e:
        tell(state="failed", progress=0, error=str(e) or type(e).__name__)
        raise
    finally:
        shutil.rmtree(here, ignore_errors=True)


class Cloud:
    """What app.py does differently on the server."""

    def __init__(self):
        # Modal cannot refresh the volume while a file on it is open, so every
        # use of a file there is short and holds this lock.
        self.lock = threading.RLock()
        self.incoming = Path("/tmp/incoming")
        self.incoming.mkdir(exist_ok=True)

    # --- signing in

    def ticket(self, until):
        return f"{until}." + hmac.new(os.environ["SESSION_KEY"].encode(), str(until).encode(), hashlib.sha256).hexdigest()

    def signed_in(self):
        from flask import request
        cookie = request.cookies.get("watermark", "")
        until = cookie.split(".")[0]
        return until.isascii() and until.isdigit() and int(until) > time.time() and \
            hmac.compare_digest(cookie.encode(), self.ticket(until).encode())

    def guard(self):
        from flask import request
        if request.endpoint == "login" or self.signed_in():
            return None
        if request.path == "/":
            return request_app().send_static_file("login.html")
        return {"error": "Please sign in."}, 401

    def login(self):
        from flask import redirect, request
        given = hashlib.sha256(request.form.get("password", "").strip().encode()).hexdigest()
        if not hmac.compare_digest(given, os.environ["PASSWORD_SHA256"]):
            time.sleep(1)
            return redirect("/?wrong", 303)
        reply = redirect("/", 303)
        reply.set_cookie("watermark", self.ticket(int(time.time()) + SIGNED_IN), max_age=SIGNED_IN,
                         secure=True, httponly=True, samesite="Lax")
        return reply

    # --- files

    def commit(self):
        with self.lock:
            volume.commit()

    def store(self, path, target):
        with self.lock:
            shutil.copyfile(path, target)
        path.unlink()
        return target

    def send(self, path, name):
        """The file, or the part asked for, in short reads."""
        from flask import Response, abort, request
        with self.lock:
            if not path.exists():
                volume.commit()
                volume.reload()
            if not path.exists():
                abort(404)
            size = path.stat().st_size
        start, stop, code = 0, size, 200
        if request.range:
            span = request.range.range_for_length(size)
            if span is None:
                return Response(status=416, headers={"Content-Range": f"bytes */{size}"})
            (start, stop), code = span, 206

        def body(at):
            while at < stop:
                with self.lock, open(path, "rb") as f:
                    f.seek(at)
                    data = f.read(min(4 << 20, stop - at))
                if not data:
                    return
                at += len(data)
                yield data

        kinds = {".mp4": "video/mp4", ".mov": "video/quicktime", ".mkv": "video/x-matroska"}
        reply = Response(body(start), code, mimetype=kinds.get(path.suffix, "application/octet-stream"))
        reply.headers["Content-Length"] = stop - start
        reply.headers["Accept-Ranges"] = "bytes"
        reply.headers["Cache-Control"] = "private, no-store"
        if code == 206:
            reply.headers["Content-Range"] = f"bytes {start}-{stop - 1}/{size}"
        if name:
            reply.headers.set("Content-Disposition", "attachment", filename=name)
        return reply

    # --- work

    def start(self, job, source):
        self.commit()
        job["call"] = clean.spawn(job["id"], str(source), str(job["path"]), job["args"]).object_id
        job["since"] = time.time()

    def refresh(self, job):
        """Bring in the worker's news. True when the state changed."""
        before = job["state"]
        news = progress.get(job["id"])
        if news:
            job.update(state=news["state"], progress=news["progress"], error=news.get("error", ""))
        quiet = time.time() - max(job["since"], news["at"] if news else 0)
        if job["state"] in ("waiting", "working") and quiet > 60:
            try:        # nothing heard for a while: ask Modal whether it is still going
                modal.FunctionCall.from_id(job["call"]).get(timeout=0)
            except TimeoutError:
                pass
            except Exception:
                job.update(state="failed", error="The server stopped working on this video. Please start it again.")
        if job["state"] not in ("waiting", "working"):
            progress.pop(job["id"], None)
        return job["state"] != before

    def cancel(self, job):
        modal.FunctionCall.from_id(job["call"]).cancel()
        progress.pop(job["id"], None)


def request_app():
    import app as site
    return site.app


# A single web container keeps the list of videos in one place.
@app.function(cpu=1, memory=1024, volumes={str(VOL): volume}, secrets=[modal.Secret.from_name("watermark-login")],
              max_containers=1, scaledown_window=300, timeout=6 * 3600)
@modal.concurrent(max_inputs=60)
@modal.wsgi_app(label="watermark-remover")
def web():
    sys.path.insert(0, CODE)
    import app as site

    site.cloud = Cloud()
    site.app.add_url_rule("/login", "login", site.cloud.login, methods=["POST"])
    for old in site.WORK.glob("*"):        # previews from another day
        if time.time() - old.stat().st_mtime > 86400:
            old.unlink()
    site.load()
    return site.app
