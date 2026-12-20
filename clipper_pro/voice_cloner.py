"""
Voice Cloning & Character Voice Management Module for OmniMotion AI Studio
Supports:
1. Authentic YouTube Character Vocal Stems (Vernalta, Grim Reaper, Fish)
2. Character Cartoon Voice Synthesis (Edge-TTS + FFmpeg Pitch / Formant Sculpting)
3. F5-TTS Zero-Shot Voice Cloning
"""

import os
import sys
import asyncio
import subprocess
from pathlib import Path
from typing import Dict, List, Optional

BASE_DIR = Path(__file__).resolve().parent.parent
PUBLIC_DIR = BASE_DIR / "public"
AUDIO_ANIM_DIR = PUBLIC_DIR / "audio_anim"
AUDIO_ANIM_DIR.mkdir(parents=True, exist_ok=True)

# Pre-extracted authentic character sound bites from YouTube
CHARACTER_SOUNDBOARD = [
    {
        "id": "real_tekotok_beto",
        "character": "Beto (Tekotok)",
        "label": "Pasti lu udah ngambil penonton gua, ngambil creator gua!",
        "file": "tekotok_ref.wav",
        "url": "/public/audio_anim/tekotok_ref.wav",
        "duration": "5.0s"
    },
    {
        "id": "real_fish_protest",
        "character": "Ikan Cupang",
        "label": "Eh, ngomong-ngomong protes boleh bang!",
        "file": "real_fish_protest.wav",
        "url": "/public/audio_anim/real_fish_protest.wav",
        "duration": "2.5s"
    },
    {
        "id": "real_reaper_shout",
        "character": "Malaikat Maut",
        "label": "Martin! Kenapa kau cabut nyawa dia?!",
        "file": "real_reaper_shout.wav",
        "url": "/public/audio_anim/real_reaper_shout.wav",
        "duration": "2.4s"
    },
    {
        "id": "real_martin_panic",
        "character": "Martin (Vernalta)",
        "label": "Eh eh tubang! Ah aduh itu apa itu kan...",
        "file": "real_martin_panic.wav",
        "url": "/public/audio_anim/real_martin_panic.wav",
        "duration": "4.1s"
    }
]

def get_character_soundboard() -> List[Dict]:
    """Returns the list of ready-to-use authentic character audio clips."""
    return CHARACTER_SOUNDBOARD

_F5_INSTANCE = None

def get_f5_model():
    """Lazy loads F5-TTS model with torchaudio/soundfile monkey patch on Windows."""
    global _F5_INSTANCE
    if _F5_INSTANCE is None:
        import soundfile as sf
        import torch
        import torchaudio

        def sf_load(filepath, *args, **kwargs):
            data, samplerate = sf.read(filepath, dtype='float32')
            tensor = torch.from_numpy(data)
            if tensor.ndim == 1:
                tensor = tensor.unsqueeze(0)
            elif tensor.ndim == 2:
                tensor = tensor.t()
            return tensor, samplerate

        torchaudio.load = sf_load
        from f5_tts.api import F5TTS
        _F5_INSTANCE = F5TTS(device="cpu")
    return _F5_INSTANCE


def clone_voice_neural_f5(
    character_type: str,
    text: str,
    output_filename: str = "f5_cloned.wav"
) -> str:
    """
    True zero-shot neural voice cloning using GitHub F5-TTS with authentic YouTube audio references.
    Runs inside an isolated worker process for maximum stability and speed.
    """
    out_path = AUDIO_ANIM_DIR / output_filename
    worker_script = Path(__file__).resolve().parent / "f5_worker.py"

    print(f"🧠 Menjalankan F5-TTS Neural Voice Cloning (Subprocess) untuk karakter: {character_type}...")
    cmd = [
        sys.executable,
        str(worker_script),
        "--character", character_type,
        "--text", text,
        "--output", output_filename
    ]

    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    print(f"✅ F5-TTS Voice Cloning Selesai: {out_path.name}")
    return f"/public/audio_anim/{output_filename}"


def generate_character_voice(
    character_type: str,
    text: str,
    output_filename: str = "cloned_voice.wav",
    use_neural: bool = True,
    speed: float = 1.0,
    language: str = "indonesian",
    ref_audio: Optional[str] = None,
    ref_text: Optional[str] = None,
    instruct: Optional[str] = None,
) -> str:
    """
    Generates authentic character voice using VoiceStudio (k2-fsa/OmniVoice on CUDA)
    with clean Demucs-isolated YouTube character vocal stems (Tekotok / Vernalta).
    """
    from clipper_pro.voice_studio_engine import synthesize_voicestudio
    out_path = AUDIO_ANIM_DIR / output_filename
    synthesize_voicestudio(
        text=text,
        character=character_type,
        output_path=out_path,
        language=language,
        speed=speed,
        ref_audio=ref_audio,
        ref_text=ref_text,
        instruct=instruct,
    )
    return f"/public/audio_anim/{output_filename}"
