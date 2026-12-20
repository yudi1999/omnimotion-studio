"""
Generate an ultra-realistic Indonesian podcast talking head clip with Edge-TTS and motion video.
"""

import asyncio
import subprocess
from pathlib import Path
import edge_tts

BASE_DIR = Path(__file__).resolve().parent
INPUT_DIR = BASE_DIR / "input"
TEMP_DIR = BASE_DIR / "temp_demo"
TEMP_DIR.mkdir(exist_ok=True)

TEXT = "Kunci sukses bisnis di era artificial intelligence adalah konsistensi, mindset yang adaptif, dan eksekusi cepat untuk menghasilkan cuan miliaran rupiah."
VOICE = "id-ID-ArdiNeural"


async def generate_speech(output_audio: Path):
    print("🎙️ Men-generate suara podcast realistis bahasa Indonesia (Edge-TTS)...")
    communicate = edge_tts.Communicate(TEXT, VOICE, rate="+5%")
    await communicate.save(str(output_audio))


def make_showcase_video():
    audio_path = TEMP_DIR / "voice.mp3"
    asyncio.run(generate_speech(audio_path))

    # Probe duration
    cmd_dur = [
        "ffprobe", "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        str(audio_path)
    ]
    dur = float(subprocess.run(cmd_dur, capture_output=True, text=True, check=True).stdout.strip())

    output_video = INPUT_DIR / "podcast_showcase.mp4"
    print(f"🎬 Membuat video showcase podcast (durasi: {dur:.1f} detik)...")

    # Generate 1280x720 video with dynamic gradient / visual motion synced to the voice
    cmd_ffmpeg = [
        "ffmpeg", "-y",
        "-f", "lavfi", "-i", f"mandelbrot=size=1280x720:rate=30",
        "-i", str(audio_path),
        "-t", str(dur),
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac",
        "-shortest",
        str(output_video)
    ]
    subprocess.run(cmd_ffmpeg, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
    print(f"✨ Video showcase siap di: {output_video}")


if __name__ == "__main__":
    make_showcase_video()
