#!/bin/sh
# Mac / Linux: sets up on the first run, then opens the tool.
set -e
cd "$(dirname "$0")"
[ -d .venv ] || python3 -m venv .venv
.venv/bin/pip install -q -r requirements.txt
exec .venv/bin/python app.py
