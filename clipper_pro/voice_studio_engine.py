"""
VoiceStudio Bridge Engine for OmniMotion Studio
Connects the main dashboard and script pipeline to VoiceStudio's k2-fsa/OmniVoice
GPU worker (running in voice_studio/.venv on CUDA RTX 3050).
"""
import os
import time
import subprocess
import urllib.request
import urllib.error
import json
from pathlib import Path
from typing import Optional

BASE_DIR = Path(__file__).resolve().parent.parent
VS_PYTHON = BASE_DIR / "voice_studio" / ".venv" / "Scripts" / "python.exe"
WORKER_SCRIPT = Path(__file__).resolve().parent / "voice_studio_worker.py"
WORKER_URL = "http://127.0.0.1:8001"

_WORKER_PROC: Optional[subprocess.Popen] = None


def _is_worker_healthy() -> bool:
    try:
        with urllib.request.urlopen(f"{WORKER_URL}/health", timeout=2.0) as resp:
            return resp.status == 200
    except Exception:
        return False


def ensure_worker_running(timeout_s: float = 90.0) -> None:
    global _WORKER_PROC
    if _is_worker_healthy():
        return

    if not VS_PYTHON.exists():
        raise RuntimeError(f"VoiceStudio venv python not found at {VS_PYTHON}")

    if _WORKER_PROC is None or _WORKER_PROC.poll() is not None:
        env = os.environ.copy()
        env["TORCH_COMPILE_DISABLE"] = "1"
        env["KMP_DUPLICATE_LIB_OK"] = "TRUE"
        creation_flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        _WORKER_PROC = subprocess.Popen(
            [str(VS_PYTHON), str(WORKER_SCRIPT)],
            cwd=str(BASE_DIR),
            env=env,
            creationflags=creation_flags,
        )

    deadline = time.time() + timeout_s
    while time.time() < deadline:
        if _is_worker_healthy():
            return
        if _WORKER_PROC is not None and _WORKER_PROC.poll() is not None:
            raise RuntimeError(f"VoiceStudio worker exited early with code {_WORKER_PROC.returncode}")
        time.sleep(0.75)

    raise TimeoutError("Timed out waiting for VoiceStudio GPU worker on port 8001")


def synthesize_voicestudio(
    text: str,
    character: str = "tekotok",
    output_path: Optional[Path] = None,
    language: str = "indonesian",
    speed: float = 1.0,
    num_step: int = 32,
    ref_audio: Optional[str] = None,
    ref_text: Optional[str] = None,
    instruct: Optional[str] = None,
    broadcast_master: bool = True,
    seed: Optional[int] = None,
) -> Path:
    """Synthesize speech using VoiceStudio's k2-fsa/OmniVoice GPU engine."""
    ensure_worker_running()

    if output_path is None:
        output_path = BASE_DIR / "public" / "audio_anim" / f"vs_{character}_{hash(text) & 0xffffffff}.wav"
    output_path = Path(output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    payload = {
        "text": text,
        "character": character,
        "output_path": str(output_path),
        "language": language,
        "speed": float(speed),
        "num_step": int(num_step),
        "ref_audio": str(ref_audio) if ref_audio else None,
        "ref_text": ref_text,
        "instruct": instruct,
        "broadcast_master": bool(broadcast_master),
        "seed": seed,
    }

    req = urllib.request.Request(
        f"{WORKER_URL}/synthesize",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=180.0) as resp:
        body = json.loads(resp.read().decode("utf-8"))
        if body.get("status") != "success":
            raise RuntimeError(f"VoiceStudio synthesis error: {body}")

    return output_path


async def generate_voicestudio_speech(
    text: str,
    character: str = "tekotok",
    output_path: Optional[Path] = None,
    **kwargs,
) -> Path:
    import asyncio
    return await asyncio.to_thread(
        synthesize_voicestudio,
        text=text,
        character=character,
        output_path=output_path,
        **kwargs,
    )
