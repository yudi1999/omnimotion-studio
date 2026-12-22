# OmniMotion AI Studio

Programmatic **60 FPS Video & 2D/3D Animation Rendering Engine** built with **Remotion (React/TypeScript)** and a **Python Automation Pipeline** — powering video generation and clipping workflows for [**@podkabar**](https://www.youtube.com/@podkabar).

> **Note:** This public repository contains the **clean base rendering engine and UI dashboard** (no private voice models, audio files, rendered `.mp4` outputs, or API keys included).

---

## Key Capabilities

### 1. Remotion Video & Animation Scenes (`src/`)
- **`AnimeStudio.tsx` & `AnimeStudioV2.tsx`** — 60 FPS animated studio with active speaker close-up, spotlight dimming, dynamic character aura, and Hero Bento callouts.
- **`PodtoonStudio.tsx` & `PodtoonStudioV2.tsx`** — Expressive cartoon studio with lip-sync / character rigs (`PodtoonCharacter.tsx`, `PodtoonCharacterV2.tsx`).
- **`CartoonStory.tsx` & `ComicStory.tsx` / `PioneerStory.tsx`** — Narrative & storytelling 2D animation templates.
- **`MotionExplainer.tsx` & `ViralMotionVideo.tsx`** — Motion-graphic explainers, kinetic typography, and short-form vertical compositions.
- **`PodcastClip.tsx`, `QuoteStatus.tsx`, & `PodcastThumbnail.tsx`** — Automated podcast clipping, quote cards, and thumbnail compositions.

### 2. Modular Visual Components (`src/components/`)
- **Characters & Stages:** `CartoonCharacter.tsx`, `CartoonAvatar.tsx`, `StudioCharacter.tsx`, `StudioBackground.tsx`, `Podcast3DStage.tsx`, `PodcastMotionStage.tsx`, `PerspectiveGrid.tsx`
- **Motion & Data Overlays:** `DynamicCaptions.tsx`, `AudioVisualizer.tsx`, `NewsClipCutaway.tsx`, `AnimatedPanicMeter.tsx`, `CartoonTopicBoard.tsx`, `StoryIllustration.tsx`, `AiMotionOverlay.tsx`, `BRollOverlay.tsx`, `HookBanner.tsx`, `SpeakerFrame.tsx`, `SpeedLines.tsx`, `ProgressBar.tsx`

### 3. Python Pipeline & Web Dashboard (`clipper_pro/` & root)
- **`dashboard.py` + `templates/` + `static/`** — Web control panel to configure scripts, scenes, presets, and trigger renders.
- **`clipper_pro/anime_studio.py` & `pipeline.py`** — End-to-end orchestration from script/audio analysis to Remotion props generation (`props.json`).
- **`clipper_pro/script_generator.py` & `caption_generator.py`** — AI script structuring and word-level caption/hook generation (`hook_finder.py`, `subtitle_detector.py`, `emoji_annotator.py`).
- **`clipper_pro/face_tracker.py` & `audio_analyzer.py`** — Smart framing and audio waveform/energy analysis.
- **CLI Entrypoints:** `auto_clip.py`, `auto_clip_pro.py`, `motlab_clip.py`, `create_showcase.py`.

---

## Quick Start (Local Setup)

### Prerequisites
- **Node.js** 18+ (for Remotion rendering)
- **Python** 3.10+ (for pipeline & dashboard)
- **FFmpeg** installed and available in `PATH`

### Installation & Run

#### Windows (PowerShell)
```powershell
# 0. (If needed) Install Node.js, Python, and FFmpeg via winget, then restart PowerShell
winget install OpenJS.NodeJS.LTS
winget install Python.Python.3.12
winget install Gyan.FFmpeg

# 1. Clone the repository
git clone https://github.com/yudi1999/omnimotion-studio.git
cd omnimotion-studio

# 2. Install Remotion / Node dependencies
npm install

# 3. Create & activate Python virtual environment, then install dependencies
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# 4. Configure environment variables
Copy-Item .env.example .env
# Open .env and fill in GROQ_API_KEY (or compatible OpenAI-format router key)

# 5. Launch the Web Dashboard (opens on http://127.0.0.1:8000)
python dashboard.py
```

> **Windows Note:** If `.\.venv\Scripts\Activate.ps1` is blocked by execution policy, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, or run `.\.venv\Scripts\python.exe dashboard.py` directly. Copy the `OMNIMOTION_API_KEY` printed in the terminal when logging into the dashboard UI.

#### macOS / Linux (Bash)
```bash
# 1. Clone the repository
git clone https://github.com/yudi1999/omnimotion-studio.git
cd omnimotion-studio

# 2. Install Remotion / Node dependencies
npm install

# 3. Create & activate Python virtual environment, then install dependencies
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# 4. Configure environment variables
cp .env.example .env
# Edit .env and add your GROQ_API_KEY (or compatible OpenAI-format router key)

# 5. Launch the Web Dashboard (opens on http://127.0.0.1:8000)
python dashboard.py
```

> **Optional Local GPU Voice Modules:** `clipper_pro/voice_studio_worker.py`, `clipper_pro/f5_worker.py`, and `clipper_pro/rvc_voice_engine.py` are optional bridges for external local voice-cloning setups (`voice_studio/.venv`, `omnivoice`, `f5-tts`). The core dashboard, Edge-TTS synthesis, and Remotion rendering pipeline work without them.

---

## Hardware & Render Performance Tiers

Remotion renders frames via headless Chromium + FFmpeg, while optional local voice-cloning (`VoiceStudio` / `F5-TTS` / `RVC`) uses PyTorch CUDA. Choose the tier that matches your target workflow:

| Tier | CPU | RAM | GPU (VRAM) | Storage | What Runs Smoothly |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Entry / Minimum** *(2D + Cloud TTS)* | 4-core / 8-thread (Intel i5 Gen 10+ / Ryzen 5 3500U+) | **8 GB** *(close heavy apps while rendering)* | Integrated GPU (iGPU) | 10 GB free SSD | Web Dashboard, `Edge-TTS` + Groq LLM script gen, 2D scenes (`QuoteStatus`, `PodcastClip`, `CartoonStory`) at **30 FPS / 1080p** (slower render, ~2–4× real-time). |
| **2. Recommended** *(Stable 60 FPS + 3D Stage)* | 6–8 cores (Intel i5/i7 Gen 12+ / Ryzen 5 5600+ / Apple M1+) | **16 GB** | Dedicated GPU **4–6 GB VRAM** (e.g., GTX 1650 / RTX 3050) | 20 GB+ NVMe SSD | Smooth **60 FPS 1080p** rendering for `AnimeStudio`, `PodtoonStudio`, `MotionExplainer`, `Podcast3DStage` (Three.js), plus **local GPU voice cloning** (RTX 3050+ CUDA). |
| **3. Pro / Heavy Batch** *(Multi-Scene & 4K)* | 8–16+ cores (Intel i7/i9 Gen 13+ / Ryzen 7/9 7700+ / Apple M2/M3 Pro+) | **32 GB+** | **8–12+ GB VRAM** (RTX 3060 / 4060 Ti / 4070+) | 50 GB+ NVMe SSD | Fast parallel Remotion concurrency, long multi-scene `AnimeStudioV2` films, high-bitrate 60 FPS / 4K exports, and simultaneous LLM + GPU TTS workers without thermal throttling. |

> **Tips for Lower-Spec Laptops (8 GB RAM / iGPU):**
> - Render **2D compositions** at `30 FPS` instead of `60 FPS` and lower `--concurrency` (e.g. `1` or `2` workers) to prevent Chromium out-of-memory crashes.
> - Use **Edge-TTS** instead of local PyTorch voice workers.

---

## Author & Showcase
- **Builder & Creator:** Yudi Pratama
- **YouTube Channel:** [youtube.com/@podkabar](https://www.youtube.com/@podkabar)
- **Portfolio:** [github.com/yudi1999/projectportoyudi](https://github.com/yudi1999/projectportoyudi)
