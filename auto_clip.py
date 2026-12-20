"""
Automated Podcast Clipper Pipeline
1. Scan input/ folder for video
2. Extract audio & transcribe word-by-word with faster-whisper
3. Assemble Remotion props (Hormozi bouncy captions + centered speaker + ambient blur)
4. Headless render 9:16 vertical video to output/
"""

import os
import sys
import json
import shutil
import subprocess
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
INPUT_DIR = BASE_DIR / "input"
OUTPUT_DIR = BASE_DIR / "output"
PUBLIC_DIR = BASE_DIR / "public"

INPUT_DIR.mkdir(exist_ok=True)
OUTPUT_DIR.mkdir(exist_ok=True)
PUBLIC_DIR.mkdir(exist_ok=True)


def get_video_duration(video_path: Path) -> float:
    cmd = [
        "ffprobe",
        "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        str(video_path)
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return float(res.stdout.strip())


def extract_audio(video_path: Path, audio_output: Path):
    print(f"🎵 Mengambil audio dari {video_path.name}...")
    cmd = [
        "ffmpeg", "-y",
        "-i", str(video_path),
        "-vn",
        "-acodec", "pcm_s16le",
        "-ar", "16000",
        "-ac", "1",
        str(audio_output)
    ]
    subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)


def transcribe_audio_words(audio_path: Path, max_duration: float = 60.0):
    print("🎙️ Memproses transkripsi otomatis dengan AI (Faster-Whisper)...")
    from faster_whisper import WhisperModel

    # Gunakan model 'base' atau 'small' agar cepat dan akurat
    model = WhisperModel("base", device="cpu", compute_type="int8")
    segments, info = model.transcribe(
        str(audio_path),
        word_timestamps=True,
        language="id" if info_lang_check(audio_path) == "id" else None
    )

    words_list = []
    full_text = []

    for segment in segments:
        if segment.start > max_duration:
            break
        full_text.append(segment.text.strip())
        if segment.words:
            for w in segment.words:
                if w.start <= max_duration:
                    words_list.append({
                        "text": w.word.strip(),
                        "start": round(w.start, 2),
                        "end": round(min(w.end, max_duration), 2)
                    })

    title = " ".join(full_text[:2])[:45].upper() if full_text else "PODCAST CLIP"
    return words_list, title


def info_lang_check(audio_path: Path) -> str:
    # Default to auto-detect
    return "auto"


def create_demo_video(sample_path: Path):
    """Membuat video demo sample 10 detik dengan background warna dan audio beep jika input kosong"""
    print("🎬 Membuat sampel video podcast untuk pengujian pertama...")
    cmd = [
        "ffmpeg", "-y",
        "-f", "lavfi", "-i", "testsrc=size=1280x720:rate=30",
        "-f", "lavfi", "-i", "sine=frequency=440:duration=10",
        "-t", "10",
        "-pix_fmt", "yuv420p",
        str(sample_path)
    ]
    subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)


def main():
    # Cek file input
    video_files = list(INPUT_DIR.glob("*.mp4")) + list(INPUT_DIR.glob("*.mov")) + list(INPUT_DIR.glob("*.mkv"))

    if not video_files:
        demo_video = INPUT_DIR / "sample_podcast.mp4"
        if not demo_video.exists():
            create_demo_video(demo_video)
        target_video = demo_video
        print(f"ℹ️ Belum ada video yang dimasukkan. Menggunakan sampel: {demo_video.name}")
    else:
        target_video = video_files[0]
        print(f"🎯 Menemukan video: {target_video.name}")

    # Copy video ke public/ agar Remotion bisa membaca staticFile
    public_video_name = "current_clip.mp4"
    public_video_path = PUBLIC_DIR / public_video_name
    shutil.copy2(target_video, public_video_path)

    # Dapatkan durasi
    duration = get_video_duration(target_video)
    clip_duration = min(duration, 60.0)  # Max 60 detik untuk Shorts/Reels/TikTok

    # Ekstrak audio & transkripsi kata
    temp_audio = BASE_DIR / "temp_audio.wav"
    extract_audio(target_video, temp_audio)

    try:
        words, auto_title = transcribe_audio_words(temp_audio, max_duration=clip_duration)
    except Exception as e:
        print(f"⚠️ Transkripsi fallback: {e}")
        words = [
            {"text": "OTOMATISASI", "start": 0.5, "end": 1.2},
            {"text": "PODCAST", "start": 1.3, "end": 2.0},
            {"text": "CLIPPER", "start": 2.1, "end": 3.0},
            {"text": "DENGAN", "start": 3.1, "end": 3.8},
            {"text": "MOTION", "start": 3.9, "end": 4.6},
            {"text": "KEREN", "start": 4.7, "end": 5.5},
        ]
        auto_title = "AUTOMATED PODCAST CLIPPER"
    finally:
        if temp_audio.exists():
            temp_audio.unlink()

    # Siapkan props Remotion
    props = {
        "videoSrc": public_video_name,
        "title": auto_title,
        "durationInSeconds": round(clip_duration, 1),
        "words": words
    }

    props_file = BASE_DIR / "props.json"
    with open(props_file, "w", encoding="utf-8") as f:
        json.dump(props, f, indent=2, ensure_ascii=False)

    print(f"📝 Props siap! Terdeteksi {len(words)} kata untuk animasi caption.")

    # Render video dengan Remotion CLI
    output_filename = f"clip_{target_video.stem}.mp4"
    output_path = OUTPUT_DIR / output_filename

    print("🚀 Merender video vertikal 9:16 (1080x1920) dengan Remotion...")
    render_cmd = [
        "npx.cmd" if sys.platform == "win32" else "npx",
        "remotion", "render",
        "src/index.ts",
        "PodcastClip",
        str(output_path),
        f"--props={str(props_file)}"
    ]

    result = subprocess.run(render_cmd)
    if result.returncode == 0:
        print("\n" + "="*50)
        print(f"🎉 SUKSES! Video clipper selesai dibuat:")
        print(f"📁 Lokasi: {output_path}")
        print("="*50)
    else:
        print("\n❌ Gagal saat rendering Remotion. Cek log di atas.")


if __name__ == "__main__":
    main()
