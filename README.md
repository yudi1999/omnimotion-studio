# OmniMotion AI Studio

Programmatic **60 FPS Video & 2D/3D Animation Rendering Engine** built with **Remotion (React/TypeScript)** and a **Python Automation Pipeline** — powering video generation and clipping workflows for [**@podkabar**](https://www.youtube.com/@podkabar).

> **Note:** This public repository contains the **clean base rendering engine and UI dashboard** (no private voice models, audio files, rendered `.mp4` outputs, or API keys included).

---

## Key Capabilities

### 1. Remotion Video & Animation Scenes (`src/`)
- **`AnimeStudio.tsx` & `AnimeStudioV2.tsx`** — 60 FPS animated studio with active speaker close-up, spotlight dimming, dynamic character aura, and Hero Bento callouts.
- **`PodtoonStudio.tsx` & `PodtoonStudioV2.tsx`** — Expressive cartoon studio with lip-sync / character rigs (`PodtoonCharacter.tsx`, `PodtoonCharacterV2.tsx`).
- **`CartoonStory.tsx` & `TekotokStory.tsx` / `TekotokPelopor.tsx`** — Narrative & storytelling 2D animation templates.
- **`MotionExplainer.tsx` & `ViralMotionVideo.tsx`** — Motion-graphic explainers, kinetic typography, and short-form vertical compositions.
- **`PodcastClip.tsx`, `QuoteStatus.tsx`, & `PodcastThumbnail.tsx`** — Automated podcast clipping, quote cards, and thumbnail compositions.

### 2. Modular Visual Components (`src/components/`)
- **Characters & Stages:** `CartoonCharacter.tsx`, `CartoonTekotok.tsx`, `StudioCharacter.tsx`, `StudioBackground.tsx`, `Podcast3DStage.tsx`, `PodcastMotionStage.tsx`, `PerspectiveGrid.tsx`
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
```bash
# 1. Clone the repository
git clone https://github.com/yudi1999/omnimotion-studio.git
cd omnimotion-studio

# 2. Install Remotion / Node dependencies
npm install

# 3. Set environment variables (create a .env file)
# GROQ_API_KEY=your_groq_api_key_here

# 4. Launch the Web Dashboard
python dashboard.py
```

---

## Author & Showcase
- **Builder & Creator:** Yudi Pratama
- **YouTube Channel:** [youtube.com/@podkabar](https://www.youtube.com/@podkabar)
- **Portfolio:** [github.com/yudi1999/projectportoyudi](https://github.com/yudi1999/projectportoyudi)
