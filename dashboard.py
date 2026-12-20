"""
Interactive Web Control Dashboard for Podcast Clipper Pro
FastAPI + Modern Dark-Mode Glassmorphism UI
Includes:
- YouTube AI Viral Moment Scanner (Autonomously finds top viral hooks from podcasts)
- YouTube Video Section Downloader (Ultra-fast, anti-timeout)
- AI Script & Idea to Video Generator
- Local File Selection & Direct Render
"""

import os
import re
import sys
import json
import hmac
import hashlib
import secrets
import shutil
import threading
import time
import uuid
import asyncio
import subprocess

# Suppress flashing CMD windows on Windows for ffmpeg/ffprobe/npx subprocesses
if sys.platform == 'win32':
    _orig_popen = subprocess.Popen
    class _NoWindowPopen(_orig_popen):
        def __init__(self, *args, **kwargs):
            kwargs.setdefault('creationflags', 0)
            kwargs['creationflags'] |= getattr(subprocess, 'CREATE_NO_WINDOW', 0x08000000)
            if 'startupinfo' not in kwargs or kwargs['startupinfo'] is None:
                si = subprocess.STARTUPINFO()
                si.dwFlags |= subprocess.STARTF_USESHOWWINDOW
                si.wShowWindow = 0
                kwargs['startupinfo'] = si
            super().__init__(*args, **kwargs)
    subprocess.Popen = _NoWindowPopen
from pathlib import Path
from pydantic import BaseModel
from typing import Optional, List
from fastapi import FastAPI, Request, UploadFile, File, Form, BackgroundTasks
from fastapi.responses import HTMLResponse, JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware

BASE_DIR = Path(__file__).resolve().parent
INPUT_DIR = BASE_DIR / "input"
OUTPUT_DIR = BASE_DIR / "output"
PUBLIC_DIR = BASE_DIR / "public"
AUDIO_ANIM_DIR = PUBLIC_DIR / "audio_anim"
AUDIO_ANIM_DIR.mkdir(parents=True, exist_ok=True)

from clipper_pro.pipeline import run_pipeline
from clipper_pro.presets import PRESETS
from clipper_pro.youtube_downloader import (
    get_youtube_info, 
    download_youtube_video, 
    scan_youtube_viral_moments
)
from clipper_pro.script_generator import generate_viral_script, create_video_from_script
from clipper_pro.live_logger import (
    install_stdio_tee,
    get_logs,
    clear_logs,
    append_log,
    run_logged_subprocess,
)

install_stdio_tee()


def _load_or_create_api_key() -> str:
    """Load OMNIMOTION_API_KEY from env or persistent local secret file so auth is fail-closed."""
    env_key = os.getenv("OMNIMOTION_API_KEY", "").strip()
    if env_key:
        return env_key
    key_file = BASE_DIR / ".omnimotion_api_key"
    if key_file.exists():
        saved = key_file.read_text(encoding="utf-8").strip()
        if saved:
            return saved
    generated = secrets.token_urlsafe(24)
    key_file.write_text(generated, encoding="utf-8")
    return generated


OMNIMOTION_API_KEY = _load_or_create_api_key()
_SESSION_COOKIE_NAME = "omnimotion_session"


def _sign_session_token(api_key: str) -> str:
    payload = "omnimotion_auth"
    sig = hmac.new(api_key.encode("utf-8"), payload.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{payload}.{sig}"


def _verify_auth_request(request: Request) -> bool:
    provided_key = (request.headers.get("X-API-Key") or "").strip()
    if not provided_key:
        auth_header = (request.headers.get("Authorization") or "").strip()
        if auth_header.lower().startswith("bearer "):
            provided_key = auth_header[7:].strip()
    if provided_key and hmac.compare_digest(provided_key, OMNIMOTION_API_KEY):
        return True
    session_cookie = (request.cookies.get(_SESSION_COOKIE_NAME) or "").strip()
    expected_cookie = _sign_session_token(OMNIMOTION_API_KEY)
    if session_cookie and hmac.compare_digest(session_cookie, expected_cookie):
        return True
    return False


def _resolve_safe_file(base_dir: Path, filename: str) -> Optional[Path]:
    """Resolve a single-segment filename strictly inside base_dir, blocking path traversal."""
    raw = (filename or "").strip()
    if not raw or ".." in raw or "/" in raw or "\\" in raw:
        return None
    safe_name = Path(raw).name
    if safe_name != raw:
        return None
    base_resolved = base_dir.resolve()
    safe_path = (base_dir / safe_name).resolve()
    if not safe_path.is_relative_to(base_resolved) or not safe_path.is_file():
        return None
    return safe_path


app = FastAPI(title="OmniMotion AI Studio - Video & Anime Animation Engine")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def api_auth_middleware(request: Request, call_next):
    if request.method != "OPTIONS" and request.url.path.startswith("/api/"):
        if request.url.path in ("/api/auth/status", "/api/auth/login", "/api/auth/logout"):
            return await call_next(request)
        if not _verify_auth_request(request):
            return JSONResponse(
                {"status": "error", "error": "Unauthorized: API key atau session valid diperlukan"},
                status_code=401,
            )
    return await call_next(request)


STATIC_DIR = BASE_DIR / "static"
TEMPLATES_DIR = BASE_DIR / "templates"
STATIC_DIR.mkdir(exist_ok=True)
TEMPLATES_DIR.mkdir(exist_ok=True)
app.mount("/public", StaticFiles(directory=str(PUBLIC_DIR)), name="public")
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

class YoutubeInfoRequest(BaseModel):
    url: str


class YoutubeScanRequest(BaseModel):
    url: str
    target_duration: float = 60.0


class YoutubeClipRequest(BaseModel):
    url: str
    start_time: str = "00:00"
    duration: float = 60.0
    preset: str = "hormozi"
    custom_title: Optional[str] = None
    caption_mode: str = "auto"


class ScriptGenerateRequest(BaseModel):
    topic: str
    style: str = "hormozi"
    duration_target: str = "30s"


class ScriptRenderRequest(BaseModel):
    text: str
    title: str
    voice: str = "tekotok"
    preset: str = "hormozi"


class AuthLoginRequest(BaseModel):
    api_key: str


@app.get("/api/auth/status")
async def api_auth_status(request: Request):
    return {"authenticated": _verify_auth_request(request)}


@app.post("/api/auth/login")
async def api_auth_login(req: AuthLoginRequest):
    if not hmac.compare_digest((req.api_key or "").strip(), OMNIMOTION_API_KEY):
        return JSONResponse({"status": "error", "error": "Invalid API key"}, status_code=401)
    resp = JSONResponse({"status": "success", "authenticated": True})
    resp.set_cookie(
        key=_SESSION_COOKIE_NAME,
        value=_sign_session_token(OMNIMOTION_API_KEY),
        httponly=True,
        samesite="lax",
        max_age=86400 * 30,
    )
    return resp


@app.post("/api/auth/logout")
async def api_auth_logout():
    resp = JSONResponse({"status": "success", "authenticated": False})
    resp.delete_cookie(_SESSION_COOKIE_NAME)
    return resp


@app.get("/", response_class=HTMLResponse)
async def get_dashboard():
    return (TEMPLATES_DIR / "index.html").read_text(encoding="utf-8")


@app.get("/api/videos")
async def list_videos():
    vids = list(INPUT_DIR.glob("*.mp4")) + list(INPUT_DIR.glob("*.mov")) + list(INPUT_DIR.glob("*.mkv"))
    return {"videos": [v.name for v in vids]}


@app.get("/api/outputs")
async def list_outputs():
    import time
    files = sorted([p for p in OUTPUT_DIR.iterdir() if p.suffix.lower() in {".mp4", ".png"}], key=lambda p: p.stat().st_mtime, reverse=True)[:20]
    items = []
    for f in files:
        st = f.stat()
        items.append({
            "name": f.name,
            "size_mb": round(st.st_size / (1024 * 1024), 1),
            "mtime": time.strftime("%d/%m %H:%M", time.localtime(st.st_mtime)),
        })
    return {"outputs": items}


@app.post("/api/render/stop")
async def stop_active_render():
    killed = []
    if sys.platform == "win32":
        for img in ("node.exe", "ffmpeg.exe", "chrome-headless-shell.exe"):
            try:
                res = subprocess.run(["taskkill", "/F", "/IM", img, "/T"], capture_output=True, text=True)
                if res.returncode == 0:
                    killed.append(img)
            except Exception:
                pass
    else:
        for proc in ("remotion", "ffmpeg"):
            try:
                subprocess.run(["pkill", "-f", proc], capture_output=True)
            except Exception:
                pass
    try:
        from clipper_pro.live_logger import add_log
        add_log("⏹️ Render dihentikan oleh pengguna.")
    except Exception:
        pass
    with _RENDER_JOBS_LOCK:
        for _j in _RENDER_JOBS.values():
            if _j.get("status") in ("queued", "running"):
                _j["status"] = "canceled"
                _j["error"] = "Render dihentikan oleh pengguna."
    return {"status": "success", "killed": killed}


@app.delete("/api/output/{filename}")
async def delete_output_video(filename: str):
    import time as _t
    try:
        safe_name = Path(filename).name
        if safe_name != filename or not safe_name.lower().endswith(".mp4"):
            return JSONResponse({"status": "error", "error": "Nama file tidak valid"}, status_code=400)
        target = (OUTPUT_DIR / safe_name).resolve()
        if OUTPUT_DIR.resolve() not in target.parents or not target.exists():
            return JSONResponse({"status": "error", "error": "File tidak ditemukan"}, status_code=404)
        for attempt in range(3):
            try:
                target.unlink(missing_ok=True)
                break
            except PermissionError:
                if attempt < 2:
                    _t.sleep(0.35)
                else:
                    return JSONResponse({"status": "error", "error": "File sedang dipakai proses lain atau diputar. Tutup preview/player lalu coba lagi."}, status_code=409)
        for extra in (
            OUTPUT_DIR / f"{target.stem}_thumb.png",
            OUTPUT_DIR / f"{target.stem}.srt",
            OUTPUT_DIR / f"{target.stem}_captions.json",
            OUTPUT_DIR / f"{target.stem}_upload.txt",
            OUTPUT_DIR / "manifests" / f"{safe_name}.json",
            BASE_DIR / "temp" / "render_manifests" / f"{safe_name}.json",
        ):
            try:
                extra.unlink(missing_ok=True)
            except Exception:
                pass
        return {"status": "success", "deleted": safe_name}
    except Exception as e:
        return JSONResponse({"status": "error", "error": str(e)}, status_code=500)


@app.post("/api/youtube/info")
async def api_youtube_info(req: YoutubeInfoRequest):
    try:
        info = get_youtube_info(req.url)
        return {"status": "success", **info}
    except Exception as e:
        return JSONResponse({"status": "error", "error": str(e)}, status_code=400)


@app.post("/api/youtube/scan")
async def api_youtube_scan(req: YoutubeScanRequest):
    try:
        info = get_youtube_info(req.url)
        moments = scan_youtube_viral_moments(req.url, top_k=5, target_duration=req.target_duration, video_info=info)
        return {
            "status": "success",
            "info": info,
            "moments": moments
        }
    except Exception as e:
        return JSONResponse({"status": "error", "error": str(e)}, status_code=400)


def _attach_auto_captions(
    filename: str,
    title: str = "",
    scenes: Optional[list] = None,
    script_text: str = "",
    already_generated: bool = False,
) -> dict:
    """Load or auto-generate TikTok/IG Reels/YouTube Shorts captions whenever a video finishes."""
    try:
        from clipper_pro.caption_generator import generate_social_captions, load_or_generate_captions_for_file
        stem = filename.replace("_16x9.mp4", "").replace(".mp4", "")
        cap_json = OUTPUT_DIR / f"{stem}_captions.json"
        if already_generated and cap_json.exists():
            cap = load_or_generate_captions_for_file(filename, output_dir=OUTPUT_DIR)
        else:
            inferred_title = (title or stem.replace("_", " ")).strip()
            cap = generate_social_captions(
                title=inferred_title,
                output_filename=filename,
                scenes=scenes,
                script_text=script_text,
                output_dir=OUTPUT_DIR,
            )
        return {
            "captions": cap,
            "metadata_filename": cap.get("metadata_filename"),
            "metadata_text": cap.get("metadata_text"),
        }
    except Exception as exc:
        print(f"⚠️ [Auto Caption] Gagal membuat caption otomatis untuk {filename}: {exc}")
        return {}


@app.post("/api/youtube/clip")
async def api_youtube_clip(req: YoutubeClipRequest):
    try:
        def _do_yt_clip():
            dl_res = download_youtube_video(
                url=req.url,
                start_time_str=req.start_time,
                duration=req.duration
            )
            video_path = dl_res["path"]
            out_filename = f"yt_{req.preset}_{video_path.stem}.mp4"
            out_path = run_pipeline(
                video_path=video_path,
                preset_name=req.preset,
                output_name=out_filename,
                max_duration=req.duration,
                custom_title=req.custom_title,
                caption_mode=req.caption_mode
            )
            return out_filename

        out_filename = await asyncio.to_thread(_do_yt_clip)
        cap_extra = await asyncio.to_thread(_attach_auto_captions, out_filename, title=req.custom_title or "")
        return {"status": "success", "filename": out_filename, **cap_extra}
    except Exception as e:
        import traceback
        traceback.print_exc()
        return JSONResponse({"status": "error", "error": str(e)}, status_code=500)


@app.post("/api/script/generate")
async def api_script_generate(req: ScriptGenerateRequest):
    script_data = generate_viral_script(req.topic, req.style, req.duration_target)
    return script_data


@app.post("/api/script/render")
async def api_script_render(req: ScriptRenderRequest):
    try:
        def _do_script_render():
            base_video = create_video_from_script(
                script_text=req.text,
                title=req.title,
                voice=req.voice
            )
            chosen_preset = req.preset or "tekotok_cartoon"
            v_low = req.voice.lower()
            char_type = "martin" if "martin" in v_low else "reaper" if "reaper" in v_low else "tekotok"

            out_filename = f"script_{chosen_preset}_{base_video.stem}.mp4"
            out_path = run_pipeline(
                video_path=base_video,
                preset_name=chosen_preset,
                output_name=out_filename,
                custom_title=req.title,
                caption_mode="always",
                character_type=char_type,
                show_video_window=False,
                script_text=req.text,
                bgm_mode=req.bgm_mode,
                accent_theme=req.accent_theme
            )
            return out_filename

        out_filename = await asyncio.to_thread(_do_script_render)
        cap_extra = await asyncio.to_thread(_attach_auto_captions, out_filename, title=req.title, script_text=req.text)
        return {"status": "success", "filename": out_filename, **cap_extra}
    except Exception as e:
        import traceback
        traceback.print_exc()
        return JSONResponse({"status": "error", "error": str(e)}, status_code=500)


@app.post("/api/render")
async def trigger_render(
    video_name: str = Form(...),
    preset: str = Form("hormozi")
):
    target = _resolve_safe_file(INPUT_DIR, video_name)
    if not target:
        if ".." in (video_name or "") or "/" in (video_name or "") or "\\" in (video_name or ""):
            return JSONResponse({"status": "error", "error": "Nama file tidak valid"}, status_code=400)
        candidates = list(INPUT_DIR.glob("*.mp4"))
        if candidates:
            target = candidates[0]
        else:
            return JSONResponse({"status": "error", "error": "Video sumber tidak ditemukan"}, status_code=404)

    try:
        def _do_render():
            out_filename = f"pro_{preset}_{target.stem}.mp4"
            out_path = run_pipeline(
                video_path=target,
                preset_name=preset,
                output_name=out_filename
            )
            return out_filename

        out_filename = await asyncio.to_thread(_do_render)
        cap_extra = await asyncio.to_thread(_attach_auto_captions, out_filename, title=target.stem.replace("_", " "))
        return {"status": "success", "filename": out_filename, **cap_extra}
    except Exception as e:
        import traceback
        traceback.print_exc()
        return JSONResponse({"status": "error", "error": str(e)}, status_code=500)


@app.get("/api/output/{filename}")
async def get_rendered_video(filename: str):
    safe_path = _resolve_safe_file(OUTPUT_DIR, filename)
    if not safe_path:
        return JSONResponse({"error": "File not found"}, status_code=404)
    media_type = "image/png" if safe_path.suffix.lower() == ".png" else "video/mp4"
    return FileResponse(safe_path, media_type=media_type)


class VoiceCloneRequest(BaseModel):
    ref_voice: str = "tekotok"
    text: str
    language: str = "indonesian"
    speed: float = 1.0
    num_step: int = 32
    instruct: Optional[str] = None
    bgm_mode: str = "lofi"
    accent_theme: str = "auto"


@app.post("/api/anime/clone_voice")
async def api_clone_voice(req: VoiceCloneRequest):
    try:
        from clipper_pro.voice_studio_engine import generate_voicestudio_speech
        safe_name = req.ref_voice if req.ref_voice in ("tekotok", "martin", "reaper", "tech_narrator", "design") else "custom"
        out_path = AUDIO_ANIM_DIR / f"cloned_{safe_name}.wav"
        await generate_voicestudio_speech(
            text=req.text,
            character=req.ref_voice,
            output_path=out_path,
            language=req.language,
            speed=req.speed,
            num_step=req.num_step,
            instruct=req.instruct if req.ref_voice == "design" else None,
        )
        return {"status": "success", "url": f"/public/audio_anim/{out_path.name}"}
    except Exception as e:
        import traceback
        traceback.print_exc()
        return JSONResponse({"status": "error", "error": str(e)}, status_code=500)


@app.post("/api/anime/clone_voice_custom")
async def api_clone_voice_custom(
    ref_file: UploadFile = File(...),
    text: str = Form(...),
    ref_text: str = Form(""),
    language: str = Form("indonesian"),
    speed: float = Form(1.0),
    num_step: int = Form(32),
):
    try:
        from clipper_pro.voice_studio_engine import generate_voicestudio_speech
        ref_dir = BASE_DIR / "temp" / "custom_refs"
        ref_dir.mkdir(parents=True, exist_ok=True)
        suffix = Path(ref_file.filename or "ref.wav").suffix or ".wav"
        saved_ref = ref_dir / f"custom_ref{suffix}"
        with open(saved_ref, "wb") as f:
            shutil.copyfileobj(ref_file.file, f)

        out_path = AUDIO_ANIM_DIR / "cloned_custom.wav"
        await generate_voicestudio_speech(
            text=text,
            character="custom",
            output_path=out_path,
            language=language,
            speed=speed,
            num_step=num_step,
            ref_audio=str(saved_ref),
            ref_text=ref_text.strip() or None,
        )
        return {"status": "success", "url": f"/public/audio_anim/{out_path.name}"}
    except Exception as e:
        import traceback
        traceback.print_exc()
        return JSONResponse({"status": "error", "error": str(e)}, status_code=500)


class ExplainerScriptRequest(BaseModel):
    topic: str
    style: str = "tech_tiktok"
    duration_sec: int = 30


@app.post("/api/explainer/generate_script")
async def api_explainer_generate_script(req: ExplainerScriptRequest):
    from clipper_pro.script_generator import generate_explainer_script
    data = await asyncio.to_thread(
        generate_explainer_script,
        req.topic,
        style=req.style,
        duration_sec=req.duration_sec,
    )
    return {"status": "success", **data}


class StoryboardIdeaRequest(BaseModel):
    idea: str
    genre: str = "comedy"
    num_scenes: int = 4
    cast_pair: str = "auto"
    tone: str = "tongkrongan"
    social_issue: str = ""
    min_duration_sec: int = 0
    ai_model: str = ""


class AnimeStoryRenderRequest(BaseModel):
    title: str = "FILM ANIMASI 2D"
    scenes: List[dict]
    aspect_ratio: str = "9:16"
    studio_theme: str = "warm"
    channel_name: str = "PODKABAR"
    watermark_text: str = ""
    clean_mode: bool = False
    fps: int = 60
    engine_version: str = "v1"
    sources: List[str] = []
    auto_ai_motion: bool = True
    bgm_mood: str = "tension"



class SmartMotionRequest(BaseModel):
    title: str = ""
    scenes: List[dict]
    ai_model: str = ""
    force: bool = False
    sources: List[str] = []


@app.post("/api/anime/auto_visuals")
async def api_anime_auto_visuals(req: SmartMotionRequest):
    """Detects and fills newsClip & chartData locally from manual dialog text without needing LLM."""
    try:
        from clipper_pro.anime_studio import _ensure_podcast_news_clip, _ensure_podcast_chart_data
        out = [dict(s) for s in (req.scenes or [])]
        out = _ensure_podcast_news_clip(out, title=req.title, sources=req.sources)
        out = _ensure_podcast_chart_data(out, title=req.title)
        news_cnt = sum(1 for s in out if isinstance(s.get("newsClip"), dict) and s["newsClip"].get("headline"))
        chart_cnt = sum(1 for s in out if isinstance(s.get("chartData"), dict) and len(s["chartData"].get("items") or []) >= 2)
        return {"status": "success", "scenes": out, "news_count": news_cnt, "chart_count": chart_cnt}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.post("/api/anime/smart_motion")
async def api_anime_smart_motion(req: SmartMotionRequest):
    try:
        from clipper_pro.anime_studio import (
            _ensure_podcast_news_clip,
            _ensure_podcast_chart_data,
            smart_enrich_scenes_with_ai_motion,
        )
        base_scenes = _ensure_podcast_news_clip(list(req.scenes or []), title=req.title, sources=req.sources)
        base_scenes = _ensure_podcast_chart_data(base_scenes, title=req.title)
        enriched = await asyncio.to_thread(
            smart_enrich_scenes_with_ai_motion,
            base_scenes,
            req.title,
            req.ai_model,
            req.force,
        )
        picked = sum(1 for s in enriched if isinstance(s.get("aiMotion"), dict) and s["aiMotion"].get("svgCode"))
        chart_cnt = sum(1 for s in enriched if isinstance(s.get("chartData"), dict) and len(s["chartData"].get("items") or []) >= 2)
        news_cnt = sum(1 for s in enriched if isinstance(s.get("newsClip"), dict) and s["newsClip"].get("headline"))
        return {"status": "success", "scenes": enriched, "picked": picked, "chart_count": chart_cnt, "news_count": news_cnt}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.post("/api/anime/storyboard")
def api_anime_storyboard(req: StoryboardIdeaRequest):
    from clipper_pro.anime_studio import generate_storyboard_from_idea
    data = generate_storyboard_from_idea(
        req.idea,
        genre=req.genre,
        num_scenes=req.num_scenes,
        cast_pair=req.cast_pair,
        tone=req.tone,
        social_issue=req.social_issue,
        min_duration_sec=req.min_duration_sec,
        ai_model=req.ai_model,
    )
    return {"status": "success", **data}


@app.post("/api/anime/save_project")
async def api_anime_save_project(req: AnimeStoryRenderRequest):
    from clipper_pro.anime_studio import save_story_project
    fname = save_story_project(req.title, req.scenes)
    return {"status": "success", "filename": fname}


@app.get("/api/anime/projects")
async def api_anime_list_projects():
    from clipper_pro.anime_studio import list_story_projects
    return {"projects": list_story_projects()}


_RENDER_JOBS: dict = {}
_RENDER_JOBS_LOCK = threading.Lock()


def _estimate_job_progress(log_since: int, current_pct: int, current_msg: str) -> tuple:
    """Inspect live logger since job start to estimate TTS / Remotion render progress 0..99%."""
    pct = current_pct
    msg = current_msg
    try:
        data = get_logs(since=log_since)
        for item in data.get("lines") or []:
            txt = str(item.get("text") or "")
            m_sc = re.search(r"Scene\s+(\d+)\s*/\s*(\d+)", txt)
            if m_sc:
                cur, tot = int(m_sc.group(1)), max(1, int(m_sc.group(2)))
                pct = max(pct, min(40, int(10 + 30 * (cur / tot))))
                msg = f"🎙️ Sintesis suara segmen {cur}/{tot}..."
            if "Merender film animasi" in txt:
                pct = max(pct, 42)
                msg = "🎬 Mempersiapkan bundle Remotion..."
            elif "Patch Render" in txt:
                pct = max(pct, 50)
                msg = "⚡ Patch Render segmen yang berubah..."
            m_ren = re.search(r"Rendered\s+(\d+)\s*/\s*(\d+)", txt)
            if m_ren:
                cur, tot = int(m_ren.group(1)), max(1, int(m_ren.group(2)))
                pct = max(pct, min(94, int(44 + 50 * (cur / tot))))
                msg = f"🎬 Merender video {cur}/{tot} frame ({pct}%)..."
            if "Auto-Thumbnail" in txt:
                pct = max(pct, 96)
                msg = "🖼️ Membuat cover thumbnail..."
    except Exception:
        pass
    return pct, msg


@app.get("/api/jobs/{job_id}")
async def api_get_render_job(job_id: str):
    with _RENDER_JOBS_LOCK:
        job = _RENDER_JOBS.get(job_id)
        if not job:
            return JSONResponse({"status": "error", "error": "Job tidak ditemukan"}, status_code=404)
        snapshot = dict(job)
    if snapshot["status"] in ("queued", "running"):
        pct, stage_msg = _estimate_job_progress(
            snapshot.get("log_cursor", 0),
            snapshot.get("progress", 5),
            snapshot.get("stage_text", "Menyiapkan render..."),
        )
        with _RENDER_JOBS_LOCK:
            if job_id in _RENDER_JOBS and _RENDER_JOBS[job_id]["status"] in ("queued", "running"):
                _RENDER_JOBS[job_id]["progress"] = pct
                _RENDER_JOBS[job_id]["stage_text"] = stage_msg
                snapshot = dict(_RENDER_JOBS[job_id])
    return snapshot


@app.post("/api/anime/render_story_async")
async def api_anime_render_story_async(req: AnimeStoryRenderRequest):
    job_id = uuid.uuid4().hex[:12]
    try:
        cur = get_logs(since=0).get("next_cursor", 0)
    except Exception:
        cur = 0
    with _RENDER_JOBS_LOCK:
        if len(_RENDER_JOBS) > 25:
            oldest = sorted(_RENDER_JOBS.keys(), key=lambda k: _RENDER_JOBS[k].get("created_at", 0))[:10]
            for ok in oldest:
                if _RENDER_JOBS[ok].get("status") not in ("queued", "running"):
                    _RENDER_JOBS.pop(ok, None)
        _RENDER_JOBS[job_id] = {
            "job_id": job_id,
            "status": "queued",
            "progress": 5,
            "stage_text": "⏳ Antrean render dimulai...",
            "log_cursor": cur,
            "created_at": time.time(),
            "result": None,
            "error": None,
        }

    async def _run_job():
        with _RENDER_JOBS_LOCK:
            if _RENDER_JOBS.get(job_id, {}).get("status") == "canceled":
                return
            _RENDER_JOBS[job_id]["status"] = "running"
            _RENDER_JOBS[job_id]["progress"] = 8
            _RENDER_JOBS[job_id]["stage_text"] = "🎙️ Menyiapkan sintesis suara karakter..."
        try:
            res_payload = await api_anime_render_story(req)
            if isinstance(res_payload, JSONResponse):
                err_body = json.loads(res_payload.body.decode("utf-8"))
                raise RuntimeError(err_body.get("error") or "Render gagal")
            with _RENDER_JOBS_LOCK:
                if _RENDER_JOBS[job_id]["status"] != "canceled":
                    _RENDER_JOBS[job_id]["status"] = "done"
                    _RENDER_JOBS[job_id]["progress"] = 100
                    _RENDER_JOBS[job_id]["stage_text"] = "✅ Selesai!"
                    _RENDER_JOBS[job_id]["result"] = res_payload
        except Exception as exc:
            with _RENDER_JOBS_LOCK:
                if job_id in _RENDER_JOBS and _RENDER_JOBS[job_id]["status"] != "canceled":
                    _RENDER_JOBS[job_id]["status"] = "error"
                    _RENDER_JOBS[job_id]["error"] = str(exc)
                    _RENDER_JOBS[job_id]["stage_text"] = f"❌ Gagal: {exc}"

    asyncio.create_task(_run_job())
    return {"status": "queued", "job_id": job_id}


@app.post("/api/anime/render_story")
async def api_anime_render_story(req: AnimeStoryRenderRequest):
    try:
        from clipper_pro.anime_studio import render_anime_story, OUTPUT_DIR
        out_filename = await asyncio.to_thread(
            render_anime_story,
            req.title,
            req.scenes,
            req.aspect_ratio,
            req.studio_theme,
            req.channel_name,
            req.watermark_text,
            req.clean_mode,
            req.fps,
            req.engine_version,
            req.sources,
            req.auto_ai_motion,
            req.bgm_mood,
        )
        base = out_filename.replace("_16x9.mp4", "").replace(".mp4", "")
        srt_name = f"{base}.srt" if (OUTPUT_DIR / f"{base}.srt").exists() else None
        thumb_cand = f"{base}_16x9_thumb.png" if out_filename.endswith("_16x9.mp4") else f"{base}_thumb.png"
        thumb_name = thumb_cand if (OUTPUT_DIR / thumb_cand).exists() else None
        cap_extra = await asyncio.to_thread(_attach_auto_captions, out_filename, title=req.title, scenes=req.scenes, already_generated=True)
        return {
            "thumb_filename": thumb_name,
            "status": "success",
            "filename": out_filename,
            "srt_filename": srt_name,
            **cap_extra,
        }
    except Exception as e:
        import traceback
        traceback.print_exc()
        return JSONResponse({"status": "error", "error": str(e)}, status_code=500)


@app.get("/api/logs")
async def api_get_logs(since: int = 0):
    return get_logs(since=since)


@app.post("/api/logs/clear")
async def api_clear_logs():
    clear_logs()
    return {"status": "success"}


class AnimeVideoRequest(BaseModel):
    ref_voice: str = "tekotok"
    text: str
    title: str = "ANIMASI 2D CUSTOM"
    scene_style: str = "room"
    language: str = "indonesian"
    speed: float = 1.0
    num_step: int = 32
    instruct: Optional[str] = None
    bgm_mode: str = "lofi"
    accent_theme: str = "auto"


@app.post("/api/anime/generate_video")
async def api_anime_generate_video(req: AnimeVideoRequest):
    try:
        import re
        import subprocess
        from clipper_pro.voice_studio_engine import generate_voicestudio_speech

        safe_name = req.ref_voice if req.ref_voice in ("tekotok", "martin", "reaper", "tech_narrator", "design") else "tekotok"
        wav_path = AUDIO_ANIM_DIR / f"anime_gen_{safe_name}.wav"

        print(f"🎙️ [Animasi 2D] Mensintesis suara '{safe_name}' via VoiceStudio OmniVoice...")
        await generate_voicestudio_speech(
            text=req.text,
            character=req.ref_voice,
            output_path=wav_path,
            language=req.language,
            speed=req.speed,
            num_step=req.num_step,
            instruct=req.instruct if req.ref_voice == "design" else None,
        )

        def _render_anime_2d():
            dur_cmd = [
                "ffprobe", "-v", "error",
                "-show_entries", "format=duration",
                "-of", "default=noprint_wrappers=1:nokey=1",
                str(wav_path)
            ]
            dur = float(subprocess.run(dur_cmd, capture_output=True, text=True, check=True).stdout.strip())
            clean_title = re.sub(r'[\\/*?:"<>|]', "", req.title).strip()[:40].replace(" ", "_") or "Animasi_2D"
            base_video = INPUT_DIR / f"anime_{safe_name}_{clean_title}.mp4"

            print(f"🎞️ [Animasi 2D] Membuat base footage ({dur:.1f}s) untuk karakter '{safe_name}'...")
            cmd_ffmpeg = [
                "ffmpeg", "-y",
                "-f", "lavfi", "-i", "gradients=s=1080x1920:r=30:c0=0x07090E:c1=0x1A1429:x0=0:y0=0:x1=1080:y1=1920,vignette=PI/4",
                "-i", str(wav_path),
                "-t", str(dur),
                "-c:v", "libx264",
                "-preset", "ultrafast",
                "-pix_fmt", "yuv420p",
                "-c:a", "aac",
                "-shortest",
                str(base_video)
            ]
            subprocess.run(cmd_ffmpeg, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)

            char_type = req.ref_voice if req.ref_voice in ("tekotok", "martin", "reaper") else "tekotok"
            chosen_preset = "motion_explainer" if req.scene_style == "motion_explainer" else "tekotok_cartoon"
            out_filename = f"anime_2d_{safe_name}_{clean_title}.mp4"
            run_pipeline(
                video_path=base_video,
                preset_name=chosen_preset,
                output_name=out_filename,
                custom_title=req.title,
                caption_mode="always",
                character_type=char_type,
                scene_style=req.scene_style,
                show_video_window=False,
                script_text=req.text,
                bgm_mode=req.bgm_mode,
                accent_theme=req.accent_theme
            )
            return out_filename

        out_filename = await asyncio.to_thread(_render_anime_2d)
        cap_extra = await asyncio.to_thread(_attach_auto_captions, out_filename, title=req.title, script_text=req.text)
        return {"status": "success", "filename": out_filename, **cap_extra}
    except Exception as e:
        import traceback
        traceback.print_exc()
        return JSONResponse({"status": "error", "error": str(e)}, status_code=500)


@app.post("/api/anime/render_tekotok")
async def api_render_tekotok():
    try:
        def _do_render():
            cmd = [
                "npx.cmd" if sys.platform == "win32" else "npx",
                "remotion", "render",
                "src/index.ts",
                "TekotokAnimation",
                "output/animasi_tekotok_asli.mp4",
                "--gl=angle",
                "--hardware-acceleration=if-possible",
                "--image-format=jpeg",
                "--jpeg-quality=85",
                "--x264-preset=veryfast",
                "--concurrency=12"
            ]
            run_logged_subprocess(cmd, check=True)

        await asyncio.to_thread(_do_render)
        cap_extra = await asyncio.to_thread(_attach_auto_captions, "animasi_tekotok_asli.mp4", title="ANIMASI TEKOTOK ASLI")
        return {"status": "success", "filename": "animasi_tekotok_asli.mp4", **cap_extra}
    except Exception as e:
        return JSONResponse({"status": "error", "error": str(e)}, status_code=500)


@app.post("/api/anime/render_viral_motion")
async def api_render_viral_motion():
    try:
        def _do_render():
            cmd = [
                "npx.cmd" if sys.platform == "win32" else "npx",
                "remotion", "render",
                "src/index.ts",
                "ViralMotionVideo",
                "output/viral_martin_motion.mp4",
                "--gl=angle",
                "--hardware-acceleration=if-possible",
                "--image-format=jpeg",
                "--jpeg-quality=85",
                "--x264-preset=veryfast",
                "--concurrency=12"
            ]
            run_logged_subprocess(cmd, check=True)

        await asyncio.to_thread(_do_render)
        cap_extra = await asyncio.to_thread(_attach_auto_captions, "viral_martin_motion.mp4", title="VIRAL MARTIN MOTION")
        return {"status": "success", "filename": "viral_martin_motion.mp4", **cap_extra}
    except Exception as e:
        return JSONResponse({"status": "error", "error": str(e)}, status_code=500)


@app.post("/api/anime/render_cartoon")
async def api_render_cartoon():
    try:
        def _do_render():
            cmd = [
                "npx.cmd" if sys.platform == "win32" else "npx",
                "remotion", "render",
                "src/index.ts",
                "CartoonAnimation",
                "output/vernalta_cartoon_demo.mp4",
                "--gl=angle",
                "--hardware-acceleration=if-possible",
                "--image-format=jpeg",
                "--jpeg-quality=90",
                "--x264-preset=fast",
                "--concurrency=12"
            ]
            run_logged_subprocess(cmd, check=True)

        await asyncio.to_thread(_do_render)
        cap_extra = await asyncio.to_thread(_attach_auto_captions, "vernalta_cartoon_demo.mp4", title="VERNALTA CARTOON DEMO")
        return {"status": "success", "filename": "vernalta_cartoon_demo.mp4", **cap_extra}
    except Exception as e:
        return JSONResponse({"status": "error", "error": str(e)}, status_code=500)


class RegenerateCaptionsRequest(BaseModel):
    filename: str
    title: str = ""


@app.get("/api/captions/{filename}")
async def api_get_captions(filename: str):
    try:
        safe_path = _resolve_safe_file(OUTPUT_DIR, filename)
        if not safe_path:
            return JSONResponse({"status": "error", "error": "Video tidak ditemukan"}, status_code=404)
        from clipper_pro.caption_generator import load_or_generate_captions_for_file
        cap = await asyncio.to_thread(load_or_generate_captions_for_file, safe_path.name, output_dir=OUTPUT_DIR)
        return {"status": "success", "captions": cap}
    except Exception as e:
        return JSONResponse({"status": "error", "error": str(e)}, status_code=500)


@app.post("/api/captions/regenerate")
async def api_regenerate_captions(req: RegenerateCaptionsRequest):
    try:
        safe_path = _resolve_safe_file(OUTPUT_DIR, req.filename)
        if not safe_path:
            return JSONResponse({"status": "error", "error": "Video tidak ditemukan"}, status_code=404)
        from clipper_pro.caption_generator import load_or_generate_captions_for_file
        cap = await asyncio.to_thread(
            load_or_generate_captions_for_file,
            safe_path.name,
            output_dir=OUTPUT_DIR,
            force_regen=True,
            title_override=req.title,
        )
        return {"status": "success", "captions": cap}
    except Exception as e:
        return JSONResponse({"status": "error", "error": str(e)}, status_code=500)





class PodcastBatchRequest(BaseModel):
    filenames: List[str]
    send_telegram: bool = True
    aspect_ratio: Optional[str] = None
    studio_theme: Optional[str] = None
    fps: Optional[int] = None


class TrendingNewsRequest(BaseModel):
    category: str = "all"
    ai_model: Optional[str] = None


_PODCAST_BATCH_STATE = {
    "running": False,
    "total": 0,
    "current_index": 0,
    "current_file": "",
    "current_title": "",
    "completed": [],
    "errors": [],
    "started_at": 0,
    "finished_at": 0,
}


@app.post("/api/podcast/preview_thumb")
async def api_podcast_preview_thumb(req: AnimeStoryRenderRequest):
    try:
        from clipper_pro.podcast_suite import render_podcast_preview_thumb
        thumb_file = await asyncio.to_thread(
            render_podcast_preview_thumb,
            req.title,
            req.scenes,
            req.aspect_ratio,
            req.studio_theme,
            req.channel_name,
            req.watermark_text,
            req.clean_mode,
            req.fps,
            req.engine_version,
            req.sources,
        )
        return {"status": "success", "thumb_filename": thumb_file, "thumb_url": f"/api/output/{thumb_file}"}
    except Exception as e:
        return JSONResponse({"status": "error", "error": str(e)}, status_code=500)


@app.get("/api/podcast/saved_jsons")
async def api_podcast_saved_jsons():
    from clipper_pro.podcast_suite import list_podcast_json_files
    return {"status": "success", "items": list_podcast_json_files()}


@app.get("/api/podcast/batch_status")
async def api_podcast_batch_status():
    return {"status": "success", **_PODCAST_BATCH_STATE}


def _run_podcast_batch_worker(filenames: List[str], send_telegram: bool, aspect_override: Optional[str], theme_override: Optional[str], fps_override: Optional[int]):
    import time as _time
    from clipper_pro.anime_studio import OUTPUT_DIR, render_anime_story
    PROJECT_ROOT = OUTPUT_DIR.parent
    from clipper_pro.podcast_suite import send_output_to_telegram

    _PODCAST_BATCH_STATE.update({
        "running": True,
        "total": len(filenames),
        "current_index": 0,
        "current_file": "",
        "current_title": "",
        "completed": [],
        "errors": [],
        "started_at": int(_time.time()),
        "finished_at": 0,
    })

    try:
        for idx, fname in enumerate(filenames):
            _PODCAST_BATCH_STATE["current_index"] = idx + 1
            _PODCAST_BATCH_STATE["current_file"] = fname
            safe_path = (PROJECT_ROOT / Path(fname).name).resolve()
            if not safe_path.exists() or safe_path.parent != PROJECT_ROOT.resolve():
                _PODCAST_BATCH_STATE["errors"].append({"file": fname, "error": "File JSON tidak ditemukan"})
                continue
            try:
                data = json.loads(safe_path.read_text(encoding="utf-8"))
                settings = data.get("settings") if isinstance(data.get("settings"), dict) else {}
                scenes = data.get("scenes") or []
                if not scenes:
                    raise ValueError("Daftar scenes kosong")
                title = settings.get("title") or safe_path.stem
                _PODCAST_BATCH_STATE["current_title"] = title
                cast_pair = settings.get("castPair") or "raka_dimas"
                is_solo = str(cast_pair).startswith("solo_")
                solo_char = str(cast_pair).replace("solo_", "") if is_solo else ""
                scene_style = settings.get("sceneStyle") or "podcast_studio"
                norm_scenes = []
                for sc in scenes:
                    s_copy = dict(sc)
                    if is_solo:
                        s_copy["character"] = s_copy.get("character") or solo_char or "raka"
                        s_copy["coStar"] = "none"
                    if scene_style and scene_style != "auto":
                        s_copy["sceneStyle"] = s_copy.get("sceneStyle") or scene_style
                    norm_scenes.append(s_copy)

                aspect_ratio = aspect_override or settings.get("aspectRatio") or "9:16"
                studio_theme = theme_override or settings.get("studioTheme") or "futuristic"
                fps = int(fps_override or settings.get("fps") or (30 if aspect_ratio == "16:9" else 60))
                channel_name = settings.get("channelName") or "PODKABAR"
                watermark = settings.get("watermark") or ""
                clean_mode = bool(settings.get("cleanMode", False))
                sources = settings.get("sources") or []
                bgm_mood = settings.get("bgmMood") or "tension"

                out_filename = render_anime_story(
                    title, norm_scenes, aspect_ratio, studio_theme,
                    channel_name, watermark, clean_mode, fps, "v1",
                    sources, True, bgm_mood
                )
                base = out_filename.replace("_16x9.mp4", "").replace(".mp4", "")
                thumb_cand = f"{base}_16x9_thumb.png" if out_filename.endswith("_16x9.mp4") else f"{base}_thumb.png"
                thumb_path = (OUTPUT_DIR / thumb_cand) if (OUTPUT_DIR / thumb_cand).exists() else None
                cap_extra = _attach_auto_captions(out_filename, title=title, scenes=norm_scenes, already_generated=True)

                tg_res = None
                if send_telegram:
                    yt_cap = ""
                    if isinstance(cap_extra, dict) and isinstance(cap_extra.get("captions"), dict):
                        yt_cap = cap_extra["captions"].get("tiktok") or cap_extra["captions"].get("youtube_title") or ""
                    tg_caption = f"PodKabar Ready: {title}\nFile: {out_filename}\n{yt_cap}".strip()
                    tg_res = send_output_to_telegram(OUTPUT_DIR / out_filename, thumb_path=thumb_path, caption_text=tg_caption)

                _PODCAST_BATCH_STATE["completed"].append({
                    "file": fname,
                    "title": title,
                    "output": out_filename,
                    "telegram": tg_res,
                })
            except Exception as exc:
                _PODCAST_BATCH_STATE["errors"].append({"file": fname, "error": str(exc)})
    finally:
        _PODCAST_BATCH_STATE["running"] = False
        _PODCAST_BATCH_STATE["finished_at"] = int(_time.time())


@app.post("/api/podcast/batch_render")
async def api_podcast_batch_render(req: PodcastBatchRequest):
    if _PODCAST_BATCH_STATE.get("running"):
        return JSONResponse({"status": "error", "error": "Batch render masih berjalan!"}, status_code=409)
    if not req.filenames:
        return JSONResponse({"status": "error", "error": "Pilih minimal 1 file JSON."}, status_code=400)
    import threading
    t = threading.Thread(
        target=_run_podcast_batch_worker,
        args=(req.filenames, req.send_telegram, req.aspect_ratio, req.studio_theme, req.fps),
        daemon=True,
    )
    t.start()
    return {"status": "success", "message": f"Batch queue dimulai ({len(req.filenames)} episode)."}


@app.post("/api/podcast/trending_news")
async def api_podcast_trending_news(req: TrendingNewsRequest):
    try:
        from clipper_pro.podcast_suite import fetch_trending_news_radar
        res = await asyncio.to_thread(fetch_trending_news_radar, req.category, req.ai_model)
        return res
    except Exception as e:
        return JSONResponse({"status": "error", "error": str(e)}, status_code=500)




class QuoteGenerateRequest(BaseModel):
    topic: str = ""
    mood: str = "malam"


class QuoteRenderRequest(BaseModel):
    quote: str
    author: str = ""
    tag: str = "CATATAN"
    theme: str = "obsidian_gold"
    bgm: str = "bgm/chill.mp3"
    duration_sec: int = 12
    fmt: str = "both"
    watermark: str = "@podkabar"


@app.post("/api/quotes/generate")
async def api_quotes_generate(req: QuoteGenerateRequest):
    try:
        from clipper_pro.quote_status import generate_quote_ai
        data = await asyncio.to_thread(generate_quote_ai, req.topic, req.mood)
        return {"status": "success", **data}
    except Exception as e:
        return JSONResponse({"status": "error", "error": str(e)}, status_code=500)


@app.post("/api/quotes/render")
async def api_quotes_render(req: QuoteRenderRequest):
    try:
        from clipper_pro.quote_status import render_quote_status
        res = await asyncio.to_thread(
            render_quote_status,
            req.quote,
            req.author,
            req.tag,
            req.theme,
            req.bgm,
            req.duration_sec,
            req.fmt,
            req.watermark,
        )
        return {"status": "success", **res}
    except Exception as e:
        return JSONResponse({"status": "error", "error": str(e)}, status_code=500)


if __name__ == "__main__":
    import socket
    import uvicorn
    try:
        lan_ip = socket.gethostbyname(socket.gethostname())
    except Exception:
        lan_ip = "127.0.0.1"
    print("\n" + "="*60)
    print("✨ OMNIMOTION AI STUDIO - VIDEO, ANIMATION & ANIME ENGINE LIVE!")
    print("👉 Lokal   : http://127.0.0.1:8000")
    print(f"👉 Wi-Fi/HP: http://{lan_ip}:8000")
    print("🔐 Auth    : Aktif pada seluruh route POST /api/* (OMNIMOTION_API_KEY)")
    print("="*60 + "\n")
    # Print actual key only to raw console stdout so GET /api/logs tee never leaks secrets
    try:
        if sys.__stdout__:
            sys.__stdout__.write(f"🔑 OMNIMOTION_API_KEY: {OMNIMOTION_API_KEY}\n")
            sys.__stdout__.flush()
    except Exception:
        pass
    uvicorn.run(app, host="0.0.0.0", port=8000)
