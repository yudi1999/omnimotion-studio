import json
import os
import re
import subprocess
import time
import urllib.request
from pathlib import Path
from typing import Dict, Optional

PROJECT_ROOT = Path(__file__).resolve().parent.parent
OUTPUT_DIR = PROJECT_ROOT / "output"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
from clipper_pro.podcast_suite import NINE_ROUTER_MODEL, NINE_ROUTER_URL, _load_local_env, _remotion_cmd

VALID_THEMES = {
    "obsidian_gold",
    "midnight_editorial",
    "paper_minimal",
    "crimson_bold",
    "sage_calm",
}

FALLBACK_QUOTES = {
    "stoik": {
        "tag": "STOIK",
        "quote": "Jangan habiskan energi menjelaskan niat baikmu\nke orang yang memang sudah berniat salah paham.",
        "author": "",
    },
    "finansial": {
        "tag": "FINANSIAL",
        "quote": "Gaji besar tanpa kontrol diri cuma bikin gaya hidup naik.\nYang bikin tenang itu aset yang tetap kerja saat lu tidur.",
        "author": "",
    },
    "malam": {
        "tag": "CATATAN MALAM",
        "quote": "Tenang bukan berarti kalah.\nKadang kita cuma lagi nyiapin langkah yang nggak perlu diumumkan.",
        "author": "",
    },
    "keras": {
        "tag": "REALITA",
        "quote": "Semua orang pengen hasil instan,\ntapi cuma sedikit yang tahan bosan di proses harian.",
        "author": "",
    },
    "sindir": {
        "tag": "REFLEKSI",
        "quote": "Lucu ya, yang paling keras ngomentarin hidup orang lain\nbiasanya paling rapuh waktu hidupnya sendiri diuji.",
        "author": "",
    },
}


def generate_quote_ai(topic: str = "", mood: str = "malam") -> Dict[str, str]:
    clean_topic = (topic or "").strip()
    clean_mood = (mood or "malam").strip().lower()
    env = _load_local_env()
    api_url = env.get("NINE_ROUTER_URL") or NINE_ROUTER_URL
    model = env.get("NINE_ROUTER_MODEL") or NINE_ROUTER_MODEL
    api_key = env.get("NINE_ROUTER_API_KEY") or env.get("NINE_ROUTER_KEY") or env.get("OPENAI_API_KEY") or os.getenv("GROQ_API_KEY", "")

    prompt = (
        "Buatkan 1 kutipan / status kata-kata bahasa Indonesia yang tajam, padat, relatable, "
        "dan cocok untuk Status WhatsApp / Instagram Story / Shorts.\n"
        f"Topik: {clean_topic or 'kehidupan, kerja keras, dan ketenangan diri'}\n"
        f"Nuansa/Mood: {clean_mood}\n"
        "Aturan ketat:\n"
        "- Maksimal 22 kata, pecah jadi 2 baris dengan \\n agar enak dibaca di layar HP.\n"
        "- Bahasa natural (boleh pakai 'lu/gue' atau 'kita' sesuai mood), JANGAN pakai klise motivasi murahan.\n"
        "- Balas HANYA JSON valid: {\"tag\": \"1-2 KATA KAPITAL\", \"quote\": \"baris 1\\nbaris 2\", \"author\": \"\"}"
    )

    try:
        payload = json.dumps({
            "model": model,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0.85,
            "max_tokens": 220,
        }).encode("utf-8")
        endpoint = api_url if api_url.rstrip("/").endswith("/chat/completions") else f"{api_url.rstrip("/")}/chat/completions"
        req = urllib.request.Request(
            endpoint,
            data=payload,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {api_key}",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=20) as resp:
            raw = json.loads(resp.read().decode("utf-8"))
        content = raw["choices"][0]["message"]["content"].strip()
        m = re.search(r"\{.*\}", content, re.DOTALL)
        if m:
            parsed = json.loads(m.group(0))
            q = str(parsed.get("quote") or "").strip()
            if q:
                return {
                    "tag": str(parsed.get("tag") or clean_mood.upper())[:24],
                    "quote": q,
                    "author": str(parsed.get("author") or "")[:40],
                }
    except Exception:
        pass

    fb = FALLBACK_QUOTES.get(clean_mood, FALLBACK_QUOTES["malam"]).copy()
    if clean_topic:
        fb["tag"] = clean_topic.upper()[:20]
    return fb


def render_quote_status(
    quote: str,
    author: str = "",
    tag: str = "CATATAN",
    theme: str = "obsidian_gold",
    bgm: str = "bgm/chill.mp3",
    duration_sec: int = 12,
    fmt: str = "both",
    watermark: str = "@podkabar",
) -> Dict[str, Optional[str]]:
    clean_quote = (quote or "").strip()
    if not clean_quote:
        raise ValueError("Kata-kata / quote tidak boleh kosong.")

    valid_theme = theme if theme in VALID_THEMES else "obsidian_gold"
    dur = max(5, min(30, int(duration_sec or 12)))
    fmt_clean = (fmt or "both").lower()
    if fmt_clean not in {"png", "mp4", "both"}:
        fmt_clean = "both"

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    ts = int(time.time())
    slug = re.sub(r"[^a-zA-Z0-9]+", "_", clean_quote[:28]).strip("_").lower() or "quote"
    base_name = f"status_{slug}_{ts}"

    props = {
        "quote": clean_quote,
        "author": (author or "").strip()[:48],
        "tag": (tag or "").strip()[:24],
        "theme": valid_theme,
        "bgm": (bgm or "none").strip(),
        "durationInSeconds": dur,
        "watermark": (watermark or "").strip()[:32],
    }

    props_path = PROJECT_ROOT / f"temp_quote_props_{ts}.json"
    png_filename: Optional[str] = None
    mp4_filename: Optional[str] = None

    try:
        props_path.write_text(json.dumps(props, ensure_ascii=False), encoding="utf-8")

        if fmt_clean in {"png", "both"}:
            png_filename = f"{base_name}.png"
            png_path = OUTPUT_DIR / png_filename
            still_frame = max(30, int(round(dur * 30 * 0.78)))
            cmd_png = [
                *_remotion_cmd(),
                "still",
                "src/index.ts",
                "QuoteStatus",
                str(png_path),
                f"--props={str(props_path)}",
                f"--frame={still_frame}",
            ]
            subprocess.run(cmd_png, cwd=str(PROJECT_ROOT), check=True)

        if fmt_clean in {"mp4", "both"}:
            mp4_filename = f"{base_name}.mp4"
            mp4_path = OUTPUT_DIR / mp4_filename
            cmd_mp4 = [
                *_remotion_cmd(),
                "render",
                "src/index.ts",
                "QuoteStatus",
                str(mp4_path),
                f"--props={str(props_path)}",
                "--codec=h264",
                "--audio-codec=aac",
            ]
            subprocess.run(cmd_mp4, cwd=str(PROJECT_ROOT), check=True)

        return {
            "png_filename": png_filename,
            "png_url": f"/api/output/{png_filename}" if png_filename else None,
            "mp4_filename": mp4_filename,
            "mp4_url": f"/api/output/{mp4_filename}" if mp4_filename else None,
        }
    finally:
        try:
            props_path.unlink(missing_ok=True)
        except Exception:
            pass
