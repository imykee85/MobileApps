"""Watermark remover: a small web app that runs on your own computer.

Videos and the queue are kept on disk, so work goes on with the page closed and
is picked up again if the app is stopped half way.
"""
import json
import os
import queue
import re
import socket
import sys
import threading
import traceback
import uuid
import webbrowser
from pathlib import Path

import cv2
from flask import Flask, Response, abort, jsonify, request, send_file
from werkzeug.serving import make_server

import engine
from awake import Awake

HERE = Path(__file__).resolve().parent
OUT = Path(os.environ.get("WATERMARK_OUT", HERE / "cleaned"))
DATA = Path(os.environ.get("WATERMARK_DATA", HERE / "data"))
UPLOADS = DATA / "uploads"      # working copies, removed with the video
WORK = DATA / "work"            # previews and unfinished files, emptied at each start
STATE = DATA / "state.json"
for folder in (OUT, UPLOADS, WORK):
    folder.mkdir(parents=True, exist_ok=True)
PORT = int(os.environ.get("PORT", 5050))

app = Flask(__name__, static_folder="static")
videos, jobs = {}, {}
todo = queue.Queue()
saving = threading.Lock()


def save():
    """Remember the videos and the queue. Previews are not worth keeping."""
    with saving:
        kept = [{k: v for k, v in j.items() if k != "cancel"} for j in list(jobs.values()) if not j["preview"]]
        text = json.dumps(dict(videos=list(videos.values()), jobs=kept), default=str, indent=1)
        fresh = STATE.with_suffix(".new")
        fresh.write_text(text, "utf8")
        fresh.replace(STATE)


def load():
    if not STATE.exists():
        return
    state = json.loads(STATE.read_text("utf8"))
    for v in state["videos"]:
        v["path"] = Path(v["path"])
        if v["path"].exists():
            videos[v["id"]] = v
    for j in state["jobs"]:
        j.update(path=Path(j["path"]), cancel=False)
        if j["state"] in ("waiting", "working"):
            if j["video"] not in videos:
                continue
            j.update(state="waiting", progress=0)     # start again from the beginning
            todo.put(j["id"])
        elif j["state"] == "done" and not j["path"].exists():
            continue
        jobs[j["id"]] = j


@app.before_request
def local_only():
    # Stops other websites from driving the app through the browser.
    if request.host.split(":")[0] not in ("127.0.0.1", "localhost"):
        abort(403)
    if request.method != "GET" and request.headers.get("X-Watermark") != "1":
        abort(403)


@app.errorhandler(ValueError)
def bad(e):
    return jsonify(error=str(e)), 400


def get(table, key):
    return table.get(key) or abort(404)


@app.get("/")
def home():
    return app.send_static_file("index.html")


@app.post("/api/videos")
def upload():
    name = Path(request.args.get("name", "video").replace("\\", "/")).name
    vid = uuid.uuid4().hex
    path = UPLOADS / (vid + re.sub(r"[^.\w]", "", Path(name).suffix)[:8])
    try:
        with open(path, "wb") as f:
            while chunk := request.stream.read(1 << 20):
                f.write(chunk)
        info = engine.probe(path)
    except Exception:
        path.unlink(missing_ok=True)
        raise
    videos[vid] = dict(id=vid, name=name, path=path, width=info.width, height=info.height,
                       duration=info.duration, fps=float(info.fps))
    save()
    return jsonify(public_video(videos[vid]))


def public_video(v):
    return {k: x for k, x in v.items() if k != "path"}


@app.get("/api/state")
def state():
    return jsonify(videos=[public_video(v) for v in videos.values()],
                   jobs=[public(j) for j in jobs.values() if not j["preview"]])


@app.delete("/api/videos/<vid>")
def forget(vid):
    v = get(videos, vid)
    if any(j["video"] == vid and j["state"] in ("waiting", "working") for j in jobs.values()):
        raise ValueError("This video is still being cleaned. Cancel it first.")
    del videos[vid]
    v["path"].unlink(missing_ok=True)
    save()
    return jsonify(ok=True)


@app.get("/api/videos/<vid>/frame")
def frame(vid):
    img = engine.frame_at(get(videos, vid)["path"], max(0, request.args.get("t", 0, type=float)))
    h, w = img.shape[:2]
    s = min(1, 1600 / max(h, w))
    img = cv2.resize(img, (round(w * s), round(h * s)), interpolation=cv2.INTER_AREA)
    return Response(cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 90])[1].tobytes(), mimetype="image/jpeg")


def free_name(stem, ext):
    path, n = OUT / f"{stem}_clean{ext}", 2
    taken = {j["path"] for j in jobs.values()}
    while path.exists() or path in taken:
        path, n = OUT / f"{stem}_clean_{n}{ext}", n + 1
    return path


@app.post("/api/jobs")
def start():
    body = request.get_json()
    v = get(videos, body.get("video"))
    if not body.get("boxes"):
        raise ValueError("Draw a box around the watermark or text first.")
    preview = bool(body.get("preview"))
    output = body.get("output", "mp4")
    if output not in engine.FORMATS_OUT:
        raise ValueError("Unknown output format.")
    jid = uuid.uuid4().hex
    path = WORK / f"{jid}.mp4" if preview else free_name(Path(v["name"]).stem, engine.FORMATS_OUT[output])
    jobs[jid] = dict(id=jid, video=v["id"], name=v["name"], file=path.name, path=path, preview=preview,
                     state="waiting", progress=0, error="", cancel=False, args=dict(
                         boxes=body["boxes"], output=output, preview=preview,
                         start=max(0.0, float(body.get("start") or 0)) if preview else 0.0,
                         length=3.0 if preview else None))
    if not preview:
        save()
    todo.put(jid)
    return jsonify(public(jobs[jid]))


def public(j):
    return {k: j[k] for k in ("id", "video", "name", "file", "preview", "state", "progress", "error")}


@app.get("/api/jobs/<jid>")
def status(jid):
    return jsonify(public(get(jobs, jid)))


@app.delete("/api/jobs/<jid>")
def cancel(jid):
    j = get(jobs, jid)
    j["cancel"] = True
    if j["state"] == "waiting":
        j["state"] = "cancelled"
        save()
    return jsonify(ok=True)


@app.get("/api/jobs/<jid>/file")
def result(jid):
    j = get(jobs, jid)
    if j["state"] != "done" or not j["path"].exists():
        abort(404)
    return send_file(j["path"], as_attachment=not j["preview"], download_name=j["file"], conditional=True)


def run(j):
    # Unfinished work never appears among the finished videos.
    part = WORK / f"part-{j['id']}{j['path'].suffix}"
    try:
        j["state"] = "working"
        engine.remove(videos[j["video"]]["path"], part, progress=lambda f: j.update(progress=f),
                      cancelled=lambda: j["cancel"], **j["args"])
        part.replace(j["path"])
        j["state"] = "done"
    except engine.Cancelled:
        j["state"] = "cancelled"
    except Exception as e:
        traceback.print_exc()
        j.update(state="failed", error=str(e) or type(e).__name__)
    part.unlink(missing_ok=True)
    save()


def worker():
    while True:
        j = jobs[todo.get()]
        if j["state"] == "waiting":
            with Awake():
                run(j)


def main():
    url = f"http://127.0.0.1:{PORT}"
    show = lambda: None if os.environ.get("NO_BROWSER") else webbrowser.open(url)
    # Take the port before touching the queue, so two copies never share the work.
    with socket.socket() as s:
        if s.connect_ex(("127.0.0.1", PORT)) == 0:
            print(f"Already running at {url}")
            show()
            return
    server = make_server("127.0.0.1", PORT, app, threaded=True)
    for old in WORK.iterdir():
        old.unlink()
    load()
    threading.Thread(target=worker, daemon=True).start()
    print(f"""
  Watermark remover is running at {url}
  Finished videos are saved in {OUT}
  You can close the page. Keep this window open until the work is done.
  Press Ctrl+C to stop; unfinished videos start again next time.
""", flush=True)
    show()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        sys.stdout.flush()
        os._exit(0)     # leaves the running job marked as unfinished


if __name__ == "__main__":
    main()
