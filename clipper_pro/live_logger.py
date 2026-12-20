import sys
import time
import threading
import subprocess
from collections import deque
from typing import List, Dict, Optional

_LOG_LOCK = threading.Lock()
_LOG_BUFFER: deque = deque(maxlen=600)
_LOG_SEQ: int = 0
_INSTALLED = False


def append_log(text: str) -> None:
    """Append one or more lines to the live CMD log buffer with timestamps."""
    global _LOG_SEQ
    if not text:
        return
    ts = time.strftime("%H:%M:%S")
    with _LOG_LOCK:
        for raw_line in str(text).replace("\r", "\n").splitlines():
            line = raw_line.rstrip()
            if not line or "/api/logs" in line:
                continue
            _LOG_SEQ += 1
            _LOG_BUFFER.append({"id": _LOG_SEQ, "time": ts, "text": line})


def get_logs(since: int = 0) -> Dict:
    with _LOG_LOCK:
        lines = [item for item in _LOG_BUFFER if item["id"] > since]
        return {"lines": lines, "next_cursor": _LOG_SEQ}


def clear_logs() -> None:
    with _LOG_LOCK:
        _LOG_BUFFER.clear()


class _StreamTee:
    def __init__(self, orig_stream):
        self._orig = orig_stream
        self._buf = ""

    def write(self, data: str):
        try:
            self._orig.write(data)
        except Exception:
            pass
        if not data:
            return 0
        self._buf += data
        while "\n" in self._buf or "\r" in self._buf:
            idx_n = self._buf.find("\n")
            idx_r = self._buf.find("\r")
            idxs = [i for i in (idx_n, idx_r) if i >= 0]
            cut = min(idxs)
            line = self._buf[:cut]
            self._buf = self._buf[cut + 1:]
            if line.strip():
                append_log(line)
        return len(data)

    def flush(self):
        try:
            self._orig.flush()
        except Exception:
            pass
        if self._buf.strip():
            append_log(self._buf)
            self._buf = ""

    def isatty(self):
        return False


def install_stdio_tee() -> None:
    global _INSTALLED
    if _INSTALLED:
        return
    _INSTALLED = True
    sys.stdout = _StreamTee(sys.__stdout__)
    sys.stderr = _StreamTee(sys.__stderr__)
    append_log("⚡ OmniMotion Live CMD Logger siap. Semua proses akan tampil di sini.")


def run_logged_subprocess(cmd: List[str], timeout: Optional[int] = None, check: bool = True) -> int:
    """Run a subprocess and stream its stdout/stderr line-by-line into the live CMD log."""
    proc = subprocess.Popen(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        encoding="utf-8",
        errors="replace",
        bufsize=1,
    )

    def _reader():
        assert proc.stdout is not None
        for line in proc.stdout:
            clean = line.strip()
            if clean:
                append_log(clean)
                try:
                    sys.__stdout__.write(clean + "\n")
                    sys.__stdout__.flush()
                except Exception:
                    pass

    t = threading.Thread(target=_reader, daemon=True)
    t.start()
    try:
        rc = proc.wait(timeout=timeout)
    except subprocess.TimeoutExpired:
        if sys.platform == "win32":
            subprocess.run(["taskkill", "/F", "/T", "/PID", str(proc.pid)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        else:
            proc.kill()
        t.join(timeout=2)
        raise
    t.join(timeout=2)
    if check and rc != 0:
        raise subprocess.CalledProcessError(rc, cmd)
    return rc
