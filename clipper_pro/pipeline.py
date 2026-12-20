"""
Master Pipeline for Podcast Clipper Pro
Orchestrates Face Tracking, Audio Analysis, Transcription, Emoji Injection, and Rendering.
"""

import sys
import json
import shutil
import subprocess
from pathlib import Path
from typing import Optional, Dict

BASE_DIR = Path(__file__).resolve().parent.parent
INPUT_DIR = BASE_DIR / "input"
OUTPUT_DIR = BASE_DIR / "output"
PUBLIC_DIR = BASE_DIR / "public"

from clipper_pro.face_tracker import get_face_track
from clipper_pro.audio_analyzer import analyze_audio
from clipper_pro.emoji_annotator import annotate_words_with_emojis
from clipper_pro.presets import get_preset, PRESETS
from clipper_pro.hook_finder import find_top_clips
from clipper_pro.subtitle_detector import detect_burned_in_subtitles


def run_pipeline(
    video_path: Path,
    preset_name: str = "hormozi",
    max_duration: float = 60.0,
    output_name: Optional[str] = None,
    engine: str = "remotion",
    custom_title: Optional[str] = None,
    caption_mode: str = "auto",
    character_type: str = "tekotok",
    scene_style: str = "room",
    show_video_window: bool = True,
    script_text: Optional[str] = None,
    bgm_mode: str = "lofi",
    accent_theme: str = "auto"
) -> Path:
    print("\n" + "="*60)
    print(f"🚀 MEMULAI PROSES CLIPPER PRO (Preset: {preset_name.upper()}, Engine: {engine.upper()})")
    print(f"📁 Video Sumber: {video_path.name}")
    print("="*60)

    try:
        if isinstance(max_duration, str):
            if max_duration.endswith(".mp4") and output_name is None:
                output_name = max_duration
                max_duration = 60.0
            else:
                max_duration = float(max_duration)
    except Exception:
        max_duration = 60.0

    preset = get_preset(preset_name)

    # 1. Salin ke public untuk staticFile
    public_video_name = f"clip_{video_path.name}"
    public_target = PUBLIC_DIR / public_video_name
    shutil.copy2(video_path, public_target)

    # 2. Ekstrak audio WAV
    temp_wav = BASE_DIR / "temp_pro_audio.wav"
    print("\n🎵 [1/5] Mengekstrak audio resolusi tinggi (16kHz PCM)...")
    cmd_audio = [
        "ffmpeg", "-y", "-i", str(video_path),
        "-vn", "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1",
        str(temp_wav)
    ]
    subprocess.run(cmd_audio, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)

    # 3. Audio analysis (Waveform envelope)
    print("📊 [2/5] Menganalisis amplifikasi suara & visualizer waveform...")
    audio_data = analyze_audio(temp_wav, max_duration=max_duration, fps=30)
    clip_duration = audio_data["duration"]

    # 3b. Audio Loudness Normalization (-16 LUFS) + 0.3s Fade-In/Fade-Out (video stream-copy)
    fade_out_start = max(0.2, clip_duration - 0.3)
    norm_tmp = PUBLIC_DIR / f"_norm_{public_video_name}"
    try:
        print("🔊 Menormalkan loudness audio (-16 LUFS) + fade-in/fade-out 0.3s...")
        cmd_norm = [
            "ffmpeg", "-y", "-i", str(video_path),
            "-c:v", "copy",
            "-af", f"loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=in:st=0:d=0.3,afade=t=out:st={fade_out_start:.2f}:d=0.3",
            "-c:a", "aac", "-b:a", "192k",
            str(norm_tmp)
        ]
        subprocess.run(cmd_norm, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
        shutil.move(str(norm_tmp), str(public_target))
    except Exception:
        if norm_tmp.exists():
            norm_tmp.unlink()

    # 4. Smart Face Tracking
    print("👁️ [3/5] Mendeteksi wajah & mengalkulasi kamera auto-centering...")
    face_data = get_face_track(video_path, max_duration=clip_duration)
    face_track = face_data.get("track_points", [])
    print(f"   -> Terdeteksi {len(face_track)} frame track points (Aspek rasio: {face_data['aspect_ratio']})")

    # 5. Faster-Whisper Transcription & Emoji Injection
    print("🎙️ [4/5] Mentranskripsi AI kata-per-kata & menambahkan emoji viral...")
    try:
        import os
        try:
            import nvidia.cublas, nvidia.cudnn
            cublas_bin = os.path.join(nvidia.cublas.__path__[0], 'bin')
            cudnn_bin = os.path.join(nvidia.cudnn.__path__[0], 'bin')
            if hasattr(os, "add_dll_directory"):
                os.add_dll_directory(cublas_bin)
                os.add_dll_directory(cudnn_bin)
            os.environ['PATH'] = cublas_bin + os.pathsep + cudnn_bin + os.pathsep + os.environ.get('PATH', '')
        except Exception:
            pass

        from faster_whisper import WhisperModel
        import ctranslate2

        device = "cuda" if ctranslate2.get_cuda_device_count() > 0 else "cpu"
        compute_type = "float16" if device == "cuda" else "int8"
        print(f"   -> Menggunakan akselerasi hardware: {device.upper()} ({compute_type})")

        try:
            model = WhisperModel("base", device=device, compute_type=compute_type)
            segments, info = model.transcribe(str(temp_wav), word_timestamps=True)
        except Exception as cuda_err:
            print(f"⚠️ CUDA init error ({cuda_err}), fallback ke CPU multi-thread...")
            model = WhisperModel("base", device="cpu", compute_type="int8", cpu_threads=8)
            segments, info = model.transcribe(str(temp_wav), word_timestamps=True)

        raw_words = []
        full_text_list = []
        for segment in segments:
            if segment.start > clip_duration:
                break
            full_text_list.append(segment.text.strip())
            if segment.words:
                for w in segment.words:
                    if w.start <= clip_duration:
                        raw_words.append({
                            "text": w.word.strip(),
                            "start": round(w.start, 2),
                            "end": round(min(w.end, clip_duration), 2)
                        })

        if custom_title and custom_title.strip():
            title = custom_title.strip().upper()
        elif full_text_list:
            words_t = " ".join(full_text_list[:2]).split()
            built = []
            for wt in words_t:
                if sum(len(x) + 1 for x in built) + len(wt) > 42:
                    break
                built.append(wt)
            title = " ".join(built).upper() if built else "PODCAST HIGHLIGHT"
        else:
            title = "PODCAST HIGHLIGHT"
    except Exception as e:
        print(f"⚠️ Whisper fallback: {e}")
        raw_words = [
            {"text": "SUKSES", "start": 0.5, "end": 1.2},
            {"text": "BISNIS", "start": 1.3, "end": 2.0},
            {"text": "DAN", "start": 2.1, "end": 2.5},
            {"text": "KONSISTENSI", "start": 2.6, "end": 3.6},
            {"text": "ERA", "start": 3.7, "end": 4.1},
            {"text": "DIGITAL", "start": 4.2, "end": 5.0},
        ]
        title = "PODCAST CLIPPER PRO"
    finally:
        if temp_wav.exists():
            temp_wav.unlink()

    # Jika berasal dari script_text (AI Script / Motion Explainer), pakai SequenceMatcher ke timestamp Whisper
    # agar 0% typo & 100% sinkron dengan jeda bicara asli (tidak lari lebih cepat dari suara!)
    if script_text and script_text.strip() and raw_words:
        import difflib
        script_tokens = [tok.strip() for tok in script_text.strip().split() if tok.strip()]
        if script_tokens:
            w_norm = [w["text"].strip(".,!?\"'-:;").lower() for w in raw_words]
            s_norm = [t.strip(".,!?\"'-:;").lower() for t in script_tokens]
            sm = difflib.SequenceMatcher(None, w_norm, s_norm, autojunk=False)
            aligned = []
            for tag, i1, i2, j1, j2 in sm.get_opcodes():
                if tag == "equal":
                    for wi, sj in zip(range(i1, i2), range(j1, j2)):
                        aligned.append({
                            "text": script_tokens[sj],
                            "start": raw_words[wi]["start"],
                            "end": raw_words[wi]["end"],
                        })
                elif tag == "replace":
                    t_start = raw_words[i1]["start"]
                    t_end = raw_words[i2 - 1]["end"]
                    span = max(0.15, t_end - t_start)
                    sub = script_tokens[j1:j2]
                    wts = [max(2, len(x.strip(".,!?"))) for x in sub]
                    tot = float(sum(wts))
                    cur = t_start
                    for tok, wt in zip(sub, wts):
                        dw = span * (wt / tot)
                        aligned.append({"text": tok, "start": round(cur, 2), "end": round(cur + dw, 2)})
                        cur += dw
                elif tag == "insert":
                    t_start = aligned[-1]["end"] if aligned else (raw_words[i1]["start"] if i1 < len(raw_words) else 0.1)
                    t_end = raw_words[i1]["start"] if i1 < len(raw_words) else min(clip_duration, t_start + 0.4 * (j2 - j1))
                    if t_end <= t_start:
                        t_end = min(clip_duration, t_start + 0.35 * (j2 - j1))
                    span = max(0.15, t_end - t_start)
                    sub = script_tokens[j1:j2]
                    dw = span / max(1, len(sub))
                    cur = t_start
                    for tok in sub:
                        aligned.append({"text": tok, "start": round(cur, 2), "end": round(cur + dw, 2)})
                        cur += dw
                # tag == "delete": drop Whisper hallucinations like leading "Sonal," / "Channel,"
            if aligned:
                raw_words = aligned
                print(f"   ✅ Sinkronisasi SequenceMatcher aktif ({len(raw_words)} kata presisi, 100% ikut jeda suara).")

    # Anotasi emoji & keyword emphasis
    annotated_words = annotate_words_with_emojis(raw_words)
    emoji_count = sum(1 for w in annotated_words if w.get("emoji"))
    print(f"   -> Selesai! {len(annotated_words)} kata terindeks, {emoji_count} viral emoji disematkan.")

    # 5b. Deteksi burned-in subtitle di video sumber agar tidak double subtitle
    has_burned_subs = False
    sub_reason = ""
    if caption_mode == "auto":
        has_burned_subs, sub_reason = detect_burned_in_subtitles(str(video_path))
        if has_burned_subs:
            print(f"   ⚠️ Terdeteksi subtitle bawaan di video YouTube ({sub_reason}) -> Subtitle tambahan dinonaktifkan otomatis agar tidak double!")
        else:
            print(f"   ✅ Video bersih tanpa subtitle bawaan ({sub_reason}) -> Menampilkan kinetic subtitle.")
        hide_captions = has_burned_subs
    elif caption_mode == "off":
        hide_captions = True
        print("   🔇 Subtitle tambahan dimatikan oleh pengguna.")
    else:
        hide_captions = False
        print("   📝 Subtitle tambahan dipaksa tampil (mode: always).")

    # 6. Render
    print("\n🎬 [5/5] Merender video 9:16 vertikal kualitas HD (1080x1920, CRF 18)...")
    if not output_name:
        output_name = f"pro_{preset_name}_{video_path.stem}.mp4"
    out_file = OUTPUT_DIR / output_name

    props = {
        "videoSrc": public_video_name,
        "title": title,
        "durationInSeconds": round(clip_duration, 1),
        "words": annotated_words,
        "preset": preset,
        "waveform": audio_data["waveform"],
        "faceTrack": face_track,
        "hideCaptions": hide_captions,
        "hasBurnedInSubtitles": has_burned_subs,
        "characterType": character_type,
        "sceneStyle": scene_style,
        "showVideoWindow": show_video_window,
        "bgmMode": bgm_mode,
        "accentTheme": accent_theme
    }

    props_path = BASE_DIR / "props_pro.json"
    with open(props_path, "w", encoding="utf-8") as f:
        json.dump(props, f, indent=2, ensure_ascii=False)

    comp_id = "MotionExplainer" if preset_name.lower() == "motion_explainer" else "PodcastClip"
    cpu_threads = str(min(8, max(4, os.cpu_count() or 6)))
    render_cmd = [
        "npx.cmd" if sys.platform == "win32" else "npx",
        "remotion", "render",
        "src/index.ts",
        comp_id,
        str(out_file),
        f"--props={str(props_path)}",
        "--crf=18",
        f"--concurrency={cpu_threads}"
    ]

    from clipper_pro.live_logger import run_logged_subprocess
    run_logged_subprocess(render_cmd, check=True)

    print("\n" + "="*60)
    print("🎉 SELESAI DENGAN SEMPURNA!")
    print(f"📁 Video Tersimpan di: {out_file}")
    print("="*60 + "\n")
    return out_file
