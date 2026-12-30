@echo off
rem Windows: sets up on the first run, then opens the tool.
cd /d "%~dp0"
if not exist .venv py -3 -m venv .venv
.venv\Scripts\pip install -q -r requirements.txt
.venv\Scripts\python app.py
pause
