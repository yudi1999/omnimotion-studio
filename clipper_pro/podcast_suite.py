import json
import os
import re
import subprocess
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Dict, List, Optional

import requests

from clipper_pro.anime_studio import (
    NINE_ROUTER_KEY,
    NINE_ROUTER_MODEL,
    NINE_ROUTER_URL,
    OUTPUT_DIR,
    _extract_9router_content,
    _normalize_router_model,
    _remotion_cmd,
)

PROJECT_ROOT = OUTPUT_DIR.parent
VALID_THEMES = ("warm", "dark", "neon", "futuristic")

EXCLUDED_JSON_NAMES = {
    "package.json",
    "package-lock.json",
    "tsconfig.json",
    "props.json",
    "props_pro.json",
    "props_anime_studio.json",
}


def _load_local_env() -> Dict[str, str]:
    env_map = {}
    env_file = PROJECT_ROOT / ".env"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            env_map[k.strip()] = v.strip().strip('"').strip("'")
    return env_map


def send_output_to_telegram(
    mp4_path: Path,
    thumb_path: Optional[Path] = None,
    caption_text: str = "",
) -> Dict:
    env_map = _load_local_env()
    token = os.getenv("TELEGRAM_BOT_TOKEN") or env_map.get("TELEGRAM_BOT_TOKEN", "")
    chat_id = os.getenv("TELEGRAM_CHAT_ID") or env_map.get("TELEGRAM_CHAT_ID", "6919200528")
    if not token:
        return {"ok": False, "error": "TELEGRAM_BOT_TOKEN belum dikonfigurasi di .env"}

    api_base = f"https://api.telegram.org/bot{token}"
    results = {"ok": True, "photo_sent": False, "video_sent": False}
    clean_cap = (caption_text or mp4_path.stem)[:950]

    try:
        if thumb_path and Path(thumb_path).exists():
            with open(thumb_path, "rb") as f:
                r = requests.post(
                    f"{api_base}/sendPhoto",
                    data={"chat_id": chat_id, "caption": f"Thumbnail: {mp4_path.stem}"},
                    files={"photo": f},
                    timeout=45,
                )
            results["photo_sent"] = r.ok
    except Exception as exc:
        results["photo_error"] = str(exc)

    try:
        mp4 = Path(mp4_path)
        if not mp4.exists():
            return {"ok": False, "error": f"File video tidak ditemukan: {mp4}"}
        size_mb = mp4.stat().st_size / (1024 * 1024)
        endpoint = "sendVideo" if size_mb <= 48.0 else "sendDocument"
        field = "video" if endpoint == "sendVideo" else "document"
        with open(mp4, "rb") as f:
            r = requests.post(
                f"{api_base}/{endpoint}",
                data={"chat_id": chat_id, "caption": clean_cap},
                files={field: f},
                timeout=180,
            )
        if not r.ok:
            return {"ok": False, "error": f"Telegram {endpoint} gagal ({r.status_code}): {r.text[:200]}"}
        results["video_sent"] = True
        results["size_mb"] = round(size_mb, 2)
        return results
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


def list_podcast_json_files() -> List[Dict]:
    items = []
    for p in PROJECT_ROOT.glob("*.json"):
        if p.name in EXCLUDED_JSON_NAMES or p.name.startswith("props"):
            continue
        try:
            data = json.loads(p.read_text(encoding="utf-8", errors="ignore"))
            if not isinstance(data, dict) or not isinstance(data.get("scenes"), list):
                continue
            settings = data.get("settings") if isinstance(data.get("settings"), dict) else {}
            items.append({
                "filename": p.name,
                "title": settings.get("title") or p.stem,
                "castPair": settings.get("castPair") or "raka_dimas",
                "studioTheme": settings.get("studioTheme") or "futuristic",
                "aspectRatio": settings.get("aspectRatio") or "9:16",
                "scenesCount": len(data.get("scenes", [])),
                "mtime": p.stat().st_mtime,
            })
        except Exception:
            continue
    items.sort(key=lambda x: x["mtime"], reverse=True)
    return items


def render_podcast_preview_thumb(
    title: str,
    scenes: List[Dict],
    aspect_ratio: str = "9:16",
    studio_theme: str = "futuristic",
    channel_name: str = "PODKABAR",
    watermark_text: str = "",
    clean_mode: bool = False,
    fps: int = 60,
    engine_version: str = "v1",
    sources: Optional[List[str]] = None,
) -> str:
    if not scenes:
        raise ValueError("Minimal harus ada 1 segmen untuk preview thumbnail.")

    target_fps = 30 if int(fps or 60) == 30 else 60
    valid_theme = studio_theme if studio_theme in VALID_THEMES else "futuristic"
    clean_title = re.sub(r"[^a-zA-Z0-9_-]+", "_", (title or "PODKABAR").strip()).strip("_")[:40] or "PODKABAR"

    built_scenes = []
    cursor = 0.0
    for idx, sc in enumerate(scenes[:2]):
        dur = 4.0
        built_scenes.append({
            "id": sc.get("id", idx + 1),
            "character": sc.get("character", "raka"),
            "coStar": sc.get("coStar", "none"),
            "sceneStyle": sc.get("sceneStyle", "podcast_studio"),
            "mood": sc.get("mood", "normal"),
            "camera": sc.get("camera", "dramatic_zoom" if idx == 0 else "medium"),
            "pose": sc.get("pose", "explain"),
            "prop": sc.get("prop", "none"),
            "dialog": sc.get("dialog", ""),
            "overlayText": sc.get("overlayText", title),
            "newsClip": sc.get("newsClip") or "",
            "newsSource": sc.get("newsSource") or "",
            "chartData": sc.get("chartData"),
            "sfx": "none",
            "audioFile": "",
            "startSec": round(cursor, 3),
            "endSec": round(cursor + dur, 3),
            "durationSec": dur,
            "audioEnvelope": [0.45, 0.72, 0.35, 0.68, 0.55] * 6,
            "wordTimings": [],
        })
        cursor += dur

    is_v2 = str(engine_version or "v1").lower() == "v2"
    if aspect_ratio == "16:9":
        comp_id = "AnimeStudioV2Landscape" if is_v2 else "AnimeStudioLandscape"
    else:
        comp_id = "AnimeStudioV2" if is_v2 else "AnimeStudio"

    props = {
        "title": title or "PODKABAR",
        "scenes": built_scenes,
        "durationInSeconds": max(4, int(round(cursor))),
        "fps": target_fps,
        "studioTheme": valid_theme,
        "channelName": (channel_name or "PODKABAR").strip()[:28] or "PODKABAR",
        "watermarkText": (watermark_text or "").strip()[:32],
        "cleanMode": bool(clean_mode),
        "sources": [str(s).strip() for s in (sources or []) if str(s).strip()][:5],
    }

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    props_path = PROJECT_ROOT / f"temp_thumb_props_{int(time.time() * 1000)}.json"
    thumb_filename = f"preview_thumb_{clean_title}_{int(time.time())}.png"
    thumb_file = OUTPUT_DIR / thumb_filename

    try:
        props_path.write_text(json.dumps(props, ensure_ascii=False), encoding="utf-8")
        sc0 = built_scenes[0]
        sc0_dur = max(1.0, float(sc0.get("endSec", 4.0)) - float(sc0.get("startSec", 0.0)))
        thumb_sec = float(sc0.get("startSec", 0.0)) + min(0.85, sc0_dur * 0.45)
        thumb_frame = max(12, min(int(round(thumb_sec * target_fps)), 180))
        cmd = [
            *_remotion_cmd(),
            "still",
            "src/index.ts",
            comp_id,
            str(thumb_file),
            f"--props={str(props_path)}",
            f"--frame={thumb_frame}",
        ]
        subprocess.run(cmd, cwd=str(PROJECT_ROOT), check=True)
        return thumb_filename
    finally:
        try:
            props_path.unlink(missing_ok=True)
        except Exception:
            pass


def fetch_trending_news_radar(category: str = "all", ai_model: Optional[str] = None) -> Dict:
    cat_queries = {
        "all": "https://news.google.com/rss?hl=id&gl=ID&ceid=ID:id",
        "ekonomi": "https://news.google.com/rss/search?q=ekonomi+rupiah+harga+gaji+pajak+when:2d&hl=id&gl=ID&ceid=ID:id",
        "kebijakan": "https://news.google.com/rss/search?q=aturan+baru+pemerintah+subsidi+viral+when:2d&hl=id&gl=ID&ceid=ID:id",
        "tekno": "https://news.google.com/rss/search?q=teknologi+AI+aplikasi+keamanan+siber+indonesia+when:3d&hl=id&gl=ID&ceid=ID:id",
    }
    rss_url = cat_queries.get(category, cat_queries["all"])
    req = urllib.request.Request(rss_url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=15) as resp:
        xml_bytes = resp.read()

    root = ET.fromstring(xml_bytes)
    raw_items = []
    for item in root.findall("./channel/item")[:12]:
        raw_title = (item.findtext("title") or "").strip()
        source_el = item.find("source")
        source_name = (source_el.text or "").strip() if source_el is not None and source_el.text else ""
        if " - " in raw_title and not source_name:
            parts = raw_title.rsplit(" - ", 1)
            raw_title, source_name = parts[0].strip(), parts[1].strip()
        elif " - " in raw_title and source_name:
            raw_title = raw_title.rsplit(" - ", 1)[0].strip()
        if raw_title:
            raw_items.append({
                "title": raw_title,
                "source": source_name or "Media Nasional",
                "pubDate": (item.findtext("pubDate") or "").strip(),
            })

    if not raw_items:
        return {"status": "error", "error": "Tidak ada berita ditemukan dari RSS."}

    headlines_txt = "\n".join(
        f"{i+1}. [{it['source']}] {it['title']}" for i, it in enumerate(raw_items[:10])
    )
    prompt = (
        "Kamu adalah Produser Eksekutif channel berita singkat 'PodKabar'.\n"
        "Dari daftar berita aktual Indonesia berikut:\n"
        f"{headlines_txt}\n\n"
        "Pilih 3 berita paling berpotensi viral untuk penonton Indonesia (menyentuh dompet, kerjaan, HP, atau kebijakan publik).\n"
        "Jawab HANYA JSON valid berbentuk:\n"
        "{\n"
        '  "picks": [\n'
        "    {\n"
        '      "headline": "Ringkasan berita faktual max 12 kata",\n'
        '      "hook_angle": "Sudut pandang hook tajam untuk 3 detik pertama",\n'
        '      "suggested_title": "JUDUL SINGKAT KAPITAL MAX 5 KATA",\n'
        '      "idea_prompt": "Topik lengkap siap jadi input AI naskah podcast beserta faktanya",\n'
        '      "source": "Nama Media Sumber"\n'
        "    }\n"
        "  ]\n"
        "}"
    )

    used_model = _normalize_router_model(ai_model)
    try:
        payload = {
            "model": used_model,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0.4,
        }
        r = requests.post(
            f"{NINE_ROUTER_URL.rstrip('/')}/chat/completions",
            headers={"Authorization": f"Bearer {NINE_ROUTER_KEY}", "Content-Type": "application/json"},
            json=payload,
            timeout=35,
        )
        content = _extract_9router_content(r.text)
        m = re.search(r"\{.*\}", content, re.DOTALL)
        if m:
            parsed = json.loads(m.group(0))
            picks = parsed.get("picks", [])
            if isinstance(picks, list) and picks:
                return {"status": "success", "ai_curated": True, "picks": picks[:3], "raw_count": len(raw_items)}
    except Exception:
        pass

    fallback_picks = [
        {
            "headline": it["title"],
            "hook_angle": "Bahas dampak langsung berita ini ke dompet dan aktivitas harian masyarakat.",
            "suggested_title": " ".join(it["title"].upper().split()[:5]),
            "idea_prompt": f"{it['title']} (Sumber: {it['source']})",
            "source": it["source"],
        }
        for it in raw_items[:3]
    ]
    return {"status": "success", "ai_curated": False, "picks": fallback_picks, "raw_count": len(raw_items)}
