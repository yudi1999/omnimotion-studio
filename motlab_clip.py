"""
Automated Podcast Clipper Pipeline with MOTLAB
1. Detect video in input/ or podcast-motlab/footage/
2. Transcribe word-level timestamps using faster-whisper
3. Inject transcript and video into motlab 9:16 scene
4. Render to MP4 or open interactive review viewer
"""

import os
import sys
import json
import shutil
import subprocess
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
PROJECT_DIR = BASE_DIR / "podcast-motlab"
FOOTAGE_DIR = PROJECT_DIR / "footage"
SCENES_DIR = PROJECT_DIR / "scenes"
OUT_DIR = PROJECT_DIR / "out"
INPUT_DIR = BASE_DIR / "input"

FOOTAGE_DIR.mkdir(parents=True, exist_ok=True)
SCENES_DIR.mkdir(parents=True, exist_ok=True)
OUT_DIR.mkdir(parents=True, exist_ok=True)


def get_video_duration(video_path: Path) -> float:
    cmd = [
        "ffprobe", "-v", "error",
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
        "-vn", "-acodec", "pcm_s16le",
        "-ar", "16000", "-ac", "1",
        str(audio_output)
    ]
    subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)


def transcribe(audio_path: Path, max_duration: float = 60.0):
    print("🎙️ Memproses transkripsi otomatis kata-per-kata dengan Faster-Whisper...")
    from faster_whisper import WhisperModel
    model = WhisperModel("base", device="cpu", compute_type="int8")
    segments, info = model.transcribe(str(audio_path), word_timestamps=True)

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
                        "text": w.word.strip().upper(),
                        "start": round(w.start, 2),
                        "end": round(min(w.end, max_duration), 2)
                    })

    title = " ".join(full_text[:2])[:40].upper() if full_text else "PODCAST CLIP"
    return words_list, title


def generate_scene_html(video_filename: str, title: str, duration: float, words: list) -> str:
    words_json = json.dumps(words, indent=2, ensure_ascii=False)
    return f"""<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>01 Podcast Clip</title>
  <style>body {{ margin: 0; background: #000; overflow: hidden; }}</style>
</head>
<body>
<canvas id="c"></canvas>
<script type="module">
const q = new URLSearchParams(location.search);
const S = parseFloat(q.get('scale') || '1');
const W = 1080, H = 1920;
const cv = document.getElementById('c');
cv.width = W * S;
cv.height = H * S;
const ctx = cv.getContext('2d');

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = x => 1 - Math.pow(1 - clamp(x), 3);
const prog = (t, a, b) => clamp((t - a) / (b - a));

const WORDS = {words_json};
const TITLE = "{title}";
const TOTAL = {duration};
window.TOTAL = TOTAL;

let clip;
window.ready = (async () => {{
  const {{ openFootage }} = await import('/__motlab/footage.js');
  clip = await openFootage('../footage/{video_filename}');
}})();

window.renderAt = async (t) => {{
  await window.ready;
  ctx.setTransform(S, 0, 0, S, 0, 0);

  const f = await clip.frame(Math.min(t, TOTAL - 0.05));

  // 1. Ambient Blurred Backdrop
  ctx.save();
  ctx.filter = 'blur(45px) brightness(0.35) saturate(1.4)';
  f.draw(ctx, -100, -100, W + 200, H + 200);
  ctx.restore();

  // Dark vignette gradient
  const grad = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 900);
  grad.addColorStop(0, 'rgba(0,0,0,0.2)');
  grad.addColorStop(1, 'rgba(0,0,0,0.75)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // 2. Speaker Frame (Centered 16:9 box with rounded corners and drop shadow)
  const boxW = 960;
  const boxH = 640;
  const boxX = (W - boxW) / 2;
  const boxY = (H - boxH) / 2 - 60;
  const radius = 28;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 45;
  ctx.shadowOffsetY = 20;

  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, radius);
  ctx.fillStyle = '#111';
  ctx.fill();

  ctx.clip();
  ctx.shadowColor = 'transparent';
  f.draw(ctx, boxX, boxY, boxW, boxH);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, radius);
  ctx.stroke();
  ctx.restore();

  // 3. Top Hook Banner
  const hookIntro = ease(prog(t, 0.1, 0.8));
  ctx.save();
  ctx.translate(0, (1 - hookIntro) * -80);
  ctx.globalAlpha = hookIntro;

  const badgeText = "✦ PODCAST HIGHLIGHT";
  ctx.font = '800 22px "Segoe UI", sans-serif';
  const badgeW = ctx.measureText(badgeText).width + 48;
  const badgeX = (W - badgeW) / 2;
  const badgeY = 160;

  ctx.fillStyle = '#FF007A';
  ctx.beginPath();
  ctx.roundRect(badgeX, badgeY, badgeW, 44, 22);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, W / 2, badgeY + 22);

  ctx.font = '900 42px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 15;
  ctx.shadowOffsetY = 4;
  ctx.fillText(TITLE, W / 2, badgeY + 95);
  ctx.restore();

  // 4. Kinetic Pop-Up Captions (Hormozi Bouncy Style)
  const CHUNK_SIZE = 4;
  let activeChunk = null;
  for (let i = 0; i < WORDS.length; i += CHUNK_SIZE) {{
    const chunk = WORDS.slice(i, i + CHUNK_SIZE);
    const start = chunk[0].start;
    const end = chunk[chunk.length - 1].end + 0.3;
    if (t >= start && t <= end) {{
      activeChunk = chunk;
      break;
    }}
  }}

  if (activeChunk) {{
    ctx.save();
    ctx.font = '900 62px "Impact", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    const wordWidths = activeChunk.map(w => ctx.measureText(w.text).width);
    const gap = 20;
    const totalW = wordWidths.reduce((a, b) => a + b, 0) + (activeChunk.length - 1) * gap;
    let currX = (W - totalW) / 2;
    const captionY = H - 380;

    for (let i = 0; i < activeChunk.length; i++) {{
      const w = activeChunk[i];
      const wW = wordWidths[i];
      const isCurrent = t >= w.start && t <= w.end;
      const isPast = t > w.end;

      let scale = 1;
      if (isCurrent) {{
        const wordP = prog(t, w.start, w.start + 0.12);
        scale = 1 + 0.22 * Math.sin(wordP * Math.PI);
      }}

      ctx.save();
      const wordCenterX = currX + wW / 2;
      ctx.translate(wordCenterX, captionY);
      ctx.scale(scale, scale);

      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 12;
      ctx.lineJoin = 'round';
      ctx.strokeText(w.text, 0, 0);

      if (isCurrent) {{
        ctx.fillStyle = '#FFE600';
        ctx.shadowColor = 'rgba(255, 230, 0, 0.9)';
        ctx.shadowBlur = 25;
      }} else if (isPast) {{
        ctx.fillStyle = '#FFFFFF';
        ctx.shadowColor = 'transparent';
      }} else {{
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.shadowColor = 'transparent';
      }}
      ctx.fillText(w.text, 0, 0);
      ctx.restore();

      currX += wW + gap;
    }}
    ctx.restore();
  }}

  // 5. Bottom Progress Bar
  const progress = clamp(t / TOTAL);
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.fillRect(0, H - 14, W, 14);

  const pGrad = ctx.createLinearGradient(0, 0, W, 0);
  pGrad.addColorStop(0, '#FF007A');
  pGrad.addColorStop(0.5, '#7928CA');
  pGrad.addColorStop(1, '#00DFD8');
  ctx.fillStyle = pGrad;
  ctx.shadowColor = '#00DFD8';
  ctx.shadowBlur = 12;
  ctx.fillRect(0, H - 14, W * progress, 14);
  ctx.restore();
}};
</script>
</body>
</html>
"""


def main():
    # Cek video
    video_files = list(INPUT_DIR.glob("*.mp4")) + list(INPUT_DIR.glob("*.mov")) + list(INPUT_DIR.glob("*.mkv"))
    if video_files:
        target_video = video_files[0]
    else:
        target_video = FOOTAGE_DIR / "podcast.mp4"
        if not target_video.exists():
            print("❌ Tidak menemukan video di input/ atau podcast-motlab/footage/")
            sys.exit(1)

    print(f"🎬 Memproses video dengan MOTLAB: {target_video.name}")

    # Copy video ke footage/
    dest_video = FOOTAGE_DIR / target_video.name
    if target_video.resolve() != dest_video.resolve():
        shutil.copy2(target_video, dest_video)

    duration = get_video_duration(dest_video)
    clip_duration = min(duration, 60.0)

    # Ekstrak audio & transkripsi
    temp_audio = BASE_DIR / "temp_motlab_audio.wav"
    extract_audio(dest_video, temp_audio)
    try:
        words, title = transcribe(temp_audio, max_duration=clip_duration)
    except Exception as e:
        print(f"⚠️ Transkripsi fallback: {e}")
        words = [
            {"text": "OTOMATISASI", "start": 0.5, "end": 1.2},
            {"text": "PODCAST", "start": 1.3, "end": 2.0},
            {"text": "MOTLAB", "start": 2.1, "end": 3.0},
            {"text": "MOTION", "start": 3.1, "end": 4.0},
            {"text": "KEREN", "start": 4.1, "end": 5.0},
        ]
        title = "AUTOMATED PODCAST MOTLAB"
    finally:
        if temp_audio.exists():
            temp_audio.unlink()

    # Generate scene HTML
    scene_code = generate_scene_html(dest_video.name, title, clip_duration, words)
    scene_file = SCENES_DIR / "01-clip.html"
    scene_file.write_text(scene_code, encoding="utf-8")

    # Update project.json
    project_json = {
        "fps": 30,
        "scenes": ["scenes/01-clip.html"],
        "audio": [
            {
                "file": f"footage/{dest_video.name}",
                "start": 0,
                "volume": 1
            }
        ]
    }
    (PROJECT_DIR / "project.json").write_text(json.dumps(project_json, indent=2), encoding="utf-8")

    print("\n" + "="*55)
    print("✨ Scene MOTLAB Berhasil Dibuat!")
    print(f"🔗 Buka viewer di browser: http://127.0.0.1:4173/p/podcast-motlab/")
    print(f"💡 Anda bisa review frame-per-frame, beri catatan, atau klik Export!")
    print("="*55)


if __name__ == "__main__":
    main()
