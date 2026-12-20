"""
Automatic Social Media Caption Generator (TikTok, Instagram Reels, YouTube Shorts)
- Runs automatically whenever a video finishes rendering in OmniMotion / Podcast Studio
- Uses 9router AI with rich Indonesian creator copywriting + smart local template fallback
- Persists <video_stem>_captions.json and <video_stem>_metadata.txt in output/
"""

import json
import os
import re
import urllib.request
from pathlib import Path
from typing import Dict, List, Optional

NINE_ROUTER_URL = os.environ.get("NINE_ROUTER_URL", "https://api.groq.com/openai/v1")
NINE_ROUTER_KEY = os.environ.get("NINE_ROUTER_KEY", os.getenv("GROQ_API_KEY", ""))
NINE_ROUTER_MODEL = os.environ.get("NINE_ROUTER_MODEL", "openai/gpt-oss-120b")
FALLBACK_ROUTER_MODELS = [
    "openai/gpt-oss-120b",
    "qwen/qwen3.8-27b",
    "openai/gpt-oss-20b",
]


def _fmt_ts(sec: float) -> str:
    s = max(0, int(round(sec)))
    return f"{s // 60:02d}:{s % 60:02d}"


def _extract_router_content(raw: str) -> str:
    text = (raw or "").strip()
    if text.startswith("data:") or "\ndata:" in text:
        parts: List[str] = []
        for line in text.splitlines():
            ln = line.strip()
            if not ln.startswith("data:"):
                continue
            payload_str = ln[5:].strip()
            if not payload_str or payload_str == "[DONE]":
                continue
            try:
                obj = json.loads(payload_str)
                choices = obj.get("choices") or []
                if not choices:
                    continue
                delta = choices[0].get("delta") or {}
                if delta.get("content"):
                    parts.append(str(delta["content"]))
                elif choices[0].get("message", {}).get("content"):
                    parts.append(str(choices[0]["message"]["content"]))
            except Exception:
                continue
        if parts:
            return "".join(parts).strip()
    try:
        obj = json.loads(text)
        return str((obj.get("choices") or [{}])[0].get("message", {}).get("content", "")).strip()
    except Exception:
        return text


def _read_srt_summary(srt_path: Path) -> str:
    if not srt_path.exists():
        return ""
    lines = []
    for ln in srt_path.read_text(encoding="utf-8", errors="replace").splitlines():
        s = ln.strip()
        if not s or s.isdigit() or "-->" in s:
            continue
        lines.append(s)
    return " ".join(lines).strip()


def _transcribe_video_quick(video_path: Path) -> str:
    try:
        from faster_whisper import WhisperModel
        wm = WhisperModel("base", device="cpu", compute_type="int8", cpu_threads=4)
        segs, _ = wm.transcribe(str(video_path), language="id")
        return " ".join(s.text.strip() for s in segs).strip()
    except Exception:
        return ""


def _build_chapters(scenes: Optional[List[Dict]]) -> List[str]:
    if not scenes:
        return []
    chapters: List[str] = []
    for sc in scenes:
        ts = _fmt_ts(float(sc.get("startSec", 0) or 0))
        who = str(sc.get("character", "")).strip().upper()
        snippet = str(sc.get("dialog", "")).strip()
        if len(snippet) > 58:
            snippet = snippet[:55].rstrip() + "..."
        if who:
            chapters.append(f"{ts} {who}: {snippet}")
        elif snippet:
            chapters.append(f"{ts} {snippet}")
    return chapters


def _detect_hosts(scenes: Optional[List[Dict]]) -> List[str]:
    if not scenes:
        return []
    seen: List[str] = []
    for sc in scenes:
        for key in ("character", "coStar"):
            name = str(sc.get(key, "") or "").strip().lower()
            if name and name != "none" and name not in seen:
                seen.append(name)
    return [n.capitalize() for n in seen]


def _make_topic_tags(title: str, context_text: str) -> List[str]:
    blob = f"{title} {context_text}".lower()
    tags = ["#PodcastRaka", "#AnimasiIndonesia"]
    if any(k in blob for k in ("ai", "chatgpt", "gemini", "otomatis", "otomasi")):
        tags.extend(["#TipsAI", "#BelajarAI", "#CuanDariAI"])
    if any(k in blob for k in ("cuan", "uang", "duit", "bisnis", "umkm", "produk digital", "jasa")):
        tags.extend(["#IdeBisnis", "#SideHustleIndonesia", "#BisnisDigital"])
    if any(k in blob for k in ("ekonomi", "berita", "isu", "bbm", "harga", "kebijakan")):
        tags.extend(["#BeritaTerkini", "#IsuEkonomi", "#PodcastBerita"])
    if any(k in blob for k in ("komedi", "ngakak", "kocak", "gaji")):
        tags.extend(["#KomediIndonesia", "#Ngakak"])
    dedup = []
    for t in tags:
        if t not in dedup:
            dedup.append(t)
    return dedup[:7]


def _build_fallback_captions(
    title: str,
    scenes: Optional[List[Dict]],
    context_text: str,
    chapters: List[str],
) -> Dict:
    clean_title = re.sub(r"[\\/*?:\"<>|]+", " ", title or "PODCAST RAKA").strip()
    nice_title = clean_title.title() if clean_title.isupper() else clean_title
    hosts = _detect_hosts(scenes)
    host_label = " & ".join(hosts[:2]) if len(hosts) >= 2 else (hosts[0] if hosts else "Podcast Raka")
    tags = _make_topic_tags(clean_title, context_text)
    tag_str_tt = " ".join(tags + ["#FYP"])
    tag_str_ig = " ".join(tags + ["#ReelsIndonesia"])
    tag_str_yt = " ".join(tags[:5] + ["#Shorts"])

    snippets = []
    if scenes:
        for sc in scenes[1:5]:
            d = str(sc.get("dialog", "")).strip()
            if d:
                snippets.append(d if len(d) <= 95 else d[:92].rstrip() + "...")
    elif context_text:
        for part in re.split(r"(?<=[.!?])\s+", context_text.strip())[:3]:
            if part:
                snippets.append(part if len(part) <= 95 else part[:92].rstrip() + "...")

    bullets = "\n".join(f"✅ {s}" for s in snippets[:3]) if snippets else f"✅ Pembahasan lengkap seputar {nice_title}"

    tiktok = (
        f"Ternyata begini faktanya soal {nice_title} 👀🔥 Simak obrolan {host_label} sampai habis!\n\n"
        f"Menurut kalian gimana? Tulis pendapat kalian di komentar 👇\n\n"
        f"{tag_str_tt}"
    )
    instagram = (
        f"{nice_title} — wajib simak bareng {host_label}! 🎙️✨\n\n"
        f"Poin penting yang dibahas:\n{bullets}\n\n"
        f"Setuju sama pembahasan kali ini? Share ke temen kamu biar makin banyak yang tahu! 🚀\n\n"
        f"{tag_str_ig}"
    )
    short_topic = nice_title[:36].strip()
    yt_titles = [
        f"Kenapa {short_topic}?",
        f"Fakta Tersembunyi: {short_topic}",
        f"Banyak yang Salah Paham Soal {short_topic}",
    ]
    chap_block = ("\n\n📌 Chapters:\n" + "\n".join(chapters)) if chapters else ""
    yt_desc = (
        f"Di episode kali ini, {host_label} membahas tuntas soal {nice_title} dengan gaya santai dan poin-poin praktis.\n\n"
        f"Jangan lupa LIKE, KOMEN pendapat kalian, dan SUBSCRIBE biar gak ketinggalan episode selanjutnya!"
        f"{chap_block}\n\n"
        f"{tag_str_yt}"
    )
    pinned = f"Kalau menurut kalian sendiri soal {nice_title}, lebih setuju sama argumen siapa nih? Tulis di bawah 👇🔥"

    return {
        "tiktok": tiktok,
        "instagram": instagram,
        "youtube_titles": yt_titles,
        "youtube_description": yt_desc,
        "pinned_comment": pinned,
        "ai_powered": False,
        "model": "local-template",
    }


def _call_9router_captions(
    title: str,
    context_text: str,
    hosts: List[str],
    chapters: List[str],
    ai_model: str = "",
) -> Optional[Dict]:
    host_str = " & ".join(hosts[:2]) if hosts else "Host Podcast"
    chap_text = "\n".join(chapters[:12]) if chapters else "(tidak ada chapter)"
    prompt = (
        "Kamu adalah Social Media Strategist video pendek Indonesia (TikTok, Instagram Reels, YouTube Shorts).\n"
        f"Judul Video: {title}\n"
        f"Tokoh/Host: {host_str}\n"
        f"Isi / Transkrip Dialog:\n{context_text[:2200]}\n\n"
        f"Chapters:\n{chap_text}\n\n"
        "Buat caption siap upload untuk channel PODKABAR dalam Bahasa Indonesia santai, tajam, dan relevan dengan isi video di atas.\n"
        "ATURAN HASHTAG (WAJIB): Gunakan HANYA hashtag niche berita/edukasi/keuangan/tech Indonesia (#BeritaTerkini #EdukasiFinansial #FaktaUnik #PodcastIndonesia #PodKabar #Shorts). DILARANG KERAS memakai hashtag motivasi/nyasar bahasa Inggris seperti #lifeisbutadream, #inspiration, #motivation, atau #quotes!\n"
        "KEMBALIKAN HANYA JSON VALID tanpa markdown tambahan dengan struktur persis:\n"
        "{\n"
        '  "tiktok": "Hook 1-2 kalimat + CTA biner 1-kata + 5-7 hashtag niche berita/edukasi Indonesia termasuk #FYP",\n'
        '  "instagram": "Hook + 3 poin bullet ✅ singkat dari isi video + ajakan share/save + 6-8 hashtag Reels Indonesia",\n'
        '  "youtube_titles": ["Judul Curiosity Gap 1 (WAJIB < 55 karakter, memancing rasa penasaran, tanpa clickbait murahan)", "Judul Curiosity Gap 2 (< 55 karakter)", "Judul Curiosity Gap 3 (< 55 karakter)"],\n'
        '  "youtube_description": "Ringkasan tajam 2 kalimat + ajakan cek Video Terkait di bawah + 4-5 hashtag niche berita/edukasi (#BeritaTerkini #PodKabar #Shorts)",\n'
        '  "pinned_comment": "1 pertanyaan biner 2 pilihan yang bisa dijawab netizen cukup 1 kata (misal: Jawab PERNAH atau BELUM!)"\n'
        "}"
    )
    payload = {
        "messages": [
            {"role": "system", "content": "Kamu ahli copywriting TikTok, IG Reels, dan YouTube Shorts Indonesia. Jawab hanya JSON valid."},
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.65,
        "max_tokens": 1200,
    }
    _norm = (ai_model or "").strip()
    if _norm.startswith("groq/"): _norm = _norm[5:]
    elif _norm.startswith(("ag/", "cx/")): _norm = NINE_ROUTER_MODEL
    candidates = ([_norm] if _norm else []) + [m for m in FALLBACK_ROUTER_MODELS if m != _norm]
    for mdl in candidates:
        try:
            payload["model"] = mdl
            req = urllib.request.Request(
                f"{NINE_ROUTER_URL.rstrip('/')}/chat/completions",
                data=json.dumps(payload).encode("utf-8"),
                headers={
                    "Authorization": f"Bearer {NINE_ROUTER_KEY}",
                    "Content-Type": "application/json",
                    "User-Agent": "OmniMotionStudio/1.0",
                },
            )
            with urllib.request.urlopen(req, timeout=25) as resp:
                raw = resp.read().decode("utf-8", errors="replace")
            content = _extract_router_content(raw)
            m = re.search(r"\{.*\}", content, re.DOTALL)
            if not m:
                continue
            parsed = json.loads(m.group(0))
            tt = str(parsed.get("tiktok", "")).strip()
            ig = str(parsed.get("instagram", "")).strip()
            yt_titles = [str(x).strip() for x in (parsed.get("youtube_titles") or []) if str(x).strip()][:3]
            yt_desc = str(parsed.get("youtube_description", "")).strip()
            pinned = str(parsed.get("pinned_comment", "")).strip()
            if not (tt and ig and yt_desc):
                continue
            if chapters and "Chapters:" not in yt_desc:
                yt_desc = yt_desc + "\n\n📌 Chapters:\n" + "\n".join(chapters)
            return {
                "tiktok": tt,
                "instagram": ig,
                "youtube_titles": yt_titles or [f"{title} #Shorts"],
                "youtube_description": yt_desc,
                "pinned_comment": pinned,
                "ai_powered": True,
                "model": mdl,
            }
        except Exception:
            continue
    return None


def format_metadata_text(title: str, captions: Dict, chapters: Optional[List[str]] = None) -> str:
    yt_titles = captions.get("youtube_titles") or [f"{title} #Shorts"]
    lines = [
        f"=== METADATA & AUTO CAPTION: {title} ===",
        "",
        "1. CAPTION TIKTOK:",
        captions.get("tiktok", ""),
        "",
        "2. CAPTION INSTAGRAM REELS:",
        captions.get("instagram", ""),
        "",
        "3. JUDUL YOUTUBE SHORTS:",
        *(f"   - {t}" for t in yt_titles),
        "",
        "4. DESKRIPSI YOUTUBE SHORTS:",
        captions.get("youtube_description", ""),
        "",
        "5. PINNED COMMENT:",
        captions.get("pinned_comment", ""),
    ]
    if chapters and "Chapters:" not in captions.get("youtube_description", ""):
        lines.extend(["", "6. YOUTUBE CHAPTERS:", *chapters])
    return "\n".join(lines).strip() + "\n"


def generate_social_captions(
    title: str,
    output_filename: str = "",
    scenes: Optional[List[Dict]] = None,
    script_text: str = "",
    transcript: str = "",
    ai_model: str = "",
    output_dir: Optional[Path] = None,
) -> Dict:
    """Generate structured TikTok/IG/YouTube Shorts captions and persist alongside the video."""
    base_dir = Path(__file__).resolve().parent.parent
    out_dir = output_dir or (base_dir / "output")
    out_dir.mkdir(parents=True, exist_ok=True)

    stem = ""
    if output_filename:
        stem = output_filename.replace("_16x9.mp4", "").replace(".mp4", "")

    chapters = _build_chapters(scenes)
    hosts = _detect_hosts(scenes)

    parts = []
    if scenes:
        parts.append("\n".join(f"{str(s.get('character','')).upper()}: {s.get('dialog','')}" for s in scenes if s.get("dialog")))
    if script_text:
        parts.append(script_text.strip())
    if transcript:
        parts.append(transcript.strip())
    if not parts and stem:
        srt_text = _read_srt_summary(out_dir / f"{stem}.srt")
        if srt_text:
            parts.append(srt_text)
    if not parts and output_filename and (out_dir / output_filename).exists():
        whisper_txt = _transcribe_video_quick(out_dir / output_filename)
        if whisper_txt:
            parts.append(whisper_txt)

    context_text = "\n".join(p for p in parts if p).strip() or title
    captions = _call_9router_captions(title, context_text, hosts, chapters, ai_model=ai_model)
    if not captions:
        captions = _build_fallback_captions(title, scenes, context_text, chapters)

    captions["title"] = title
    captions["filename"] = output_filename
    captions["chapters"] = chapters
    meta_text = format_metadata_text(title, captions, chapters=chapters)
    captions["metadata_text"] = meta_text

    if stem:
        cap_json_path = out_dir / f"{stem}_captions.json"
        cap_json_path.write_text(json.dumps(captions, ensure_ascii=False, indent=2), encoding="utf-8")
        meta_path = out_dir / f"{stem}_metadata.txt"
        meta_path.write_text(meta_text, encoding="utf-8")
        captions["metadata_filename"] = meta_path.name
        captions["captions_filename"] = cap_json_path.name

    return captions


def load_or_generate_captions_for_file(
    filename: str,
    output_dir: Optional[Path] = None,
    force_regen: bool = False,
    title_override: str = "",
) -> Dict:
    """Load saved social captions for a video file, or auto-generate them from SRT/Whisper."""
    base_dir = Path(__file__).resolve().parent.parent
    out_dir = output_dir or (base_dir / "output")
    stem = filename.replace("_16x9.mp4", "").replace(".mp4", "")
    cap_json_path = out_dir / f"{stem}_captions.json"

    if not force_regen and cap_json_path.exists():
        try:
            data = json.loads(cap_json_path.read_text(encoding="utf-8"))
            if data.get("tiktok") and data.get("instagram") and data.get("youtube_description"):
                return data
        except Exception:
            pass

    inferred_title = title_override.strip() or re.sub(r"^(film_animasi_|yt_[^_]+_|script_[^_]+_|pro_[^_]+_|anime_2d_[^_]+_)", "", stem).replace("_", " ").strip()
    if not inferred_title:
        inferred_title = stem.replace("_", " ")

    scenes = None
    props_path = base_dir / "props_anime_studio.json"
    if props_path.exists():
        try:
            props = json.loads(props_path.read_text(encoding="utf-8"))
            audio_src = str(props.get("audioSrc", ""))
            clean_props_title = re.sub(r'[\\/*?:"<>|]', "", str(props.get("title", ""))).strip()[:38].replace(" ", "_")
            if clean_props_title and clean_props_title.lower() in stem.lower():
                scenes = props.get("scenes")
                inferred_title = title_override.strip() or str(props.get("title", inferred_title))
            elif audio_src and stem.lower() in audio_src.lower():
                scenes = props.get("scenes")
        except Exception:
            pass

    return generate_social_captions(
        title=inferred_title,
        output_filename=filename,
        scenes=scenes,
        output_dir=out_dir,
    )
