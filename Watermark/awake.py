"""Stops the computer going to sleep on its own while videos are being cleaned."""
import os
import shutil
import subprocess
import sys


class Awake:
    def __enter__(self):
        self.helper = None
        pid = str(os.getpid())
        if sys.platform == "win32":
            import ctypes
            ctypes.windll.kernel32.SetThreadExecutionState(0x80000001)   # continuous + system required
            return self
        cmd = None
        if sys.platform == "darwin":
            cmd = ["caffeinate", "-i", "-w", pid]
        elif shutil.which("systemd-inhibit"):
            cmd = ["systemd-inhibit", "--what=sleep:idle", "--who=Watermark remover", "--why=Cleaning videos",
                   "tail", f"--pid={pid}", "-f", "/dev/null"]
        if cmd:
            try:
                self.helper = subprocess.Popen(cmd, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                                               stderr=subprocess.DEVNULL)
            except OSError:
                pass
        return self

    def __exit__(self, *_):
        if sys.platform == "win32":
            import ctypes
            ctypes.windll.kernel32.SetThreadExecutionState(0x80000000)
        if self.helper:
            self.helper.terminate()
            self.helper.wait()
