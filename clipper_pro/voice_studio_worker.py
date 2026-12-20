"""
VoiceStudio GPU Worker Server (port 8001)
Runs inside voice_studio/.venv (CUDA PyTorch + k2-fsa/OmniVoice + Audio DSP + Faster-Whisper).
Keeps OmniVoice warm on NVIDIA RTX 3050 CUDA and caches character voice clone prompts
for instant ~2s high-fidelity Indonesian & multilingual zero-shot voice cloning.
"""
import os
import re
import sys
import time
import threading
import subprocess
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional, List

os.environ.setdefault("TORCH_COMPILE_DISABLE", "1")
os.environ.setdefault("TORCHDYNAMO_DISABLE", "1")
os.environ.setdefault("TORCHINDUCTOR_DISABLE", "1")
os.environ.setdefault("KMP_DUPLICATE_LIB_OK", "TRUE")

BASE_DIR = Path(__file__).resolve().parent.parent
VOICE_STUDIO_DIR = BASE_DIR / "voice_studio"
VS_BACKEND_DIR = VOICE_STUDIO_DIR / "backend"
AUDIO_ANIM_DIR = BASE_DIR / "public" / "audio_anim"

for p in (str(VOICE_STUDIO_DIR), str(VS_BACKEND_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

import torch
import uvicorn
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from omnivoice import OmniVoice
from omnivoice.utils.audio import save_audio
from services.audio_dsp import apply_mastering, apply_effects_chain, normalize_audio, EFFECT_PRESETS
from services.tts_backend import tag_safe_instruct

CHARACTER_REFS = {
    "tekotok": {
        "ref_audio": str(AUDIO_ANIM_DIR / "ref_beto_expressive.wav"),
        "ref_text": "Mas tuh bisa bedain gak sih, mana perang, mana kompetisi bisnis? Mas, di pasar aja orang sama-sama dagang ikan itu sebelah-sebelahan, mas. Mas juga masih belajar banyak dari Indomaret ama Alfamart.",
        "default_language": "indonesian",
        "default_speed": 1.0,
        "guidance_scale": 2.8,
        "class_temperature": 0.55,
    },
    "beto": {
        "ref_audio": str(AUDIO_ANIM_DIR / "ref_beto_expressive.wav"),
        "ref_text": "Mas tuh bisa bedain gak sih, mana perang, mana kompetisi bisnis? Mas, di pasar aja orang sama-sama dagang ikan itu sebelah-sebelahan, mas. Mas juga masih belajar banyak dari Indomaret ama Alfamart.",
        "default_language": "indonesian",
        "default_speed": 1.0,
        "guidance_scale": 2.8,
        "class_temperature": 0.55,
    },
    "martin": {
        "ref_audio": str(AUDIO_ANIM_DIR / "ref_martin_expressive.wav"),
        "ref_text": "Woi woi, sini kau! Nama kau Budi kan? Kau mati barusan, di sini ada daftar perbuatanmu selama hidup. Oalah, kau di sini katanya masuk neraka kau, biar kubacakan dulu perbuatanmu selama di dunia ya, nih.",
        "default_language": "indonesian",
        "default_speed": 1.0,
        "guidance_scale": 2.8,
        "class_temperature": 0.55,
    },
    "vernalta": {
        "ref_audio": str(AUDIO_ANIM_DIR / "ref_martin_expressive.wav"),
        "ref_text": "Woi woi, sini kau! Nama kau Budi kan? Kau mati barusan, di sini ada daftar perbuatanmu selama hidup. Oalah, kau di sini katanya masuk neraka kau, biar kubacakan dulu perbuatanmu selama di dunia ya, nih.",
        "default_language": "indonesian",
        "default_speed": 1.0,
        "guidance_scale": 2.8,
        "class_temperature": 0.55,
    },
    "reaper": {
        "ref_audio": str(AUDIO_ANIM_DIR / "ref_reaper_vocals.wav"),
        "ref_text": "Woi Martin, kau jangan kayak gitu, jangan kangetin orang ajalah kau! Gila kau nih, pelanggan kita nih! Eh pelanggan bapak kau!",
        "default_language": "indonesian",
        "default_speed": 1.0,
        "guidance_scale": 2.4,
        "class_temperature": 0.35,
    },
    "tech_narrator": {
        "ref_audio": str(AUDIO_ANIM_DIR / "ref_tech_narrator.wav"),
        "ref_text": "Bosan sama tampilan awal Termux yang cuma layar hitam polos dan tulisan standar. Kamu bisa sulap tampilan pembukanya jadi keren dan informatif.",
        "default_language": "indonesian",
        "default_speed": 0.88,
        "guidance_scale": 2.7,
        "class_temperature": 0.56,
    },
    "raka": {
        "ref_audio": str(AUDIO_ANIM_DIR / "ref_raka_clean.wav"),
        "ref_text": "Mas, di pasar aja, orang sama-sama dagang ikan itu sebelah-sebelahan, mas. Mas juga masih belajar banyak dari Indomaret ama Alfamart.",
        "default_language": "indonesian",
        "default_speed": 0.89,
        "guidance_scale": 3.0,
        "class_temperature": 0.22,
    },
    "dito": {
        "ref_audio": str(AUDIO_ANIM_DIR / "ref_dimas_clean.wav"),
        "ref_text": "Bosan sama tampilan awal Termux yang cuma layar hitam polos dan tulisan standar. Kamu bisa sulap tampilan pembukanya jadi keren dan informatif.",
        "default_language": "indonesian",
        "default_speed": 0.88,
        "guidance_scale": 2.9,
        "class_temperature": 0.24,
    },
    "dimas": {
        "ref_audio": str(AUDIO_ANIM_DIR / "ref_dimas_clean.wav"),
        "ref_text": "Bosan sama tampilan awal Termux yang cuma layar hitam polos dan tulisan standar. Kamu bisa sulap tampilan pembukanya jadi keren dan informatif.",
        "default_language": "indonesian",
        "default_speed": 0.88,
        "guidance_scale": 2.9,
        "class_temperature": 0.24,
    },
    "kael": {
        "ref_audio": str(AUDIO_ANIM_DIR / "ref_reaper_vocals.wav"),
        "ref_text": "Woi Martin, kau jangan kayak gitu, jangan kangetin orang ajalah kau! Gila kau nih, pelanggan kita nih! Eh pelanggan bapak kau!",
        "default_language": "indonesian",
        "default_speed": 0.91,
        "guidance_scale": 2.3,
        "class_temperature": 0.32,
    },
    "sari": {
        "ref_audio": str(AUDIO_ANIM_DIR / "ref_beto_clean.wav"),
        "ref_text": "Di pasar aja, orang sama-sama dagang ikan itu sebelah-sebelahan, mas. Mas juga masih belajar banyak dari Indomaret ama Alfamart.",
        "default_language": "indonesian",
        "default_speed": 0.91,
        "guidance_scale": 2.2,
        "class_temperature": 0.32,
    },
    "arya": {
        "ref_audio": str(AUDIO_ANIM_DIR / "ref_tech_narrator.wav"),
        "ref_text": "Bosan sama tampilan awal Termux yang cuma layar hitam polos dan tulisan standar.",
        "default_language": "indonesian",
        "default_speed": 0.90,
        "guidance_scale": 2.3,
        "class_temperature": 0.35,
    },
    "malaikat": {
        "ref_audio": str(AUDIO_ANIM_DIR / "ref_reaper_vocals.wav"),
        "ref_text": "Woi Martin, kau jangan kayak gitu, jangan kangetin orang ajalah kau! Gila kau nih, pelanggan kita nih! Eh pelanggan bapak kau!",
        "default_language": "indonesian",
        "default_speed": 1.0,
        "guidance_scale": 2.3,
        "class_temperature": 0.32,
    },
}

@asynccontextmanager
async def _lifespan(_app: FastAPI):
    _warmup()
    yield


app = FastAPI(title="VoiceStudio OmniVoice GPU Worker", version="1.0.0", lifespan=_lifespan)

_MODEL_LOCK = threading.Lock()
_MODEL: Optional[OmniVoice] = None
_PROMPT_CACHE: dict = {}
_ASR_MODEL = None


def get_device_and_dtype():
    if torch.cuda.is_available():
        return "cuda", torch.float16
    return "cpu", torch.float32


def load_omnivoice() -> OmniVoice:
    global _MODEL
    if _MODEL is None:
        device, dtype = get_device_and_dtype()
        hf_cache_dir = Path.home() / ".cache" / "huggingface" / "hub" / "models--k2-fsa--OmniVoice"
        use_offline = hf_cache_dir.exists() and any(hf_cache_dir.rglob("*.safetensors"))
        if use_offline:
            os.environ["HF_HUB_OFFLINE"] = "1"
            print(f"[VoiceStudio Worker] Loading cached k2-fsa/OmniVoice offline on {device} ({dtype})...", flush=True)
        else:
            print(f"[VoiceStudio Worker] Loading k2-fsa/OmniVoice on {device} ({dtype})...", flush=True)
        try:
            _MODEL = OmniVoice.from_pretrained(
                "k2-fsa/OmniVoice",
                device_map=device,
                dtype=dtype,
                allow_tokenizer_fallback=True,
            )
        except Exception as exc:
            if use_offline:
                print(f"[VoiceStudio Worker] Offline load fallback ({exc}), retrying online...", flush=True)
                os.environ.pop("HF_HUB_OFFLINE", None)
                _MODEL = OmniVoice.from_pretrained(
                    "k2-fsa/OmniVoice",
                    device_map=device,
                    dtype=dtype,
                    allow_tokenizer_fallback=True,
                )
            else:
                raise
        print(f"[VoiceStudio Worker] OmniVoice ready! Sample rate: {_MODEL.sampling_rate}", flush=True)
    return _MODEL


def transcribe_reference(ref_audio_path: str, language: Optional[str] = None) -> str:
    global _ASR_MODEL
    if _ASR_MODEL is None:
        from faster_whisper import WhisperModel
        _ASR_MODEL = WhisperModel("base", device="cpu", compute_type="int8")
    lang_code = "id" if (not language or language.lower() in ("indonesian", "id", "auto")) else None
    segs, _ = _ASR_MODEL.transcribe(ref_audio_path, language=lang_code)
    return " ".join(s.text.strip() for s in segs).strip()


def get_cached_prompt(model: OmniVoice, ref_audio: str, ref_text: str):
    key = (str(Path(ref_audio).resolve()), ref_text.strip())
    if key not in _PROMPT_CACHE:
        _PROMPT_CACHE[key] = model.create_voice_clone_prompt(
            ref_audio=ref_audio,
            ref_text=ref_text,
            preprocess_prompt=True,
        )
    return _PROMPT_CACHE[key]


class SynthesizeRequest(BaseModel):
    text: str
    character: str = "tekotok"
    output_path: str
    language: Optional[str] = "indonesian"
    speed: float = 1.0
    num_step: int = 32
    guidance_scale: Optional[float] = None
    class_temperature: Optional[float] = None
    t_shift: Optional[float] = None
    ref_audio: Optional[str] = None
    ref_text: Optional[str] = None
    instruct: Optional[str] = None
    broadcast_master: bool = True
    seed: Optional[int] = None


def _warmup():
    with _MODEL_LOCK:
        model = load_omnivoice()
        for cname in ("raka", "dimas", "dito", "kael", "tech_narrator"):
            cfg = CHARACTER_REFS[cname]
            if Path(cfg["ref_audio"]).exists():
                try:
                    get_cached_prompt(model, cfg["ref_audio"], cfg["ref_text"])
                    print(f"[VoiceStudio Worker] Cached prompt for character: {cname}", flush=True)
                except Exception as exc:
                    print(f"[VoiceStudio Worker] Prompt cache skipped for {cname}: {exc}", flush=True)


@app.get("/health")
def health():
    device, dtype = get_device_and_dtype()
    return {
        "status": "ok",
        "loaded": _MODEL is not None,
        "device": device,
        "dtype": str(dtype),
        "cached_prompts": len(_PROMPT_CACHE),
    }


@app.post("/synthesize")
def synthesize(req: SynthesizeRequest):
    t0 = time.time()
    out_path = Path(req.output_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    with _MODEL_LOCK:
        model = load_omnivoice()
        lang = req.language if (req.language and req.language.lower() != "auto") else None

        if req.instruct and not req.ref_audio:
            safe_instruct = tag_safe_instruct(req.instruct)
            audios = model.generate(
                text=req.text,
                language=lang,
                instruct=safe_instruct,
                num_step=req.num_step,
                guidance_scale=req.guidance_scale if req.guidance_scale is not None else 2.6,
                class_temperature=req.class_temperature if req.class_temperature is not None else 0.28,
                t_shift=req.t_shift if req.t_shift is not None else 0.15,
                speed=req.speed,
                denoise=True,
                postprocess_output=True,
                seed=req.seed,
            )
            wav_tensor = audios[0].detach().cpu().float().clone()
            if wav_tensor.ndim > 1:
                wav_tensor = wav_tensor.squeeze(0)
        else:
            char_key = req.character.lower().strip()
            char_cfg = CHARACTER_REFS.get(char_key, CHARACTER_REFS["tekotok"])
            if req.ref_audio:
                ref_audio = str(req.ref_audio)
                ref_text = (req.ref_text or "").strip()
                if not ref_text:
                    ref_text = transcribe_reference(ref_audio, language=req.language)
            elif char_key in CHARACTER_REFS:
                ref_audio = char_cfg["ref_audio"]
                ref_text = char_cfg["ref_text"]
                if not lang:
                    lang = char_cfg["default_language"]
            else:
                ref_audio = char_cfg["ref_audio"]
                ref_text = char_cfg["ref_text"]

            if not Path(ref_audio).exists():
                raise HTTPException(status_code=404, detail=f"Reference audio not found: {ref_audio}")

            gs = req.guidance_scale if req.guidance_scale is not None else char_cfg.get("guidance_scale", 2.8)
            ct = req.class_temperature if req.class_temperature is not None else char_cfg.get("class_temperature", 0.5)
            eff_speed = req.speed * char_cfg.get("default_speed", 1.0)

            prompt = get_cached_prompt(model, ref_audio, ref_text)

            # Prosody-aware sentence & long-clause splitter (prevents 180+ char breath exhaustion & consonant slurring)
            raw_sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", req.text.strip()) if s.strip()]
            merged_sentences: List[str] = []
            for s in raw_sentences:
                if merged_sentences and len(merged_sentences[-1]) < 24 and len(merged_sentences[-1]) + len(s) + 1 <= 95:
                    merged_sentences[-1] = f"{merged_sentences[-1]} {s}"
                else:
                    merged_sentences.append(s)

            # Each item is (chunk_text, pause_after_sec) — relaxed podcast breathing rhythm
            chunks_with_pause: List[tuple] = []
            for s in (merged_sentences or [req.text.strip()]):
                if len(s) <= 68 or "," not in s:
                    chunks_with_pause.append((s, 0.42))
                else:
                    sub_clauses = [c.strip() for c in re.split(r"(?<=,)\s+", s) if c.strip()]
                    cbuf = ""
                    sub_list: List[str] = []
                    for c in sub_clauses:
                        if cbuf and len(cbuf) + len(c) + 1 > 76 and len(cbuf) >= 24:
                            sub_list.append(cbuf)
                            cbuf = c
                        else:
                            cbuf = f"{cbuf} {c}".strip() if cbuf else c
                    if cbuf:
                        sub_list.append(cbuf)
                    for si_c, sc_txt in enumerate(sub_list):
                        is_last_sub = si_c == len(sub_list) - 1
                        chunks_with_pause.append((sc_txt, 0.42 if is_last_sub else 0.26))

            sr = int(model.sampling_rate or 24000)
            wav_parts = []
            fade_len = int(sr * 0.012)
            pad_margin = int(sr * 0.045)
            for idx, (chunk_text, pause_sec) in enumerate(chunks_with_pause):
                clean_chunk = re.sub(r"\bAI\b", "ey-ai", chunk_text)
                audios = model.generate(
                    text=clean_chunk,
                    language=lang,
                    voice_clone_prompt=prompt,
                    num_step=req.num_step,
                    guidance_scale=gs,
                    class_temperature=ct,
                    t_shift=req.t_shift if req.t_shift is not None else 0.15,
                    speed=eff_speed,
                    denoise=True,
                    postprocess_output=True,
                    seed=req.seed if req.seed is not None else 42,
                )
                part = audios[0].detach().cpu().float().clone()
                if part.ndim > 1:
                    part = part.squeeze(0)
                # Trim unpredictable leading/trailing dead air so inter-clause pauses are crisp & natural
                active_idx = torch.nonzero(part.abs() > 0.0045, as_tuple=False)
                if active_idx.numel() > 0:
                    s_i = max(0, int(active_idx[0].item()) - pad_margin)
                    e_i = min(int(part.numel()), int(active_idx[-1].item()) + pad_margin)
                    if e_i - s_i > fade_len * 3:
                        part = part[s_i:e_i]
                if part.numel() > fade_len * 2:
                    ramp_in = torch.linspace(0.0, 1.0, fade_len, dtype=part.dtype)
                    ramp_out = torch.linspace(1.0, 0.0, fade_len, dtype=part.dtype)
                    part[:fade_len] = part[:fade_len] * ramp_in
                    part[-fade_len:] = part[-fade_len:] * ramp_out
                wav_parts.append(part)
                if idx < len(chunks_with_pause) - 1:
                    gap_samples = int(sr * pause_sec)
                    wav_parts.append(torch.zeros(gap_samples, dtype=part.dtype))

            wav_tensor = torch.cat(wav_parts, dim=-1) if len(wav_parts) > 1 else wav_parts[0]
        if req.broadcast_master:
            wav_tensor = apply_mastering(wav_tensor, sample_rate=model.sampling_rate)
            wav_tensor = apply_effects_chain(
                wav_tensor,
                model.sampling_rate,
                EFFECT_PRESETS["broadcast"]["chain"],
            )
            wav_tensor = normalize_audio(wav_tensor, target_dBFS=-1.5)

        tmp_wav = out_path if out_path.suffix.lower() == ".wav" else out_path.with_suffix(".tmp.wav")
        save_audio(str(tmp_wav), wav_tensor, model.sampling_rate)

        if out_path.suffix.lower() != ".wav":
            subprocess.run(
                ["ffmpeg", "-y", "-i", str(tmp_wav), "-b:a", "192k", str(out_path)],
                check=True,
                capture_output=True,
            )
            if tmp_wav.exists():
                tmp_wav.unlink()
        else:
            mp3_path = out_path.with_suffix(".mp3")
            subprocess.run(
                ["ffmpeg", "-y", "-i", str(out_path), "-b:a", "192k", str(mp3_path)],
                check=True,
                capture_output=True,
            )

    elapsed = round(time.time() - t0, 2)
    return {
        "status": "success",
        "output_path": str(out_path),
        "sample_rate": model.sampling_rate,
        "elapsed_s": elapsed,
    }


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8001, log_level="warning")
