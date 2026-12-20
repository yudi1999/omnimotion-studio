"""
Multi-Scene 2D Anime & Cartoon Film Studio Backend
- Generates multi-scene storyboards from a single story idea
- Synthesizes per-scene character voices via VoiceStudio OmniVoice
- Concatenates master audio, aligns per-scene subtitles, and renders AnimeStudio in Remotion
"""

import os
import re
import sys
import json
import math
import time
import uuid
import hashlib
import shutil
import wave
import struct
import urllib.request
import subprocess
from pathlib import Path
from typing import List, Dict, Optional

NINE_ROUTER_URL = os.environ.get("NINE_ROUTER_URL", "https://api.groq.com/openai/v1")
NINE_ROUTER_KEY = os.environ.get("NINE_ROUTER_KEY", os.getenv("GROQ_API_KEY", ""))
NINE_ROUTER_MODEL = os.environ.get("NINE_ROUTER_MODEL", "openai/gpt-oss-120b")
FALLBACK_ROUTER_MODELS = [
    "openai/gpt-oss-120b",
    "qwen/qwen3.8-27b",
    "openai/gpt-oss-20b",
]


def _normalize_router_model(model_name: str = "") -> str:
    m = (model_name or "").strip()
    if not m:
        return NINE_ROUTER_MODEL
    if m.startswith("groq/"):
        return m[5:]
    if m.startswith(("ag/", "cx/")):
        return NINE_ROUTER_MODEL
    return m


def _extract_9router_content(raw: str) -> str:
    """Extract assistant content from either standard JSON or SSE chat.completion.chunk streams."""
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
            return "".join(parts)
    clean_raw = text.split("\ndata:")[0].strip()
    data = json.loads(clean_raw)
    return str(data["choices"][0]["message"]["content"])

BASE_DIR = Path(__file__).resolve().parent.parent
PUBLIC_DIR = BASE_DIR / "public"
AUDIO_ANIM_DIR = PUBLIC_DIR / "audio_anim"
OUTPUT_DIR = BASE_DIR / "output"
TEMP_DIR = BASE_DIR / "temp"
TEMP_STORY_DIR = TEMP_DIR / "anime_story"
PROJECTS_DIR = TEMP_DIR / "anime_projects"

AUDIO_ANIM_DIR.mkdir(parents=True, exist_ok=True)
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
TEMP_DIR.mkdir(parents=True, exist_ok=True)
TEMP_STORY_DIR.mkdir(parents=True, exist_ok=True)
TTS_CACHE_DIR = TEMP_DIR / "tts_cache"
TTS_CACHE_DIR.mkdir(parents=True, exist_ok=True)
MANIFEST_DIR = TEMP_DIR / "render_manifests"
MANIFEST_DIR.mkdir(parents=True, exist_ok=True)
PROJECTS_DIR.mkdir(parents=True, exist_ok=True)


def save_story_project(title: str, scenes: List[Dict]) -> str:
    clean = re.sub(r'[\\/*?:"<>|&%!^(),\'+]', "", title).strip()[:40].replace(" ", "_") or "project"
    path = PROJECTS_DIR / f"{clean}.json"
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"title": title, "scenes": scenes}, f, indent=2, ensure_ascii=False)
    return path.name


def list_story_projects() -> List[Dict]:
    items = []
    for p in sorted(PROJECTS_DIR.glob("*.json"), key=lambda x: x.stat().st_mtime, reverse=True):
        try:
            d = json.load(open(p, "r", encoding="utf-8"))
            items.append({
                "filename": p.name,
                "title": d.get("title", p.stem),
                "scene_count": len(d.get("scenes", [])),
                "scenes": d.get("scenes", []),
            })
        except Exception:
            pass
    return items


def _is_numbered_list_idea(idea: str) -> bool:
    """Detect whether the user explicitly asks for a numbered list (e.g. '10 ide', '5 cara', '7 tips')."""
    low = (idea or "").lower()
    return bool(re.search(r"\b\d+\s+(ide|cara|tips|langkah|alasan|strategi|peluang|fakta|kesalahan)\b", low)) or any(
        k in low for k in ("daftar ", "rekomendasi ")
    )


def _generate_story_outline(
    idea: str,
    genre: str,
    num_scenes: int,
    cast_names: str,
    tone_desc: str,
    ai_model: str,
    social_issue: str = "",
) -> Dict:
    """Step 1 of Anime Director: build a Story Bible + But/Therefore (TAPI/KARENA ITU) causal outline."""
    is_list = _is_numbered_list_idea(idea)
    ki_end = max(2, round(num_scenes * 0.2))
    sho_end = max(ki_end + 2, round(num_scenes * 0.65))
    ten_end = max(sho_end + 1, num_scenes - 1)

    social_block = (
        f"Isu Sosial/Lingkungan yang WAJIB menyatu ke hidup tokoh (metode Ghibli/Shinkai — dialami langsung lewat masalah sehari-hari, BUKAN ceramah): {social_issue}\n"
        if social_issue.strip()
        else ""
    )

    if is_list:
        structure_rules = (
            f"- Topik ini meminta daftar poin/ide ('{idea}'), kemas dalam cerita anime 2 karakter yang tetap punya hubungan sebab-akibat.\n"
            f"- Gunakan HANYA 2 pemeran ({cast_names}), DILARANG menyebut nama orang lain di luar mereka.\n"
            f"- Scene 1: Situasi nyata/masalah personal yang dialami tokoh + Poin #1.\n"
            f"- Scene 2..{num_scenes - 1}: Tiap scene membahas 1 poin spesifik secara berurutan, dengan jembatan TAPI / KARENA ITU dari ucapan scene sebelumnya.\n"
            f"- Scene {num_scenes}: Poin #{num_scenes} + keputusan/aksi nyata yang menjawab situasi Scene 1."
        )
    else:
        genre_focus = {
            "social_drama": "Drama realitas sosial & lingkungan ala Studio Ghibli / Makoto Shinkai: dampak nyata ke hidup orang kecil, dilema moral, empati manusiawi.",
            "slice_of_life": "Slice of Life hangat & relatable: momen sehari-hari, detail kecil kehidupan di Indonesia, ketegangan halus antar-tokoh, dan pesan menyentuh.",
            "business": "Cerita perjuangan usaha/cuan sehari-hari yang membumi (UMKM, freelance, tagihan, klien nyata) — HINDARI istilah korporat kaku seperti 'validasi', 'alokasi dana', atau 'investor pitch'.",
            "tech": "Cerita nyata bagaimana teknologi/AI memengaruhi pekerjaan, peluang, atau hubungan manusia di sekitar tokoh.",
            "mystery": "Misteri bertahap: setiap petunjuk HARUS muncul lebih dulu di adegan sebelumnya sebelum dibahas di adegan berikutnya (DILARANG memunculkan benda tiba-tiba seperti kotak/catatan tanpa pernah diperkenalkan!).",
            "podcast": "Alur diskusi 2 host yang saling menyanggah dan memperdalam argumen secara runut dari premis, contoh nyata, sisi kontra, hingga kesimpulan.",
            "comedy": "Komedi situasi Indonesia: niat baik yang memicu salah paham berantai lewat sebab-akibat ('TAPI...' lalu 'KARENA ITU...'), bukan humor random.",
        }.get(genre, "Cerita anime dengan alur sebab-akibat yang kuat dan emosional.")
        structure_rules = (
            f"- Terapkan aturan **BUT / THEREFORE (TAPI / KARENA ITU)** + struktur **Kishōtenketsu** untuk {num_scenes} scene:\n"
            f"  * Ki (Scene 1..{ki_end}): Situasi awal konkret, taruhan emosi pribadi (kenapa masalah ini penting bagi tokoh), dan setting tunggal yang jelas.\n"
            f"  * Shō (Scene {ki_end + 1}..{sho_end}): Upaya/ide tokoh berkembang, TAPI muncul hambatan nyata atau perbedaan sudut pandang.\n"
            f"  * Ten (Scene {sho_end + 1}..{ten_end}): KARENA hambatan tadi, terjadi titik balik/krisis atau kejutan perspektif yang mengubah sikap tokoh.\n"
            f"  * Ketsu (Scene {ten_end + 1}..{num_scenes}): Keputusan akhir / solusi membumi yang menutup cerita secara bermakna.\n"
            "- ATURAN ESTAFET KONTINUITAS (WAJIB): Scene 1 HARUS membuka situasi dari nol (JANGAN mulai dengan 'Baiklah' atau seolah menjawab kalimat sebelumnya). Di setiap elemen 'outline', tulis: 'Scene X: [Yang terjadi/diucap di Scene X] -> [Pemicu ke Scene X+1]'.\n"
            "- DILARANG KERAS menyebut benda atau kejadian baru di Scene X+1 yang belum diperkenalkan di Scene X!\n"
            "- Semua kalimat harus berbahasa Indonesia alami sehari-hari (JANGAN pakai kata Inggris nyasar seperti 'napkin', 'data curah hujan', dll).\n"
            f"- {genre_focus}\n"
            f"- Gunakan HANYA 2 pemeran ({cast_names}), DILARANG menyebut nama orang lain di luar layar."
        )

    prompt = (
        f"Buat STORY BIBLE & OUTLINE ANIME yang super nyambung (hukum sebab-akibat TAPI/KARENA ITU) untuk TEPAT {num_scenes} scene.\n"
        f"Ide: {idea}\nGenre: {genre}\nGaya/Tone: {tone_desc}\nPemeran: {cast_names}\n"
        f"{social_block}"
        "ATURAN KETAT:\n"
        f"{structure_rules}\n"
        "- Pilih 1 'setting' utama dari ('room', 'cafe', 'office', 'cyber_grid') yang masuk akal untuk semua scene.\n"
        "- Balas HANYA JSON valid:\n"
        "{\"title\": \"JUDUL SINGKAT KAPITAL\", \"setting\": \"cafe\", \"emotional_stakes\": \"1 kalimat alasan kenapa masalah ini penting bagi tokoh\", \"social_thread\": \"1 kalimat bagaimana isu sosial/tema terasa nyata dalam hidup tokoh\", \"outline\": [\"Scene 1: ...\", \"Scene 2: ...\", ...]}"
    )
    payload = {
        "model": ai_model,
        "messages": [
            {"role": "system", "content": "Kamu adalah Sutradara Anime & Penulis Skenario Senior (menguasai aturan But/Therefore, Kishōtenketsu, dan integrasi isu sosial ala Ghibli/Shinkai)."},
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.45,
        "max_tokens": 1800,
    }
    raw = ""
    _norm_ai = _normalize_router_model(ai_model)
    candidates = [_norm_ai] + [m for m in FALLBACK_ROUTER_MODELS if m != _norm_ai]
    last_err = None
    for mdl in candidates:
        try:
            payload["model"] = mdl
            payload["max_tokens"] = 4096 if "gemini" in mdl.lower() else 1800
            req = urllib.request.Request(
                f"{NINE_ROUTER_URL.rstrip('/')}/chat/completions",
                data=json.dumps(payload).encode("utf-8"),
                headers={
                    "Authorization": f"Bearer {NINE_ROUTER_KEY}",
                    "Content-Type": "application/json",
                    "User-Agent": "OmniMotionStudio/1.0",
                },
            )
            with urllib.request.urlopen(req, timeout=45) as resp:
                raw = resp.read().decode("utf-8", errors="replace")
            content = _extract_9router_content(raw)
            if content.strip():
                break
        except Exception as e:
            last_err = e
    if not raw and last_err:
        raise last_err
    content = _extract_9router_content(raw)
    m = re.search(r"\{.*\}", content, re.DOTALL)
    if not m:
        return {}
    parsed = json.loads(m.group(0))
    outline = [str(x).strip() for x in parsed.get("outline", []) if str(x).strip()][:num_scenes]
    return {
        "title": str(parsed.get("title", "")).strip(),
        "setting": str(parsed.get("setting", "")).strip(),
        "emotional_stakes": str(parsed.get("emotional_stakes", "")).strip(),
        "social_thread": str(parsed.get("social_thread", "")).strip(),
        "outline": outline,
    }


def _call_9router_storyboard(
    idea: str,
    genre: str,
    num_scenes: int,
    cast_pair: str = "auto",
    tone: str = "tongkrongan",
    min_duration_sec: int = 0,
    ai_model: str = "",
    continuation_context: str = "",
    social_issue: str = "",
) -> Dict:
    """Call user's 9router OpenAI-compatible API to auto-direct a multi-scene animated film."""
    genre_map = {
        "social_drama": "Drama Sosial & Lingkungan (cerita manusiawi ala Studio Ghibli / Makoto Shinkai: dampak isu sosial/lingkungan terasa lewat pilihan hidup, konflik batin, dan kondisi sekitar tokoh, BUKAN ceramah)",
        "slice_of_life": "Slice of Life Indonesia (obrolan sehari-hari yang hangat, detail hidup nyata seperti kosan/hujan/kerjaan, subteks emosi, dan refleksi ringan yang mengena)",
        "podcast": "Podcast 2D animasi dua host (obrolan seru YouTube/TikTok/IG, saling lempar opini, insight tajam, dan ajakan komen/subscribe di akhir)",
        "comedy": "Komedi situasi 2D animasi Indonesia yang hangat, jenaka, spontan, dengan kontras karakter dan sebab-akibat yang rapi",
        "mystery": "Misteri / horor ringan dengan atmosfer tegang, petunjuk bertahap yang jelas, dan plot twist yang terhubung ke petunjuk awal",
        "tech": "Edukasi & cerita teknologi/AI yang membumi, praktis, menunjukkan dampak nyata ke kehidupan pekerja/UMKM di Indonesia",
        "business": "Cerita usaha, kerja keras & peluang cuan yang membumi (UMKM, freelancer, tagihan nyata) — bahasa manusiawi sehari-hari, tanpa istilah korporat kaku",
    }
    genre_desc = genre_map.get(genre, genre_map["comedy"])

    tone_map = {
        "tongkrongan": "Santai, akrab, hangat, dan suportif gaya ngobrol anak muda Indonesia sehari-hari (TIDAK sarkas, TIDAK sinis).",
        "sinematik": "Sinematik Emosional ala Anime (kalimat berasa, penuh subteks, menyentuh hati, punya ketukan jeda dan detail visual/suasana nyata).",
        "satir": "Satir Sosial & Kritis yang cerdas dan menyentil realitas masyarakat tanpa terkesan menggurui.",
        "inspiratif": "Inspiratif, jujur, dan membangun harapan di tengah tantangan hidup nyata.",
        "absurd": "Komedi absurd / chaos penuh salah paham tak terduga dan reaksi ekspresif yang bikin ngakak.",
        "sarkas": "Komedi sarkas / deadpan nyindir halus tapi nyelekit dan kocak.",
        "investigasi": "Jurnalisme berita tajam, berbasis fakta, kritis namun tetap mudah dipahami penonton YouTube/TikTok.",
        "debat": "Debat 2 sudut pandang yang hidup, saling menyanggah argumen secara cerdas dan penuh argumen kuat.",
        "storytelling": "Narasi Storytelling Investigasi (Curiosity Gap + Open Loop + Plot Twist + Payoff di akhir ala dokumenter/Ferry Irwandi).",
    }
    tone_desc = tone_map.get(tone, tone_map["tongkrongan"])

    solo_map = {
        "solo_raka": "raka",
        "solo_dimas": "dimas",
        "solo_kael": "kael",
        "solo_sari": "sari",
        "solo_dito": "dito",
    }
    solo_char = solo_map.get(cast_pair)
    pair_map = {
        "raka_dito": ("raka", "dito"),
        "raka_dimas": ("raka", "dimas"),
        "raka_kael": ("raka", "kael"),
        "raka_sari": ("raka", "sari"),
        "dito_kael": ("dito", "kael"),
    }
    forced_pair = None if solo_char else pair_map.get(cast_pair)
    if solo_char:
        cast_instruction = (
            f"MODE SOLO STORYTELLER: WAJIB gunakan HANYA 1 karakter '{solo_char}' sebagai narator tunggal di SEMUA scene "
            f"dan WAJIB set 'coStar': 'none' di SEMUA scene. DILARANG memunculkan karakter kedua."
        )
    elif forced_pair:
        cast_instruction = f"WAJIB gunakan TEPAT 2 karakter ini: '{forced_pair[0]}' dan '{forced_pair[1]}' bergantian di semua scene."
    else:
        cast_instruction = "Pilih TEPAT 2 karakter yang paling cocok dan pertahankan keduanya di semua scene."

    is_news_podcast = genre == "podcast" and (min_duration_sec >= 45 or tone in ("investigasi", "debat", "tongkrongan", "storytelling"))
    is_list = _is_numbered_list_idea(idea)
    if is_news_podcast:
        if tone == "tongkrongan":
            pod_lang_rule = (
                "- GAYA BAHASA WAJIB: Obrolan Podcast Indonesia yang santai, cerdas, spontan, dan punya HUMOR NATURAL ('gue/lu', 'dim', 'bro', 'lah', 'kirain', 'banget', 'jangan halu').\n"
                "- RITME CEPAT & PUNCHY: Jangan bertele-tele seperti kuliah atau berita TV! Buat tektokan tanya-jawab / tebak-punchline yang singkat dan ngena (10-20 kata per segmen, 1-2 kalimat pendek).\n"
                "- DILARANG KERAS BAHASA FORMAL / KORAN: Jangan pakai kalimat kaku seperti 'menggerus daya beli', 'tata niaga', 'menurut pengamat', atau kata buku teks.\n"
            )
            pod_examples = (
                "Contoh kualitas tektokan & humor yang BENAR:\n"
                "Segmen 1 (raka): 'Dim, katanya sekarang AI bisa menghasilkan uang beneran ya?'\n"
                "Segmen 2 (dimas): 'Bisa! Tapi bukan berarti AI yang langsung transfer ke rekening lu, bro!'\n"
                "Segmen 3 (raka): 'Lah, kirain tinggal pencet satu tombol besok langsung kaya raya!'\n"
                "Segmen 4 (dimas): 'Ya kalau segampang itu, tukang fotokopi udah jadi miliarder duluan kali!'\n"
            )
            seg_len_rule = "- Setiap segmen berisi 10-20 kata yang padat, natural, dan langsung menyahut kalimat partner sebelumnya (total ~60-80 detik untuk 10 segmen)."
        elif tone == "storytelling":
            pod_lang_rule = (
                "- GAYA BAHASA WAJIB (STORYTELLING ALA PODCAST INVESTIGASI / FERRY IRWANDI): Cerita mengalir tegang, natural pakai bahasa lisan Indonesia ('gue/lu', 'cuy', 'gila sih', 'salah besar'), penuh analogi sehari-hari, dan menjaga CURIOSITY GAP sampai akhir!\n"
                "- BLACKLIST KALIMAT ROBOT AI (DILARANG KERAS): Jangan pernah memulai dialog dengan 'Tunggu, memangnya...', 'Justru itu anehnya...', 'Berarti...', 'Pantesan...', 'Jelas ada...', 'Masuk akal sih...', atau 'Faktanya...'.\n"
                "- VARIASI RITME (ANTI-MONOTON): Jangan semua segmen panjangnya sama! Selang-selingkan reaksi singkat 4-7 kata ('Serius lu? Itu gila sih.', 'Salah besar, bro.') dengan segmen cerita/analogi tajam 13-17 kata.\n"
                "- 4 BABAK NARRATIVE ARC (WAJIB):\n"
                "  * Segmen 1 (HOOK 2 DETIK ANTI-SWIPE): WAJIB 6-8 kata saja (~2 detik)! Lempar ancaman personal atau kontradiksi tajam TANPA membocorkan angka kesimpulan/solusi utama.\n"
                "  * Segmen 2-4 (ESCALATION & OPEN LOOP): Bongkar kronologi dan bahaya/dampaknya pakai analogi sehari-hari. DILARANG membocorkan solusi inti di tengah video agar penonton tidak swipe di detik ke-20!\n"
                "  * Segmen Tengah / Detik 16-24 (PATTERN INTERRUPT + TWIST): Wajib pakai camera 'closeup' atau 'dramatic_zoom' DAN WAJIB sertakan kartu kliping berita 'newsClip': {\"source\": \"NAMA MEDIA\", \"headline\": \"Judul Fakta Singkat 5-8 Kata\", \"highlight\": \"1 kalimat inti yang disorot stabilo\", \"date\": \"Desember 2026\"} (JANGAN hanya overlayText!). Bila ada perbandingan/tren angka nyata (2-4 data poin), sertakan juga 'chartData': {\"type\": \"bar\"|\"trend\", \"title\": \"JUDUL SINGKAT\", \"delta\": \"+15%\", \"items\": [{\"label\": \"2024\", \"value\": 100, \"display\": \"100\"}, {\"label\": \"2026\", \"value\": 135, \"display\": \"135\", \"highlight\": true}]}.\n"
                "  * 2 Segmen Terakhir (DELAYED PAYOFF + CTA BINER + SEAMLESS LOOP): Baru buka solusi pamungkas di 7 detik terakhir, lalu tutup dengan CTA BINER 1-KATA yang gampang dijawab (contoh: 'Pernah ngalamin? Jawab PERNAH atau BELUM!') DAN rancang frasa paling akhir agar secara logika menyambung mulus kembali ke kalimat detik 00:00 saat video berulang otomatis (looping). Bila relevan, sisipkan 1 frasa jembatan ke video terkait di bawah layar.\n"
            )
            if solo_char:
                pod_lang_rule += (
                    f"- ATURAN MONOLOG SOLO STORYTELLER ('{solo_char}'): Semua segmen dibawakan 100% oleh '{solo_char}' sendirian ('coStar': 'none') langsung ke kamera ('gue/lo'). "
                    "DILARANG dialog tanya-jawab antar 2 host atau basa-basi sapaan! Variasikan camera ('dramatic_zoom', 'closeup', 'medium') dan mood agar visual tetap dinamis.\n"
                )
                pod_examples = (
                    "Contoh ritme SOLO STORYTELLER yang BENAR (1 narator langsung ke penonton, tanpa lawan bicara):\n"
                    f"Segmen 1 ({solo_char}, coStar=none): 'Rekening lo bisa dibekukan diam-diam.'\n"
                    f"Segmen 2 ({solo_char}, coStar=none): 'Bukan hoaks, aturan baru Desember ini diam-diam memangkas jatah sampai tiga ratus ribu.'\n"
                    f"Segmen 3 ({solo_char}, coStar=none): 'Ibarat udah antre tiga jam, pas di loket malah dikasih setengah porsi.'\n"
                    f"Segmen 4 ({solo_char}, coStar=none): 'Yang paling kena imbas justru pekerja di batas UMR. Adil gak menurut lo?'\n"
                )
            else:
                pod_examples = (
                    "Contoh ritme storytelling yang BENAR (alami, bervariasi, tanpa kalimat robot):\n"
                    "Segmen 1 (raka): 'Take-Two mendadak babat habis proyek GTA 6 PC di GitHub pagi ini.'\n"
                    "Segmen 2 (dimas): 'Hah, serius? Padahal versi PC-nya aja belum pernah diumumin resmi!'\n"
                    "Segmen 3 (raka): 'Ibarat lu punya rumah belum jadi, tapi maling udah nyolong cetak birunya duluan.'\n"
                    "Segmen 4 (dimas): 'Gila, berarti bukan proyek modder iseng dong yang mereka hapus?'\n"
                )
            if num_scenes <= 6 and min_duration_sec <= 65:
                seg_len_rule = "- ATURAN TOTAL KATA (SHORTS NGEBUT 28-35 DETIK): Variasikan panjang tiap segmen (5-15 kata), total seluruh episode WAJIB padat ~75-95 kata."
            elif min_duration_sec <= 65:
                seg_len_rule = "- ATURAN TOTAL KATA (TARGET 52-60 DETIK): Variasikan panjang tiap segmen (4-17 kata), dengan total seluruh episode ~125-145 kata."
            else:
                seg_len_rule = "- Variasikan panjang segmen (8-26 kata) agar ritme narasi punya naik-turun emosi."
        else:
            pod_lang_rule = (
                "- GAYA BAHASA WAJIB: Bahasa Indonesia percakapan podcast YouTube yang cair, lugas, cerdas, dan enak didengar (gaya Close The Door / Malaka / PodTOON).\n"
                "- HINDARI BAHASA BIROKRASI / TV FORMAL yang kaku! Sampaikan fakta tajam dengan cara ngobrol manusiawi.\n"
            )
            pod_examples = ""
            seg_len_rule = "- Setiap segmen berisi 20-30 kata (2 kalimat padat yang mengalir natural dan mengandung fakta/contoh nyata)."

        system_prompt = (
            "Kamu adalah Produser Eksekutif & Penulis Naskah Podcast 2D Indonesia (gaya obrolan podcast santai, humor spontan, dan edukasi praktis).\n"
            "Buat naskah podcast multi-segmen yang TAJAM, KOCAK, PRAKTIS, dan ENAK DIDENGAR dalam format JSON VALID saja (tanpa teks tambahan).\n"
            "ATURAN KUALITAS OBROLAN & DURASI (WAJIB):\n"
            f"{pod_lang_rule}"
            f"{pod_examples}"
            f"{seg_len_rule}\n"
            "- Bangun alur obrolan yang progresif, tajam & bikin penasaran (HIGH-RETENTION SHORTS):\n"
            "  Segmen 1 (COLD OPEN HOOK - WAJIB): DILARANG KERAS buka dengan basa-basi 'Halo semuanya, selamat datang di Podcast...'! Langsung lempar fakta menohok, paradoks, atau pertanyaan kontroversial dalam 1 kalimat singkat (10-15 kata) yang bikin penonton berhenti scroll di 2 detik pertama (info host/judul sudah muncul di kartu layar).\n"
            "  Segmen 2-3: Perdalam rasa penasaran + punchline/analogi tajam (sfx 'ding' atau 'pop'; HINDARI akhiran 'ya?' kaku).\n"
            "  Segmen 4-7: Gesekan sudut pandang / debat mini yang hidup (satu karakter memancing opini tidak populer atau salah kaprah umum, lalu dibongkar fakta/logikanya dengan contoh nyata atau perbandingan spesifik). Hindari nasihat klise buku teks!\n"
            "  Segmen 8-9: Insight inti yang mengubah cara pandang + langkah konkret (ringkas di overlayText seperti 'MASALAH → SOLUSI').\n"
            "  Segmen Terakhir: Tutup dengan pertanyaan dilematis/tajam yang memicu penonton berdebat di komentar (misal: 'Kalau lu di posisi itu, pilih A atau B? Tulis di komen!'), BUKAN sekadar 'jangan lupa subscribe'.\n"
            "ATURAN STUDIO, KARAKTER & OVERLAY VISUAL (WAJIB):\n"
            "- Set 'sceneStyle' = 'podcast_studio' di SEMUA segmen.\n"
            "- Pilih TEPAT 2 karakter dari ('raka', 'dito', 'dimas', 'sari', 'kael') dan pertahankan KEDUANYA bergantian bicara sebagai 'character' dan 'coStar'.\n"
            "- Setiap segmen HANYA dialog lisan 1 pembicara TANPA menulis awalan nama seperti 'Raka:' atau 'Dimas:'.\n"
            "- KARTU BERITA WAJIB (NEWS CLIP CUTAWAY): Pada minimal 1-2 segmen tengah (Segmen 3-7) yang membahas fakta, data, rumor, kebijakan, atau kasus utama, WAJIB sertakan objek 'newsClip': {\"source\": \"LAPORAN UTAMA / MEDIA\", \"headline\": \"Judul Berita Singkat 5-8 Kata\", \"highlight\": \"1 kalimat fakta inti untuk disorot stabilo\", \"date\": \"Desember 2026\"}!\n"
            "- Sertakan 'overlayText' singkat (0 atau 2-5 kata KAPITAL, misal 'JUAL SOLUSI, BUKAN AI', 'MASALAH → SKILL → PELANGGAN', atau '' jika tidak perlu) pada momen poin penting/klimaks!\n"
            "- Sertakan 'sfx' opsional: 'cash' (momen cuan/punchline uang), 'ding' (ide/poin penting), 'whoosh' (transisi), 'pop' (normal), atau 'none'.\n"
            "- Variasikan 'camera' ('medium', 'closeup', 'dramatic_zoom') dan 'mood' ('normal', 'happy', 'panic', 'angry').\n"
            "Karakter: 'raka' (Host utama kritis, santai, suka bertanya), 'dimas' (Co-Host paham AI, kreatif, humoris, solutif), 'dito' (Co-Host ekspresif), 'sari' (Guest cerdas), 'kael' (Senior blak-blakan).\n"
            "Format JSON WAJIB:\n"
            "{\"title\": \"PODCAST: TOPIK SINGKAT\", \"scenes\": [{\"character\": \"raka\", \"coStar\": \"dimas\", \"sceneStyle\": \"podcast_studio\", \"sceneEffect\": \"none\", \"mood\": \"normal\", \"camera\": \"medium\", \"prop\": \"idea\", \"overlayText\": \"FAKTA UTAMA\", \"sfx\": \"ding\", \"newsClip\": {\"source\": \"LAPORAN UTAMA\", \"headline\": \"Judul Fakta Singkat\", \"highlight\": \"1 kalimat fakta inti\", \"date\": \"Desember 2026\"}, \"dialog\": \"...\"}]}"
        )
    else:
        char_voices = (
            "Karakter: 'raka' (sarkas deadpan), 'dito' (polos gampang panik), 'kael' (senior sinis), 'sari' (cerdas nyindir halus)."
            if tone == "sarkas"
            else "Karakter (BEDAKAN GAYA BICARA): 'raka' (visioner, antusias, optimis cari peluang), 'dito' (realistis, ekspresif, suka nanya detail/risiko), 'kael' (mentor tenang, kalimat pendek & lugas), 'sari' (analitis, hangat, kasih contoh nyata)."
        )
        tone_rule = (
            "- WAJIB sesuaikan gaya bicara dengan Genre & Tone yang dipilih: HINDARI nada sarkas/nyindir jika Tone bukan 'sarkas'! Buat dialog terasa akrab, natural, dan hidup."
            if tone != "sarkas"
            else "- Gunakan humor sarkas / deadpan yang tajam tapi tetap nyambung sama alur cerita."
        )
        system_prompt = (
            "Kamu adalah Kepala Penulis Skenario Anime & Animasi 2D Indonesia (menguasai struktur Kishōtenketsu, kontras suara karakter, dan subteks visual).\n"
            "Buat storyboard film animasi multi-scene dalam format JSON VALID saja (tanpa teks tambahan).\n"
            "ATURAN PENULISAN NASKAH ANIME (WAJIB):\n"
            "- WAJIB pakai bahasa Indonesia lisan yang hidup, mengalir, dan natural (contoh natural: 'Lihat keluar deh, air selokan udah naik lagi gara-gara botol plastik numpuk di jembatan', BUKAN kalimat kaku seperti 'Data curah hujan naik karena sampah plastik').\n"
            "- LARANGAN KERAS BAHASA TERJEMAHAN/KAKU: DILARANG menulis kata Inggris nyasar ('napkin'), istilah korporat ('validasi klien', 'alokasi dana'), kalimat terpotong di akhir ('sambil?'), atau kalimat buku teks ('Aku mengerti rasa takutmu', 'Ketelitian mengalahkan ketakutan').\n"
            f"{tone_rule}\n"
            "- ADEGAN PEMBUKA: Jika ini mulai dari Scene 1 (belum ada dialog sebelumnya), kalimat pertama Scene 1 WAJIB berdiri sendiri membuka situasi secara jelas (JANGAN mulai dengan 'Baik, aku langsung...' atau 'Kalau kita tutup dulu...' seolah-olah menjawab orang lain sebelum Scene 1!).\n"
            "- ATURAN ESTAFET DIALOG (SANGAT KETAT): Scene K+1 WAJIB merespons langsung kata/pertanyaan/benda yang SUDAH DISEBUT di dialog Scene K! JANGAN memunculkan benda tiba-tiba ('kotak ini', 'catatan itu', 'lencana') jika belum disebut di scene sebelumnya.\n"
            "- KONTRAS KARAKTER (TAIBI): Bedakan ritme kalimat dan sudut pandang kedua karakter agar obrolan terasa punya gesekan dan nyawa.\n"
            "- INTEGRASI ISU SOSIAL/LINGKUNGAN (ALA GHIBLI/SHINKAI): Jika ada isu sosial/lingkungan, tunjukkan lewat dampaknya ke hidup sehari-hari tokoh (dompet, lingkungan sekitar, pekerjaan, kelelahan, pilihan sulit), BUKAN tokoh berpidato menggurui penonton.\n"
            "- Setiap scene HANYA dialog lisan 1 pembicara ('character') kepada lawan bicaranya ('coStar'), 18-26 kata (1-2 kalimat padat).\n"
            + (
                "- KHUSUS DAFTAR IDE/POIN: Kemas jadi cerita anime 2 karakter yang punya situasi nyata (bukan dua orang gantian baca daftar poin!). DILARANG menyebut nama orang lain di luar 2 karakter utama.\n"
                if is_list
                else "- Gunakan alur **Kishōtenketsu**: Ki (situasi awal alami) -> Shō (eksplorasi & dinamika karakter) -> Ten (kejutan perspektif/tantangan nyata) -> Ketsu (resolusi/insight/punchline berkesan).\n"
            )
            + "ATURAN VISUAL, AKSI, BADGE & EFEK (WAJIB):\n"
            "- Pilih TEPAT 2 karakter utama ('raka', 'dito', 'kael', 'sari') dan pertahankan keduanya bergantian bicara.\n"
            "- PERTAHANKAN SATU LATAR ('sceneStyle': 'room', 'cafe', 'office', atau 'cyber_grid') yang konsisten di seluruh episode, jangan gonta-ganti tempat tiap scene!\n"
            "- Sertakan 'badge' singkat (2-4 kata KAPITAL, misal 'PELUANG AI', 'REALITA PASAR', 'PLOT TWIST!') untuk headline visual tiap scene.\n"
            "- Sertakan 'action' di tiap scene: 'walk_in' (masuk layar), 'lean_in' (mendekat), 'jump_shock' (lompat kaget), 'shake_panic' (gemetar panik), atau 'none'.\n"
            "- Gunakan 'sceneEffect' ('none', 'smoke', 'fire', 'sparks', 'confetti', 'rain') secara kreatif sesuai emosi adegan!\n"
            f"{char_voices}\n"
            "Mood: 'normal', 'happy', 'panic', 'angry' | Kamera: 'medium', 'closeup', 'dramatic_zoom' | Prop: 'none', 'coffee', 'phone', 'money', 'idea'\n"
            "Format JSON WAJIB:\n"
            "{\"title\": \"JUDUL SINGKAT KAPITAL\", \"scenes\": [{\"character\": \"raka\", \"coStar\": \"sari\", \"sceneStyle\": \"cafe\", \"sceneEffect\": \"none\", \"mood\": \"happy\", \"camera\": \"medium\", \"prop\": \"coffee\", \"action\": \"walk_in\", \"badge\": \"PELUANG AI\", \"dialog\": \"...\"}]}"
        )
    user_prompt = (
        f"Ide cerita: {idea}\n"
        + (f"Isu Sosial/Lingkungan yang WAJIB terasa nyata di cerita: {social_issue}\n" if social_issue.strip() else "")
        + f"Genre: {genre_desc}\n"
        f"Gaya Bahasa/Emosi: {tone_desc}\n"
        f"Pemeran: {cast_instruction}\n"
        + (
            (
                "KHUSUS PODCAST TONGKRONGAN: Wajib set 'sceneStyle' = 'podcast_studio' di SEMUA segmen, dan awali 'title' dengan 'PODCAST RAKA:' diikuti 2-3 kata topik. Gunakan bahasa obrolan tongkrongan Indonesia sehari-hari yang santai, natural, dan mengalir (gue/lu, bro/cuy, jujur aja, bikin pusing), JANGAN kaku atau formal seperti berita TV!\n"
                if tone == "tongkrongan"
                else "KHUSUS PODCAST BERITA: Wajib set 'sceneStyle' = 'podcast_studio' di SEMUA segmen, dan awali 'title' dengan 'PODCAST RAKA:' diikuti 2-3 kata topik berita. Pastikan dialog 2 pembicara saling menyambung dengan bahasa podcast percakapan yang cair (jangan terlalu formal/kaku seperti membaca koran).\n"
            )
            if is_news_podcast
            else "KHUSUS PODCAST: Wajib set 'sceneStyle' = 'podcast_studio' di SEMUA scene, dan awali 'title' dengan 'PODCAST RAKA:' diikuti 2-3 kata topik singkat. Bangun obrolan 2 host podcast yang hidup (buka topik -> timpalan/debat seru -> punchline -> CTA komen/follow).\n"
            if genre == "podcast"
            else ""
        )
        + (
            f"\nPANDUAN CERITA & KONTINUITAS BATCH INI:\n{continuation_context}\n"
            if continuation_context
            else ""
        )
        + f"Jumlah scene di batch ini: TEPAT {num_scenes} scene yang alurnya NYAMBUNG & RUNUT (dilarang mengulang adegan). "
        + (
            "IKUTI 'OUTLINE SEBAB-AKIBAT UNTUK BATCH INI' secara persis scene demi scene! Pastikan setiap dialog secara eksplisit menyambung/merespons hal yang SUDAH disebut di scene sebelumnya (jangan menyebut benda/kejadian yang belum diperkenalkan)."
            if continuation_context
            else (
                "Gunakan struktur Kishōtenketsu + aturan But/Therefore (TAPI/KARENA ITU) secara berurutan, dan pastikan tiap dialog menyambung langsung ke kalimat scene sebelumnya."
                if num_scenes >= 7 and genre != "podcast" and not is_list
                else "Pastikan tiap scene merespons langsung dialog scene sebelumnya secara logis (tidak ada benda/topik muncul tiba-tiba tanpa konteks)."
            )
        )
    )

    chosen_model = _normalize_router_model(ai_model)
    batch_max_tok = 4096 if "gemini" in chosen_model.lower() else min(4096, max(1400, num_scenes * 380))
    payload = {
        "model": chosen_model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": 0.78,
        "max_tokens": batch_max_tok,
    }
    req = urllib.request.Request(
        f"{NINE_ROUTER_URL.rstrip('/')}/chat/completions",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {NINE_ROUTER_KEY}",
            "Content-Type": "application/json",
            "User-Agent": "OmniMotionStudio/1.0",
        },
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        raw = resp.read().decode("utf-8", errors="replace")

    content = _extract_9router_content(raw)

    # Extract JSON object even if wrapped in ```json ... ``` or slightly truncated
    m = re.search(r"\{.*\}", content, re.DOTALL)
    parsed = None
    if m:
        try:
            parsed = json.loads(m.group(0))
        except Exception:
            parsed = None
    if parsed is None:
        # Salvage complete scene objects if output was cut off before closing '}'
        obj_matches = re.findall(r"\{[^{}]*\"dialog\"\s*:\s*\"[^\"]+\"[^{}]*\}", content, re.DOTALL)
        salvaged = []
        for om in obj_matches:
            try:
                salvaged.append(json.loads(om))
            except Exception:
                pass
        if not salvaged:
            raise ValueError("AI response did not contain JSON object")
        t_m = re.search(r"\"title\"\s*:\s*\"([^\"]+)\"", content)
        parsed = {"title": t_m.group(1) if t_m else idea, "scenes": salvaged}

    valid_chars = {"raka", "dito", "dimas", "kael", "sari"}
    valid_costars = {"none", "raka", "dito", "dimas", "kael", "sari"}
    valid_styles = {"room", "cafe", "office", "cyber_grid", "viral_action", "podcast_studio"}
    valid_moods = {"normal", "happy", "panic", "angry"}
    valid_cams = {"medium", "closeup", "dramatic_zoom"}
    valid_props = {"none", "coffee", "phone", "money", "idea"}
    valid_effects = {"none", "smoke", "fire", "sparks", "confetti", "rain"}
    valid_actions = {"none", "walk_in", "jump_shock", "lean_in", "shake_panic"}

    raw_scenes = parsed.get("scenes", [])[:num_scenes]
    if not raw_scenes:
        raise ValueError("AI returned empty scenes list")

    cleaned_scenes = []
    primary_style = None
    locked_pair = forced_pair
    for idx, sc in enumerate(raw_scenes, 1):
        ch = sc.get("character", "raka")
        if ch not in valid_chars:
            ch = "raka"
        cs = sc.get("coStar", "none")
        if cs not in valid_costars or cs == ch:
            cs = "none"

        # Lock Solo Storyteller or 2-character cast continuity
        if solo_char:
            ch = solo_char
            cs = "none"
        elif locked_pair is None and cs != "none":
            locked_pair = (ch, cs)
        elif locked_pair is not None:
            a, b = locked_pair
            if genre == "podcast":
                # Keep natural 2-host turn-taking in podcast dialogue
                ch = a if idx % 2 == 1 else b
            elif ch not in locked_pair:
                ch = a if idx % 2 == 1 else b
            cs = b if ch == a else a

        is_solo_pair = isinstance(cast_pair, str) and cast_pair.startswith("solo_")
        st = sc.get("sceneStyle", "podcast_studio") if (genre == "podcast" and is_solo_pair) else ("podcast_studio" if genre == "podcast" else sc.get("sceneStyle", "room"))
        if st not in valid_styles or st == "viral_action":
            st = primary_style or "room"
        if primary_style is None:
            primary_style = st
        elif (genre == "podcast" and not is_solo_pair) or (not is_solo_pair and primary_style == "podcast_studio"):
            st = "podcast_studio"
        md = sc.get("mood", "normal")
        if md not in valid_moods:
            md = "normal"
        cm = sc.get("camera", "medium")
        if cm not in valid_cams:
            cm = "medium"
        pr = sc.get("prop", "none")
        if pr not in valid_props:
            pr = "none"
        act = sc.get("action", "none")
        if act not in valid_actions:
            act = "jump_shock" if md == "panic" else "lean_in" if md == "angry" else "walk_in" if idx == 1 else "none"
        dlg = str(sc.get("dialog", "")).strip() or "Ayo kita lanjutkan ceritanya!"
        dlg = re.sub(r"^(raka|dito|bang kael|kael|sari|arya)\s*:\s*", "", dlg, flags=re.IGNORECASE).strip("'\" ")

        eff = sc.get("sceneEffect", "none")
        if eff not in valid_effects:
            eff = "none"
        dlg_low = dlg.lower()
        if any(k in dlg_low for k in ("api", "kebakar", "terbakar", "meledak", "ngamuk")):
            eff = "fire"
        elif any(k in dlg_low for k in ("asap", "ngebul", "gosong")):
            eff = "smoke"
        elif any(k in dlg_low for k in ("listrik", "konslet", "percikan")):
            eff = "sparks"
        elif any(k in dlg_low for k in ("hujan", "badai", "petir", "gerimis")):
            eff = "rain"
        elif eff == "none" and genre != "podcast" and idx == len(raw_scenes) and md == "happy":
            eff = "confetti"
        elif eff == "none" and genre != "podcast" and pr == "money" and md == "happy":
            eff = "confetti"
        elif eff == "none" and genre != "podcast" and pr == "idea" and cm != "medium":
            eff = "sparks"
        elif eff == "none" and genre != "podcast" and md == "panic" and cm == "dramatic_zoom":
            eff = "sparks"

        badge = re.sub(r"\s+", " ", str(sc.get("badge", "") or "")).strip()[:36]
        overlay_text = re.sub(r"\s+", " ", str(sc.get("overlayText", "") or "")).strip()[:48]
        sfx_val = str(sc.get("sfx", "") or "").strip().lower()
        if sfx_val not in ("none", "cash", "ding", "whoosh", "pop", "boom"):
            sfx_val = ""

        cleaned_scenes.append({
            "id": idx,
            "character": ch,
            "coStar": cs,
            "sceneStyle": st,
            "sceneEffect": eff,
            "mood": md,
            "camera": cm,
            "prop": pr,
            "action": act,
            "badge": badge,
            "overlayText": overlay_text,
            "sfx": sfx_val,
            "newsClip": sc.get("newsClip") if isinstance(sc.get("newsClip"), dict) else None,
            "chartData": sc.get("chartData") if isinstance(sc.get("chartData"), dict) else None,
            "aiMotion": sc.get("aiMotion") if isinstance(sc.get("aiMotion"), dict) else None,
            "dialog": dlg,
        })

    raw_title = re.sub(r'[\\/*?:"<>|]', "", str(parsed.get("title", idea))).strip().upper()
    if len(raw_title) > 34:
        cut = raw_title[:34].rsplit(" ", 1)[0].strip()
        raw_title = cut if len(cut) >= 10 else raw_title[:34]
    title = raw_title or "FILM ANIMASI AI"
    if genre == "podcast":
        final_scenes = _ensure_podcast_news_clip(cleaned_scenes, title=title)
        final_scenes = _ensure_podcast_chart_data(final_scenes, title=title)
    else:
        final_scenes = cleaned_scenes
    return {
        "title": title,
        "scenes": final_scenes,
        "ai_powered": True,
        "model": chosen_model,
    }


def _estimate_podcast_sec(scenes: List[Dict]) -> float:
    words = sum(len(str(sc.get("dialog", "")).split()) for sc in scenes)
    return round(words / 2.15 + len(scenes) * 0.35, 1)


def _sanitize_ai_svg(svg_str: str) -> str:
    """Validate and sanitize AI-generated SVG markup so Remotion never crashes."""
    import xml.etree.ElementTree as ET
    s = (svg_str or "").strip()
    if not s:
        return ""
    m = re.search(r"<svg\b[\s\S]*?</svg>", s, re.IGNORECASE)
    if not m:
        return ""
    s = m.group(0)
    s = re.sub(r"<script\b[\s\S]*?</script>", "", s, flags=re.IGNORECASE)
    s = re.sub(r"<foreignObject\b[\s\S]*?</foreignObject>", "", s, flags=re.IGNORECASE)
    s = re.sub(r"\s+on[a-z]+\s*=\s*([\"']).*?\1", "", s, flags=re.IGNORECASE)
    s = re.sub(r"javascript\s*:", "", s, flags=re.IGNORECASE)
    if "viewBox" not in s and "viewbox" not in s:
        s = re.sub(r"<svg\b", '<svg viewBox="0 0 420 220"', s, count=1, flags=re.IGNORECASE)
    def _fix_svg_root(m_root):
        tag = m_root.group(0)
        tag = re.sub(r'\s+(?:width|height)\s*=\s*(["\']).*?\1', "", tag, flags=re.IGNORECASE)
        return tag[:-1] + ' width="100%" height="100%" preserveAspectRatio="xMidYMid meet">'
    s = re.sub(r"<svg\b[^>]*>", _fix_svg_root, s, count=1, flags=re.IGNORECASE)
    try:
        ET.fromstring(s)
    except Exception:
        return ""
    return s


_GENERIC_OVERLAY_WORDS = {
    "fakta", "data", "solusi", "masalah", "dampak", "tren", "resmi", "belum", "wajib",
    "penting", "simak", "poin", "kunci", "risiko", "strategi", "peluang", "langkah",
    "cara", "lama", "baru", "nyata", "awal", "akhir", "awas", "waspada", "kritis",
    "realita", "kabar", "berita", "utama", "isu", "komen", "komentar", "subscribe",
    "follow", "like", "share", "cek", "bukan", "kenapa", "siapa", "setuju", "zonk",
    "modal", "skill", "pelanggan", "proses", "hasil", "efek", "wacana", "kajian",
}


def _has_script_relevance(text: str, haystack: str) -> bool:
    """Return True if text is empty, generic editorial copy, or shares at least one topic word with script."""
    words = [w for w in re.findall(r"[a-zA-Z]{4,}", (text or "").lower())]
    if not words:
        return True
    if any(w in _GENERIC_OVERLAY_WORDS for w in words):
        return True
    return any((w in haystack) or (len(w) >= 5 and w[:5] in haystack) for w in words)


def _clean_stale_overlay_text(
    overlay_text: str,
    dialog: str,
    title: str = "",
    all_dialogs: str = "",
) -> str:
    """Drop stale/hallucinated overlayText whose specific nouns never appear in the episode script."""
    ov = re.sub(r"\s+", " ", str(overlay_text or "")).strip()[:48]
    if not ov:
        return ""
    if "→" in ov or "->" in ov or re.search(r"\bvs\b|\d|%|rp\b", ov, re.IGNORECASE):
        return ov
    haystack = f"{dialog or ''} {title or ''} {all_dialogs or ''}".lower()
    return ov if _has_script_relevance(ov, haystack) else ""


def _clean_stale_news_clip(
    news_clip: object,
    dialog: str,
    title: str = "",
    all_dialogs: str = "",
) -> object:
    """Drop stale/off-topic newsClip whose headline & highlight never appear in the episode script."""
    if not isinstance(news_clip, dict) or not str(news_clip.get("headline") or "").strip():
        return None
    haystack = f"{dialog or ''} {title or ''} {all_dialogs or ''}".lower()
    probe = f"{news_clip.get('headline', '')} {news_clip.get('highlight', '')}"
    return news_clip if _has_script_relevance(probe, haystack) else None


def _clean_stale_chart_data(
    chart_data: object,
    dialog: str,
    title: str = "",
    all_dialogs: str = "",
) -> object:
    """Drop invalid or off-topic chartData whose title/labels never appear in the episode script."""
    if not isinstance(chart_data, dict):
        return None
    items = chart_data.get("items")
    if not isinstance(items, list) or len(items) < 2:
        return None
    haystack = f"{dialog or ''} {title or ''} {all_dialogs or ''}".lower()
    probe = f"{chart_data.get('title', '')} " + " ".join(str(it.get("label", "")) for it in items if isinstance(it, dict))
    return chart_data if _has_script_relevance(probe, haystack) else None


def _ensure_podcast_news_clip(
    scenes: List[Dict],
    title: str = "",
    sources: List[str] = None,
) -> List[Dict]:
    """Guarantee at least one editorial NewsClipCutaway card on podcast_studio storyboards."""
    if not scenes or len(scenes) < 4:
        return scenes
    has_podcast = any((s.get("sceneStyle") or "podcast_studio") == "podcast_studio" for s in scenes)
    if not has_podcast:
        return scenes
    if any(isinstance(s.get("newsClip"), dict) and str(s["newsClip"].get("headline") or "").strip() for s in scenes):
        return scenes

    out = [dict(s) for s in scenes]
    best_idx = -1
    best_score = -1
    mid_target = len(out) // 2
    for idx in range(1, len(out) - 1):
        sc = out[idx]
        if (sc.get("sceneStyle") or "podcast_studio") != "podcast_studio":
            continue
        if isinstance(sc.get("chartData"), dict) and sc["chartData"].get("items"):
            continue
        dlg = str(sc.get("dialog") or "")
        w_cnt = len(dlg.split())
        if w_cnt < 6:
            continue
        score = 10 - abs(idx - mid_target)
        if w_cnt >= 16:
            score += 6
        elif w_cnt < 12:
            score -= 4
        if re.search(r"\d|%|rp\b|juta|ribu|miliar|triliun", dlg, re.IGNORECASE):
            score += 8
        if re.search(r"fakta|data|resmi|rumor|pemerintah|aturan|kebijakan|laporan|harga|ekonomi|kasus|dampak|gaji|pajak|umkm|pelaku usaha|biaya|konsumen|pasar|ekspor|impor", dlg, re.IGNORECASE):
            score += 7
        if re.search(r"\b(gak\s*si|gak\s*sih|nggak\s*sih|bener\s*gak|gitu\s*kan)\b|\?\s*$", dlg, re.IGNORECASE):
            score -= 10
        if (sc.get("overlayText") or "").strip():
            score += 3
        if not (isinstance(sc.get("aiMotion"), dict) and sc["aiMotion"].get("svgCode")):
            score += 4
        if _extract_chart_data_from_dialog(dlg, episode_title=title, overlay_text=str(sc.get("overlayText") or "")):
            score -= 12  # Reserve multi-number comparison scenes for ChartDataBento when another editorial scene exists
        if score > best_score:
            best_score = score
            best_idx = idx

    if best_idx < 0:
        best_idx = min(len(out) - 2, max(1, mid_target))

    chosen = out[best_idx]
    dlg = re.sub(r"\s+", " ", str(chosen.get("dialog") or "")).strip()
    ov = str(chosen.get("overlayText") or "").strip()
    clean_ep = re.sub(r"^@?(PODKABAR|PODCAST\s*RAKA)\s*[:\-]?\s*", "", (title or "").strip(), flags=re.IGNORECASE).strip()
    sentences = [p.strip() for p in re.split(r"(?<=[.!?])\s+", dlg) if len(p.strip()) >= 8]
    highlight_sent = max(sentences, key=len) if sentences else dlg
    if len(highlight_sent) > 120:
        highlight_sent = highlight_sent[:117].rsplit(" ", 1)[0] + "..."
    headline = ov.title() if len(ov) >= 12 else (clean_ep.title() if clean_ep else highlight_sent[:54])
    if ov and clean_ep and len(ov) < 28 and ov.lower() not in clean_ep.lower():
        headline = f"{ov.title()}: {clean_ep.title()}"[:64]

    src_list = [str(s).strip() for s in (sources or []) if str(s).strip()]
    src_name = src_list[0].upper()[:24] if src_list else "LAPORAN UTAMA"
    chosen["newsClip"] = {
        "source": src_name,
        "headline": headline,
        "quote": dlg[:180],
        "highlight": highlight_sent,
        "date": "DESEMBER 2026",
    }
    if chosen.get("aiMotion"):
        chosen["aiMotion"] = None
    return out


_CHART_UNIT_MULT = {
    "rb": 1_000.0,
    "ribu": 1_000.0,
    "k": 1_000.0,
    "jt": 1_000_000.0,
    "juta": 1_000_000.0,
    "m": 1_000_000_000.0,
    "miliar": 1_000_000_000.0,
    "milyar": 1_000_000_000.0,
    "t": 1_000_000_000_000.0,
    "triliun": 1_000_000_000_000.0,
}

_CHART_UNIT_SHORT = {
    "persen": "%",
    "%": "%",
    "ribu": "Rb",
    "rb": "Rb",
    "k": "Rb",
    "juta": "Jt",
    "jt": "Jt",
    "miliar": "M",
    "milyar": "M",
    "m": "M",
    "triliun": "T",
    "t": "T",
    "kali": "x",
    "x": "x",
}

_CHART_LABEL_STOPWORDS = {
    "yang", "dan", "atau", "tapi", "tetapi", "sedangkan", "sementara", "padahal",
    "dari", "ke", "di", "pada", "jadi", "menjadi", "sebesar", "sekitar", "hanya",
    "cuma", "sampai", "hingga", "tembus", "mencapai", "naik", "turun", "lonjak",
    "melonjak", "anjlok", "drastis", "sebelumnya", "sekarang", "itu", "ini",
    "ada", "bisa", "harus", "udah", "sudah", "belum", "masih", "lagi", "bakal",
    "kalau", "karena", "soalnya", "buat", "untuk", "dengan", "tanpa", "oleh",
    "nya", "aja", "dong", "sih", "nih", "tuh", "lah", "kok", "ya", "gue", "gw",
    "lu", "lo", "kita", "kami", "mereka", "bro", "cuy", "bang", "rp",
    "selain", "seiring", "berkurangnya", "bertambahnya", "naiknya", "turunnya",
    "sepanjang", "jumlah", "penduduk", "lebih", "kurang", "hampir", "akibat",
    "secara", "total", "angka", "saat", "ketika", "bener", "benar", "banget",
    "serius", "masalahnya", "bikin", "bengkak", "resmi",
}


def _parse_id_number(raw: str) -> float:
    s = re.sub(r"\s+", "", str(raw or ""))
    if not s:
        return 0.0
    if re.fullmatch(r"\d{1,3}(?:\.\d{3})+(?:,\d+)?", s):
        s = s.replace(".", "").replace(",", ".")
    elif "." in s and "," in s:
        s = s.replace(".", "").replace(",", ".")
    elif "," in s:
        s = s.replace(",", ".")
    try:
        return float(s)
    except Exception:
        return 0.0


def _format_metric_display(raw_val: float, raw_unit: str, has_rp: bool) -> str:
    u_low = (raw_unit or "").strip().lower()
    if abs(raw_val - round(raw_val)) < 1e-6:
        num_str = str(int(round(raw_val)))
    else:
        num_str = f"{raw_val:.2f}".rstrip("0").rstrip(".").replace(".", ",")
    if u_low in ("%", "persen"):
        return f"{num_str}%"
    short_u = _CHART_UNIT_SHORT.get(u_low, u_low.title() if u_low else "")
    prefix = "Rp " if (has_rp and not u_low in ("%", "persen", "x", "kali")) else ""
    return f"{prefix}{num_str}{(' ' + short_u) if short_u else ''}".strip()


def _infer_chart_topic_title(dialog: str, episode_title: str = "", overlay_text: str = "") -> str:
    ov = re.sub(r"\s+", " ", str(overlay_text or "")).strip()
    if ov and len(ov) <= 28 and not re.search(r"^(PODKABAR|FAKTA|DATA)$", ov, re.IGNORECASE):
        return ov.upper()
    clean_dlg = re.sub(r"[^a-zA-Z0-9\s]", " ", str(dialog or ""))
    skip = _CHART_LABEL_STOPWORDS | {
        "ribu", "rb", "juta", "jt", "miliar", "milyar", "triliun", "persen",
        "tahun", "bulan", "hari", "jam", "menit", "detik", "kali",
    }
    words = [
        w for w in clean_dlg.split()
        if len(w) >= 3 and w.lower() not in skip and not w.isdigit()
    ]
    if len(words) >= 2:
        return " ".join(words[:3]).upper()[:28]
    ep = re.sub(r"^@?(PODKABAR|PODCAST\s*RAKA)\s*[:\-]?\s*", "", str(episode_title or "").strip(), flags=re.IGNORECASE).strip()
    return (ep or "PERBANDINGAN DATA").upper()[:28]


def _pick_context_label(prefix_text: str, fallback: str, after_text: str = "") -> str:
    clean = re.sub(r"[^a-zA-Z0-9\s]", " ", prefix_text or " ").strip()
    toks = [t for t in clean.split() if len(t) >= 2 and t.lower() not in _CHART_LABEL_STOPWORDS and not t.isdigit()]
    if toks:
        two = " ".join(toks[-2:]).upper()
        if len(two) <= 15:
            return two
        return (toks[-2] if len(toks) >= 2 else toks[-1]).upper()[:15]
    if after_text:
        clause = re.split(r"[,.;]|\b(?:sehingga|karena|supaya|agar|padahal|sedangkan)\b", after_text, maxsplit=1)[0]
        clean_after = re.sub(r"[^a-zA-Z0-9\s]", " ", clause or " ").strip()
        atoks = [t for t in clean_after.split() if len(t) >= 2 and t.lower() not in _CHART_LABEL_STOPWORDS and not t.isdigit()]
        if atoks:
            two_a = " ".join(atoks[:2]).upper()
            return two_a if len(two_a) <= 15 else atoks[0].upper()[:15]
    return fallback


def _extract_chart_data_from_dialog(
    dialog: str,
    episode_title: str = "",
    overlay_text: str = "",
) -> Optional[Dict]:
    """Deterministically extract structured bar/trend chartData from real numbers inside manual dialog."""
    txt = re.sub(r"\s+", " ", str(dialog or "")).strip()
    if len(txt) < 12:
        return None

    # Pattern 1: Explicit change/comparison "dari X (unit) ke/jadi/menjadi Y (unit)"
    m_range = re.search(
        r"\b(?:naik|turun|melonjak|anjlok|berubah|bergeser|mulai)?\s*dari\s+"
        r"(rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(%|(?:persen|ribu|rb|juta|jt|miliar|milyar|triliun|k|x|kali|jam|menit|hari)\b)?\s+"
        r"(?:ke|jadi|menjadi|sampai|hingga)\s+"
        r"(rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(%|(?:persen|ribu|rb|juta|jt|miliar|milyar|triliun|k|x|kali|jam|menit|hari)\b)?",
        txt,
        re.IGNORECASE,
    )
    if m_range:
        rp1, n1_s, u1, rp2, n2_s, u2 = m_range.groups()
        u1_n = (u1 or u2 or "").lower()
        u2_n = (u2 or u1 or "").lower()
        raw1 = _parse_id_number(n1_s)
        raw2 = _parse_id_number(n2_s)
        v1 = raw1 * _CHART_UNIT_MULT.get(u1_n, 1.0)
        v2 = raw2 * _CHART_UNIT_MULT.get(u2_n, 1.0)
        if v1 > 0 and v2 > 0 and abs(v1 - v2) > 1e-6 and (u1_n or u2_n or max(v1, v2) >= 10):
            if u1_n in ("%", "persen") or u2_n in ("%", "persen"):
                diff = round(raw2 - raw1, 2)
                diff_s = f"{diff:g}".replace(".", ",")
                delta = f"{'+' if diff > 0 else ''}{diff_s}%"
                unit_lbl = "PERSEN"
            else:
                pct = round(((v2 - v1) / v1) * 100)
                delta = f"{'+' if pct > 0 else ''}{pct}%"
                unit_lbl = "RUPIAH" if (rp1 or rp2 or u1_n in ("ribu", "rb", "juta", "jt", "miliar", "milyar", "triliun")) else (u2_n or u1_n or "NILAI").upper()
            disp1 = _format_metric_display(raw1, u1_n, bool(rp1 or rp2))
            disp2 = _format_metric_display(raw2, u2_n, bool(rp1 or rp2))
            return {
                "type": "trend",
                "title": _infer_chart_topic_title(txt[:m_range.start()] or txt, episode_title, overlay_text),
                "unit": unit_lbl,
                "delta": delta,
                "items": [
                    {"label": "SEBELUM", "value": round(v1, 2), "display": disp1, "highlight": v1 > v2},
                    {"label": "SEKARANG", "value": round(v2, 2), "display": disp2, "highlight": v2 >= v1},
                ],
            }

    # Pattern 2: Year-tagged trend (e.g. "2024 ... 12 juta ... 2026 ... 25 juta")
    year_matches = list(re.finditer(r"\b(20[1-3]\d)\b", txt))
    if len(year_matches) >= 2:
        yr_items = []
        seen_yrs = set()
        for ym in year_matches:
            yr = ym.group(1)
            if yr in seen_yrs:
                continue
            window = txt[ym.end(): min(len(txt), ym.end() + 55)]
            # Stop before next year if present
            next_yr = re.search(r"\b20[1-3]\d\b", window)
            if next_yr:
                window = window[:next_yr.start()]
            mv = re.search(
                r"(rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(%|(?:persen|ribu|rb|juta|jt|miliar|milyar|triliun|k|x|kali)\b)?",
                window,
                re.IGNORECASE,
            )
            if not mv:
                continue
            rp_y, num_y_s, u_y = mv.groups()
            raw_y = _parse_id_number(num_y_s)
            u_y_n = (u_y or "").lower()
            if raw_y <= 0 or (not u_y_n and not rp_y and 1990 <= raw_y <= 2035):
                continue
            val_y = raw_y * _CHART_UNIT_MULT.get(u_y_n, 1.0)
            seen_yrs.add(yr)
            yr_items.append((yr, val_y, raw_y, u_y_n, bool(rp_y)))
        if len(yr_items) >= 2:
            max_v = max(x[1] for x in yr_items)
            v_first, v_last = yr_items[0][1], yr_items[-1][1]
            is_pct = all(x[3] in ("%", "persen") for x in yr_items)
            if is_pct:
                diff = round(yr_items[-1][2] - yr_items[0][2], 1)
                delta = f"{'+' if diff > 0 else ''}{diff:g}%"
            elif v_first > 0:
                pct = round(((v_last - v_first) / v_first) * 100)
                delta = f"{'+' if pct > 0 else ''}{pct}%"
            else:
                delta = ""
            return {
                "type": "trend",
                "title": _infer_chart_topic_title(txt, episode_title, overlay_text),
                "unit": "PERSEN" if is_pct else "DATA",
                "delta": delta,
                "items": [
                    {
                        "label": yr,
                        "value": round(val_y, 2),
                        "display": _format_metric_display(raw_y, u_y_n, has_rp),
                        "highlight": abs(val_y - max_v) < 1e-6,
                    }
                    for yr, val_y, raw_y, u_y_n, has_rp in yr_items[:4]
                ],
            }

    # Pattern 3: 2..4 comparable metric values in same dialog (percent, count nouns, currency/magnitude, ratio, time)
    qty_pat = re.compile(
        r"(rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(%|(?:persen|ribu|rb|juta|jt|miliar|milyar|triliun|k|x|kali|detik|menit|jam|hari)\b)",
        re.IGNORECASE,
    )
    count_noun_pat = re.compile(
        r"^\s*(orang|pekerja|karyawan|penduduk|pelaku|usaha|pengusaha|pembeli|pelanggan|toko|akun|pengguna|warga|kasus|unit|buah|porsi|kilo|kg|ton|liter)\b",
        re.IGNORECASE,
    )
    groups: Dict[str, List[tuple]] = {"percent": [], "count": [], "money": [], "ratio": [], "time": []}
    count_nouns_seen: List[str] = []
    time_mult = {"detik": 1 / 60.0, "menit": 1.0, "jam": 60.0, "hari": 1440.0}
    last_end = 0
    for m in qty_pat.finditer(txt):
        rp_m, num_s, u_s = m.groups()
        u_low = (u_s or "").lower()
        if not u_low and not rp_m:
            continue
        raw_v = _parse_id_number(num_s)
        if raw_v <= 0:
            continue
        after_raw = txt[m.end(): m.end() + 42]
        m_cnt = count_noun_pat.match(after_raw) if not rp_m else None
        if u_low in ("%", "persen"):
            dim = "percent"
            scaled = raw_v
        elif u_low in ("x", "kali"):
            dim = "ratio"
            scaled = raw_v
        elif u_low in time_mult:
            dim = "time"
            scaled = raw_v * time_mult[u_low]
        elif m_cnt and u_low in _CHART_UNIT_MULT:
            dim = "count"
            scaled = raw_v * _CHART_UNIT_MULT.get(u_low, 1.0)
            count_nouns_seen.append(m_cnt.group(1).upper())
        elif rp_m or u_low in _CHART_UNIT_MULT:
            dim = "money"
            scaled = raw_v * _CHART_UNIT_MULT.get(u_low, 1.0)
        else:
            continue
        ctx = txt[max(last_end, m.start() - 36): m.start()]
        lbl = _pick_context_label(ctx, f"DATA {len(groups[dim]) + 1}", after_text=after_raw)
        last_end = (m.end() + m_cnt.end()) if m_cnt else m.end()
        groups[dim].append((lbl, scaled, raw_v, u_low, bool(rp_m)))

    best_dim = max(groups.keys(), key=lambda k: len(groups[k]))
    picks = groups[best_dim]
    if len(picks) >= 2:
        # Deduplicate labels if two items got identical context label
        used_lbls = set()
        clean_picks = []
        for idx_p, (lbl, scaled, raw_v, u_low, has_rp) in enumerate(picks[:4], 1):
            final_lbl = lbl if lbl not in used_lbls else f"{lbl[:11]} {idx_p}"
            used_lbls.add(final_lbl)
            clean_picks.append((final_lbl, scaled, raw_v, u_low, has_rp))
        vals = [x[1] for x in clean_picks]
        if max(vals) > min(vals):
            max_v = max(vals)
            is_pct = best_dim == "percent"
            if best_dim == "count":
                unit_lbl = "ORANG" if "ORANG" in count_nouns_seen or "PEKERJA" in count_nouns_seen or "KARYAWAN" in count_nouns_seen else (count_nouns_seen[0] if count_nouns_seen else "JUMLAH")
            else:
                unit_lbl = "PERSEN" if is_pct else ("RUPIAH" if best_dim == "money" else best_dim.upper())
            if is_pct:
                diff = round(clean_picks[-1][2] - clean_picks[0][2], 1)
                delta = f"{'+' if diff > 0 else ''}{diff:g}%"
            elif best_dim == "money" and clean_picks[0][1] > 0:
                pct = round(((clean_picks[-1][1] - clean_picks[0][1]) / clean_picks[0][1]) * 100)
                delta = f"{'+' if pct > 0 else ''}{pct}%"
            else:
                delta = ""
            return {
                "type": "bar",
                "title": _infer_chart_topic_title(txt, episode_title, overlay_text),
                "unit": unit_lbl,
                "delta": delta,
                "items": [
                    {
                        "label": lbl,
                        "value": round(scaled, 2),
                        "display": _format_metric_display(raw_v, u_low, has_rp),
                        "highlight": abs(scaled - max_v) < 1e-6,
                    }
                    for lbl, scaled, raw_v, u_low, has_rp in clean_picks
                ],
            }
    return None


def _ensure_podcast_chart_data(
    scenes: List[Dict],
    title: str = "",
    max_charts: int = 2,
) -> List[Dict]:
    """Auto-generate verified Bar/Trend chartData from real numbers in manual or AI dialog segments."""
    if not scenes or max_charts <= 0:
        return scenes
    existing = sum(
        1 for s in scenes
        if isinstance(s.get("chartData"), dict) and len(s["chartData"].get("items") or []) >= 2
    )
    if existing >= max_charts:
        return scenes

    out = [dict(s) for s in scenes]
    candidates = []
    start_idx = 1 if len(out) >= 3 else 0
    for idx in range(start_idx, len(out)):
        sc = out[idx]
        if isinstance(sc.get("newsClip"), dict) and str(sc["newsClip"].get("headline") or "").strip():
            continue
        if isinstance(sc.get("chartData"), dict) and len(sc["chartData"].get("items") or []) >= 2:
            continue
        if isinstance(sc.get("aiMotion"), dict) and sc["aiMotion"].get("svgCode"):
            continue
        cd = _extract_chart_data_from_dialog(
            str(sc.get("dialog") or ""),
            episode_title=title,
            overlay_text=str(sc.get("overlayText") or ""),
        )
        if cd:
            score = len(cd.get("items") or []) * 5 + (4 if cd.get("type") == "trend" else 2)
            candidates.append((score, idx, cd))

    candidates.sort(key=lambda x: (-x[0], x[1]))
    added = existing
    for _, idx, cd in candidates:
        if added >= max_charts:
            break
        out[idx]["chartData"] = cd
        added += 1
    return out


def smart_enrich_scenes_with_ai_motion(
    scenes: List[Dict],
    title: str = "",
    ai_model: str = "",
    force: bool = False,
) -> List[Dict]:
    """Smart AI Visual Director: detect ONLY key scenes that benefit from custom SVG motion graphics."""
    if not scenes:
        return scenes

    summary = []
    for idx, sc in enumerate(scenes):
        has_nc = bool(isinstance(sc.get("newsClip"), dict) and sc["newsClip"].get("headline"))
        has_cd = bool(isinstance(sc.get("chartData"), dict) and sc["chartData"].get("items"))
        has_am = bool(isinstance(sc.get("aiMotion"), dict) and sc["aiMotion"].get("svgCode"))
        summary.append({
            "index": idx,
            "dialog": str(sc.get("dialog") or "")[:220],
            "overlayText": str(sc.get("overlayText") or ""),
            "skip_locked": (idx == 0) or (len(scenes) >= 4 and idx == len(scenes) - 1) or has_nc or has_cd or (has_am and not force),
        })

    eligible = [x for x in summary if not x["skip_locked"]]
    if not eligible:
        return scenes

    max_picks = max(1, min(3, len(scenes) // 3 or 1))
    sys_prompt = (
        "Kamu adalah Motion Graphic Art Director untuk video pendek 9:16 (PodKabar).\n"
        "TUGAS: Analisis seluruh daftar scene. Pilih HANYA scene yang benar-benar butuh ilustrasi SVG motion graphic "
        "(misal ada angka statistik, perbandingan, alur proses, atau konsep ancaman/solusi yang kuat).\n"
        "ATURAN KETAT:\n"
        f"1. JANGAN isi setiap scene! Pilih MAKSIMAL {max_picks} scene dari scene yang skip_locked=false.\n"
        "2. Scene index 0 (Hook pembuka), scene penutup, dan scene dengan skip_locked=true DILARANG dipilih.\n"
        "3. Scene basa-basi, pertanyaan pendek, atau CTA penutup tanpa konsep visual kuat harus DILEWATI.\n"
        "4. Untuk setiap scene terpilih, gambar objek SVG vektor RICH & TEBAL pada kanvas dark-theme (viewBox='0 0 420 220'), SEMUA elemen WAJIB berada di area aman x=30..390 dan y=24..188 agar tidak terpotong garis bawah!\n"
        "5. WAJIB isi komposisi SVG dengan bentuk padat/berwarna, kotak/kartu ber-ikon, panah tebal (stroke-width>=5 + segitiga <polygon> mata panah), dan label angka/teks JELAS (font-size 15-22px, fill '#F8FAFC'). DILARANG menggambar hanya 1 garis lurus tipis!\n"
        "6. Sertakan cssKeyframes animasi halus (pulse opacity atau bobbing ringan ±4px, JANGAN set height:0 atau memotong kotak), dengan class unik per index.\n"
        "7. 'subtitle' WAJIB frasa utuh 2-3 kata (contoh: 'COVID VS NOW', 'DILEMA MARGIN', 'TEKANAN HARGA'), DILARANG berhenti di kata sambung ('vs', 'dan', 'atau').\n"
        "8. Output WAJIB JSON valid format:\n"
        '{"selections": [{"index": 1, "mode": "card", "title": "JUDUL MAX 4 KATA", "subtitle": "2-3 KATA UTUH", "accentColor": "#EF4444", "reason": "alasan singkat", "cssKeyframes": "@keyframes ...", "svgCode": "<svg viewBox=\'0 0 420 220\' xmlns=\'http://www.w3.org/2000/svg\'>...</svg>"}]}'
    )
    user_prompt = json.dumps({"title": title, "scenes": summary}, ensure_ascii=False)

    models_to_try = []
    if (ai_model or "").strip():
        models_to_try.append(_normalize_router_model(ai_model))
    for m in [NINE_ROUTER_MODEL] + FALLBACK_ROUTER_MODELS:
        if m not in models_to_try:
            models_to_try.append(m)

    raw_content = ""
    for mdl in models_to_try[:4]:
        try:
            payload = {
                "model": mdl,
                "messages": [
                    {"role": "system", "content": sys_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                "temperature": 0.4,
                "max_tokens": 3500,
            }
            req = urllib.request.Request(
                f"{NINE_ROUTER_URL.rstrip('/')}/chat/completions",
                data=json.dumps(payload).encode("utf-8"),
                headers={
                    "Authorization": f"Bearer {NINE_ROUTER_KEY}",
                    "Content-Type": "application/json",
                    "User-Agent": "OmniMotionStudio/1.0",
                },
            )
            with urllib.request.urlopen(req, timeout=45) as resp:
                raw_content = _extract_9router_content(resp.read().decode("utf-8", errors="replace"))
            if raw_content:
                break
        except Exception:
            continue

    if not raw_content:
        return scenes

    m = re.search(r"\{[\s\S]*\}", raw_content)
    if not m:
        return scenes
    try:
        parsed = json.loads(m.group(0))
    except Exception:
        return scenes

    selections = parsed.get("selections") or []
    out = [dict(sc) for sc in scenes]
    if force:
        for _s in out:
            _s["aiMotion"] = None
    if out:
        out[0]["aiMotion"] = None
    applied = 0
    for sel in selections:
        if applied >= max_picks:
            break
        if not isinstance(sel, dict):
            continue
        idx = sel.get("index")
        if not isinstance(idx, int) or idx <= 0 or idx >= len(out):
            continue
        if out[idx].get("newsClip") or out[idx].get("chartData"):
            continue
        clean_svg = _sanitize_ai_svg(str(sel.get("svgCode") or ""))
        if not clean_svg:
            continue
        mode = str(sel.get("mode") or "card").strip().lower()
        if mode not in ("card", "cutaway"):
            mode = "card"
        clean_sub = re.sub(r"\s+\b(vs|dan|atau|di|ke)\.?$", "", str(sel.get("subtitle") or "").strip(), flags=re.IGNORECASE).strip()
        out[idx]["aiMotion"] = {
            "mode": mode,
            "title": str(sel.get("title") or "").strip()[:42],
            "subtitle": clean_sub[:28],
            "accentColor": str(sel.get("accentColor") or "#F59E0B").strip()[:16],
            "reason": str(sel.get("reason") or "").strip()[:120],
            "cssKeyframes": str(sel.get("cssKeyframes") or "").strip()[:2000],
            "svgCode": clean_svg,
        }
        applied += 1
    return out





def _remotion_cmd() -> list:
    cli_js = BASE_DIR / "node_modules" / "@remotion" / "cli" / "remotion-cli.js"
    if cli_js.exists():
        return ["node", str(cli_js)]
    return ["npx.cmd" if sys.platform == "win32" else "npx", "remotion"]

def generate_storyboard_from_idea(
    idea: str,
    genre: str = "comedy",
    num_scenes: int = 4,
    cast_pair: str = "auto",
    tone: str = "tongkrongan",
    social_issue: str = "",
    min_duration_sec: int = 0,
    ai_model: str = "",
) -> Dict:
    """Create a multi-scene animated film storyboard via 9router AI with Story Bible & causal batching."""
    clean_idea = (idea or "").strip() or "Dito lupa bayar kopi lalu ditagih Bang Kael"
    clean_issue = (social_issue or "").strip()
    count = max(2, min(60, int(num_scenes)))
    target_dur = max(0, int(min_duration_sec or 0))
    if genre == "podcast" and target_dur >= 360:
        count = max(count, 52)
    elif genre == "podcast" and target_dur >= 300:
        count = max(count, 44)
    elif genre == "podcast" and target_dur >= 180:
        count = max(count, 26)
    elif genre == "podcast" and target_dur >= 90:
        count = max(count, 14)
    elif genre == "podcast" and target_dur >= 60:
        count = max(count, 10)

    used_model = _normalize_router_model(ai_model)
    batch_size = 10 if (genre == "podcast" and "groq" not in used_model.lower()) else 4

    def _run_batch(batch_count: int, cont_ctx: str = "", batch_pair: str = cast_pair) -> Dict:
        candidates = [used_model] + [m for m in FALLBACK_ROUTER_MODELS if m != used_model]
        last_err = None
        for idx_m, mdl in enumerate(candidates):
            try:
                return _call_9router_storyboard(
                    clean_idea,
                    genre=genre,
                    num_scenes=batch_count,
                    cast_pair=batch_pair,
                    tone=tone,
                    min_duration_sec=target_dur,
                    ai_model=mdl,
                    continuation_context=cont_ctx,
                    social_issue=clean_issue,
                )
            except Exception as err:
                last_err = err
                if idx_m + 1 < len(candidates):
                    print(f"⚠️ [Anime Studio AI] {mdl} gagal ({err}), fallback ke {candidates[idx_m + 1]}...")
        raise last_err

    try:
        print(f"🤖 [Anime Studio AI] Menyusun Story Bible & storyboard {count} scene (batch={batch_size}) via 9router ({used_model})...")
        active_pair = cast_pair
        if active_pair == "auto":
            active_pair = "raka_kael" if genre == "mystery" else "raka_sari" if genre in ("business", "social_drama") else "raka_dito"
        pair_desc_map = {
            "raka_dito": "raka (visioner/antusias) dan dito (realistis/ekspresif)",
            "raka_kael": "raka (kritis/penasaran) dan kael (mentor tenang/lugas)",
            "raka_sari": "raka (visioner/ambisius) dan sari (analitis/hangat/konkret)",
            "dito_kael": "dito (realistis/ekspresif) dan kael (mentor tenang/lugas)",
        }
        cast_label = pair_desc_map.get(active_pair, "raka dan dito")

        story_bible: Dict = {}
        master_outline: List[str] = []
        if count >= 4 and not (genre == "podcast" and count <= 10):
            try:
                story_bible = _generate_story_outline(
                    clean_idea,
                    genre=genre,
                    num_scenes=count,
                    cast_names=cast_label,
                    tone_desc=tone,
                    ai_model=used_model,
                    social_issue=clean_issue,
                ) or {}
                master_outline = story_bible.get("outline", []) if isinstance(story_bible, dict) else []
            except Exception as oe:
                print(f"⚠️ [Story Bible] Skip ({oe}), lanjut direct batching.")

        all_scenes: List[Dict] = []
        episode_title = story_bible.get("title", "") if isinstance(story_bible, dict) else ""
        locked_setting = story_bible.get("setting", "") if isinstance(story_bible, dict) else ""
        bible_stakes = story_bible.get("emotional_stakes", "") if isinstance(story_bible, dict) else ""
        bible_social = story_bible.get("social_thread", "") if isinstance(story_bible, dict) else ""
        model_used = used_model

        remaining = count
        batch_num = 1
        seen_dialogs = set()
        used_news_headlines = []
        used_overlays = []
        while remaining > 0:
            cur_n = min(batch_size, remaining) if count > batch_size else remaining
            start_idx = len(all_scenes)
            end_idx = start_idx + cur_n
            is_last_batch = (remaining - cur_n) <= 0
            cont_ctx = ""
            outline_slice = ""
            if master_outline:
                slice_items = master_outline[start_idx:end_idx]
                if slice_items:
                    outline_slice = "OUTLINE SEBAB-AKIBAT UNTUK BATCH INI:\n" + "\n".join(slice_items) + "\n"
            bible_header = ""
            if locked_setting or bible_stakes or bible_social:
                bible_header = (
                    (f"Setting Tunggal WAJIB: {locked_setting}\n" if locked_setting else "")
                    + (f"Taruhan Emosi Tokoh: {bible_stakes}\n" if bible_stakes else "")
                    + (f"Benang Isu Sosial/Lingkungan: {bible_social}\n" if bible_social else "")
                )
            if all_scenes or outline_slice or bible_header:
                tail = "\n".join(
                    f"- Scene {s['id']} ({s['character']} di {s['sceneStyle']}): {s['dialog']}"
                    for s in all_scenes[-2:]
                )
                if all_scenes:
                    stage_hint = (
                        "Ini BATCH PENUTUP: selesaikan cerita secara bermakna sesuai Story Bible dan pastikan kalimat terakhir tuntas (tidak terpotong)!"
                        if is_last_batch
                        else "Ini BATCH LANJUTAN: sambung langsung kalimat terakhir di atas! JANGAN akhiri cerita dan DILARANG KERAS menulis ajakan 'komen', 'tulis di komentar', atau 'subscribe' di batch ini!"
                    )
                else:
                    stage_hint = (
                        "Ini BATCH PEMBUKA (mulai dari Scene 1): Scene 1 WAJIB membuka situasi dari awal tanpa menjawab dialog yang belum ada!"
                        + ("" if is_last_batch else " DILARANG KERAS menulis ajakan 'komen' atau 'subscribe' di batch ini karena video masih berlanjut!")
                    )
                dedup_hint = ""
                if used_news_headlines or used_overlays:
                    dedup_hint = (
                        "FAKTA/NEWSCLIP YANG SUDAH DIPAKAI (DILARANG DIULANG LAGI, WAJIB ANGKAT SUDUT PANDANG/KASUS BARU): "
                        + ", ".join((used_news_headlines + used_overlays)[-10:])
                        + "\n"
                    )
                cont_ctx = (
                    (f"Judul Episode: {episode_title}\n" if episode_title else "")
                    + bible_header
                    + outline_slice
                    + dedup_hint
                    + (f"Dialog terakhir sebelum batch ini (WAJIB DISAMBUNG LANGSUNG):\n{tail}\n" if tail else "")
                    + stage_hint
                    + "\nWAJIB: Setiap kalimat dialog harus utuh selesai (bukan terputus di tengah kalimat) dan berkesinambungan scene demi scene."
                )

            res_b = _run_batch(cur_n, cont_ctx=cont_ctx, batch_pair=active_pair)
            if not episode_title:
                episode_title = res_b.get("title", clean_idea.upper())
            model_used = res_b.get("model", model_used)
            b_scenes = res_b.get("scenes", [])
            if not b_scenes:
                break
            if not locked_setting and genre != "podcast":
                locked_setting = b_scenes[0].get("sceneStyle", "cafe")
            # Lock cast pair from Batch 1 so characters stay consistent across batches
            if active_pair == "auto" and b_scenes[0].get("coStar", "none") != "none":
                c1, c2 = b_scenes[0]["character"], b_scenes[0]["coStar"]
                if {c1, c2} == {"raka", "dito"}:
                    active_pair = "raka_dito"
                elif {c1, c2} == {"raka", "kael"}:
                    active_pair = "raka_kael"
                elif {c1, c2} == {"raka", "sari"}:
                    active_pair = "raka_sari"
                elif {c1, c2} == {"dito", "kael"}:
                    active_pair = "dito_kael"
            for sc in b_scenes:
                dlg_key = re.sub(r"\W+", "", str(sc.get("dialog", "")).lower())[:45]
                if dlg_key and dlg_key in seen_dialogs:
                    continue
                seen_dialogs.add(dlg_key)
                if locked_setting and genre != "podcast":
                    sc = {**sc, "sceneStyle": locked_setting}
                sc = dict(sc)
                if not is_last_batch and sc.get("dialog"):
                    sc["dialog"] = re.sub(
                        r"\s*(?:Tulis|Yuk debat|Debat|Spill)[^.!?]*(?:komen|komentar|subscribe)[^.!?]*[.!?]?",
                        "",
                        sc["dialog"],
                        flags=re.IGNORECASE,
                    ).strip()
                nc = sc.get("newsClip")
                if isinstance(nc, dict) and nc.get("headline"):
                    hl_norm = re.sub(r"[^a-z0-9 ]", "", nc["headline"].lower()).strip()
                    is_dup_nc = any(
                        hl_norm == prev or (len(set(hl_norm.split()) & set(prev.split())) >= max(2, len(hl_norm.split()) // 2))
                        for prev in used_news_headlines
                    )
                    if is_dup_nc:
                        sc["newsClip"] = None
                    else:
                        used_news_headlines.append(hl_norm)
                ov = (sc.get("overlayText") or "").strip()
                if ov and ov.lower() not in used_overlays:
                    used_overlays.append(ov.lower())
                all_scenes.append({**sc, "id": len(all_scenes) + 1})
            remaining = count - len(all_scenes)
            batch_num += 1
            if batch_num > 14:
                break

        pod_scenes_fin = all_scenes[:count]
        if genre == "podcast":
            pod_scenes_fin = _ensure_podcast_news_clip(pod_scenes_fin, title=episode_title or idea)
            pod_scenes_fin = _ensure_podcast_chart_data(pod_scenes_fin, title=episode_title or idea)
        res = {
            "title": episode_title or "FILM ANIMASI AI",
            "scenes": pod_scenes_fin,
            "ai_powered": True,
            "model": model_used,
        }
        est = _estimate_podcast_sec(res["scenes"])
        res["estimated_sec"] = est
        print(f"✅ [Anime Studio AI] Storyboard '{res['title']}' ({len(res['scenes'])} scene, ~{est}s) siap!")
        return res
    except Exception as exc:
        print(f"⚠️ [Anime Studio AI] 9router fallback ke template lokal: {exc}")

    short_title = re.sub(r'[\\/*?:"<>|]', "", clean_idea).strip()[:36].upper()

    if genre == "mystery":
        pool = [
            {"character": "kael", "coStar": "none", "sceneStyle": "cyber_grid", "mood": "normal", "camera": "dramatic_zoom", "prop": "none", "dialog": f"Malam ini ada kasus aneh soal {clean_idea}. Banyak orang gak sadar bahayanya."},
            {"character": "dito", "coStar": "raka", "sceneStyle": "room", "mood": "panic", "camera": "medium", "prop": "phone", "dialog": f"Serius Bang Kael? Gua barusan dapet pesan mencurigakan soal {clean_idea}!"},
            {"character": "raka", "coStar": "dito", "sceneStyle": "office", "mood": "angry", "camera": "closeup", "prop": "idea", "dialog": f"Jangan gegabah! Kita harus lacak dulu siapa dalang di balik {clean_idea} ini!"},
            {"character": "kael", "coStar": "none", "sceneStyle": "viral_action", "mood": "angry", "camera": "dramatic_zoom", "prop": "none", "dialog": "Waktunya bongkar kebenaran! Klik follow supaya lu gak ketinggalan bagian kedua!"},
            {"character": "dito", "coStar": "kael", "sceneStyle": "cyber_grid", "mood": "panic", "camera": "closeup", "prop": "phone", "dialog": "Tunggu, ternyata pelakunya ada di dekat kita selama ini?!"},
        ]
    elif genre == "tech":
        pool = [
            {"character": "raka", "coStar": "none", "sceneStyle": "office", "mood": "happy", "camera": "medium", "prop": "coffee", "dialog": f"Masih ngerjain {clean_idea} cara manual? Sini gua kasih liat cara yang sepuluh kali lebih cepet!"},
            {"character": "dito", "coStar": "raka", "sceneStyle": "office", "mood": "panic", "camera": "medium", "prop": "phone", "dialog": f"Emang bisa ya? Kemarin gua coba {clean_idea} malah error seharian!"},
            {"character": "raka", "coStar": "dito", "sceneStyle": "cyber_grid", "mood": "happy", "camera": "closeup", "prop": "idea", "dialog": f"Bisa banget! Kuncinya tinggal pakai sistem otomatis untuk {clean_idea}, beres dalam hitungan menit!"},
            {"character": "kael", "coStar": "none", "sceneStyle": "cyber_grid", "mood": "normal", "camera": "dramatic_zoom", "prop": "none", "dialog": "Simpan video ini dan tulis di komentar tools apa lagi yang mau kita bedah!"},
            {"character": "raka", "coStar": "dito", "sceneStyle": "room", "mood": "happy", "camera": "medium", "prop": "coffee", "dialog": "Gampang kan? Sekarang waktu lu bisa dipake buat hal yang lebih produktif!"},
        ]
    elif genre == "business":
        pool = [
            {"character": "kael", "coStar": "none", "sceneStyle": "office", "mood": "angry", "camera": "dramatic_zoom", "prop": "money", "dialog": f"Banyak pemula rugi di {clean_idea} karena cuma ikut-ikutan tanpa ngerti hitungannya!"},
            {"character": "dito", "coStar": "kael", "sceneStyle": "cafe", "mood": "panic", "camera": "medium", "prop": "coffee", "dialog": f"Bener banget Bang! Gua juga hampir boncos pas baru mulai {clean_idea}."},
            {"character": "raka", "coStar": "dito", "sceneStyle": "office", "mood": "happy", "camera": "closeup", "prop": "idea", "dialog": f"Makanya fokus dulu di satu model {clean_idea} yang terbukti cuan, baru scale up pelan-pelan!"},
            {"character": "kael", "coStar": "none", "sceneStyle": "viral_action", "mood": "normal", "camera": "medium", "prop": "money", "dialog": "Catat poinnya dan bagikan ke partner bisnis kamu sekarang!"},
            {"character": "dito", "coStar": "raka", "sceneStyle": "cafe", "mood": "happy", "camera": "medium", "prop": "coffee", "dialog": "Siap! Mulai hari ini kita eksekusi lebih rapi dan terukur!"},
        ]
    elif genre == "podcast" and cast_pair in ("solo_raka", "solo_dimas", "solo_kael", "solo_sari", "solo_dito"):
        solo_c = cast_pair.replace("solo_", "")
        pool = [
            {"character": solo_c, "coStar": "none", "sceneStyle": "podcast_studio", "mood": "panic", "camera": "dramatic_zoom", "prop": "none", "overlayText": short_title[:24], "sfx": "whoosh", "dialog": f"Ada satu fakta soal {clean_idea} yang hampir semua orang lewatkan hari ini."},
            {"character": solo_c, "coStar": "none", "sceneStyle": "podcast_studio", "mood": "serious", "camera": "medium", "prop": "idea", "overlayText": "KENAPA BISA?", "sfx": "pop", "dialog": f"Sekilas terlihat biasa saja, tapi kalau dicek lebih dalam, dampaknya langsung kena ke dompet lo."},
            {"character": solo_c, "coStar": "none", "sceneStyle": "podcast_studio", "mood": "confused", "camera": "closeup", "prop": "none", "overlayText": "FAKTA DI LAPANGAN", "sfx": "ding", "dialog": f"Masalahnya bukan cuma soal aturan baru, tapi celah yang bikin banyak orang kaget belakangan ini."},
            {"character": solo_c, "coStar": "none", "sceneStyle": "podcast_studio", "mood": "angry", "camera": "dramatic_zoom", "prop": "money", "overlayText": "DAMPAK NYATA", "sfx": "boom", "dialog": f"Ibarat udah siap jalan jauh, tapi bensinnya dipotong setengah di tengah jalan gara-gara {clean_idea}."},
            {"character": solo_c, "coStar": "none", "sceneStyle": "podcast_studio", "mood": "normal", "camera": "medium", "prop": "idea", "overlayText": "YANG HARUS DILAKUKAN", "sfx": "pop", "dialog": f"Jadi langkah paling aman sekarang adalah cek ulang posisi lo sebelum aturan {clean_idea} berlaku penuh."},
            {"character": solo_c, "coStar": "none", "sceneStyle": "podcast_studio", "mood": "serious", "camera": "closeup", "prop": "none", "overlayText": "SETUJU ATAU GAK?", "sfx": "cash", "dialog": f"Menurut lo kebijakan soal {clean_idea} ini masuk akal atau justru merugikan? Tulis WAJIB atau ZONK di komentar!"},
        ]
    elif genre == "podcast":
        pair_map = {
            "raka_dimas": ("raka", "dimas"),
            "raka_dito": ("raka", "dito"),
            "raka_kael": ("raka", "kael"),
            "raka_sari": ("raka", "sari"),
            "dito_kael": ("dito", "kael"),
        }
        p1, p2 = pair_map.get(cast_pair, ("raka", "dimas"))
        p2_name = p2.capitalize()
        pool = [
            {"character": p1, "coStar": p2, "sceneStyle": "podcast_studio", "mood": "happy", "camera": "medium", "prop": "coffee", "overlayText": short_title[:24], "sfx": "pop", "dialog": f"Halo semuanya, selamat datang di Podcast Raka! Kali ini gua bareng {p2_name} mau ngebahas topik penting soal {clean_idea}."},
            {"character": p2, "coStar": p1, "sceneStyle": "podcast_studio", "mood": "panic", "camera": "closeup", "prop": "idea", "overlayText": "DAMPAK NYATA", "sfx": "ding", "dialog": f"Serius bro, banyak orang langsung ngerasain dampak dari {clean_idea}, terutama ke pengeluaran harian mereka!"},
            {"character": p1, "coStar": p2, "sceneStyle": "podcast_studio", "mood": "normal", "camera": "medium", "prop": "idea", "overlayText": "AKAR MASALAH", "sfx": "pop", "dialog": f"Sebenernya akar masalah dari {clean_idea} itu muncul dari mana sih, kok bisa rame banget sekarang?"},
            {"character": p2, "coStar": p1, "sceneStyle": "podcast_studio", "mood": "angry", "camera": "dramatic_zoom", "prop": "money", "overlayText": "CARA LAMA VS BARU", "sfx": "boom", "dialog": f"Nah ini yang sering bikin salah kaprah! Banyak yang masih pakai cara lama buat ngadepin {clean_idea}, padahal situasinya udah berubah."},
            {"character": p1, "coStar": p2, "sceneStyle": "podcast_studio", "mood": "normal", "camera": "closeup", "prop": "none", "overlayText": "TRANSPARANSI", "sfx": "pop", "dialog": f"Masuk akal banget! Berarti kuncinya ada di strategi dan kesiapan kita ngadepin perubahan dari {clean_idea}."},
            {"character": p2, "coStar": p1, "sceneStyle": "podcast_studio", "mood": "normal", "camera": "medium", "prop": "idea", "overlayText": "MASALAH → SKILL → SOLUSI", "sfx": "ding", "dialog": f"Betul! Mulai dari kenalin masalahnya, rapihin prioritas, dan adaptasi langkah praktis soal {clean_idea} tiap pekan."},
            {"character": p1, "coStar": p2, "sceneStyle": "podcast_studio", "mood": "happy", "camera": "medium", "prop": "none", "overlayText": "SOLUSI NYATA", "sfx": "pop", "dialog": f"Setuju banget! Intinya jangan cuma ikut panik atau ikut tren, tapi langsung ambil langkah nyata soal {clean_idea}."},
            {"character": p2, "coStar": p1, "sceneStyle": "podcast_studio", "mood": "happy", "camera": "medium", "prop": "none", "overlayText": "KOMEN & SUBSCRIBE", "sfx": "cash", "dialog": "Mantap! Menurut kalian gimana soal isu ini? Tulis di komentar dan jangan lupa subscribe Podcast Raka!"},
        ]
    else:  # comedy (default) - 10 unique sequential scenes (no 4-scene repeat!)
        pool = [
            {"character": "raka", "coStar": "dito", "sceneStyle": "cafe", "sceneEffect": "none", "action": "walk_in", "mood": "happy", "camera": "medium", "prop": "coffee", "dialog": f"Santai aja bro, soal {clean_idea} ini udah gua atur rapi dari tadi pagi, tinggal duduk manis!"},
            {"character": "dito", "coStar": "raka", "sceneStyle": "cafe", "sceneEffect": "none", "action": "lean_in", "mood": "normal", "camera": "closeup", "prop": "phone", "dialog": f"Serius Raka? Tapi barusan ada notif masuk di HP gua soal {clean_idea}, kok angkanya aneh banget ya?!"},
            {"character": "raka", "coStar": "dito", "sceneStyle": "cafe", "sceneEffect": "none", "action": "none", "mood": "normal", "camera": "medium", "prop": "coffee", "dialog": "Ah paling error jaringan doang, santai aja sambil habisin kopi kita dulu sebelum balik ke kantor."},
            {"character": "dito", "coStar": "raka", "sceneStyle": "cafe", "sceneEffect": "sparks", "action": "jump_shock", "mood": "panic", "camera": "closeup", "prop": "phone", "dialog": f"Bukan error cuy! Ini Bang Kael barusan ngechat nyariin kita gara-gara urusan {clean_idea} belum beres!"},
            {"character": "raka", "coStar": "dito", "sceneStyle": "office", "sceneEffect": "none", "action": "walk_in", "mood": "panic", "camera": "medium", "prop": "none", "dialog": "Waduh gawat, ayo buruan lari ke ruangan sebelum Bang Kael dateng ke meja kita bawa tagihan!"},
            {"character": "dito", "coStar": "raka", "sceneStyle": "office", "sceneEffect": "smoke", "action": "shake_panic", "mood": "panic", "camera": "dramatic_zoom", "prop": "idea", "dialog": "Telat bro, pintu depan udah diketok keras! Kita harus cari alasan masuk akal sekarang juga!"},
            {"character": "raka", "coStar": "dito", "sceneStyle": "office", "sceneEffect": "none", "action": "lean_in", "mood": "angry", "camera": "closeup", "prop": "money", "dialog": f"Dengerin gua, pura-pura aja kita lagi rapat serius ngebahas laporan {clean_idea} biar gak disemprot!"},
            {"character": "dito", "coStar": "raka", "sceneStyle": "office", "sceneEffect": "fire", "action": "jump_shock", "mood": "panic", "camera": "dramatic_zoom", "prop": "phone", "dialog": "Gak mempan Raka! Kertas laporannya malah kebalik di tangan lu, kita udah ketahuan duluan!"},
            {"character": "raka", "coStar": "dito", "sceneStyle": "room", "sceneEffect": "none", "action": "none", "mood": "normal", "camera": "medium", "prop": "idea", "dialog": f"Yaudah jujur aja deh, ternyata soal {clean_idea} tadi cuma salah paham catatan doang kok."},
            {"character": "dito", "coStar": "raka", "sceneStyle": "room", "sceneEffect": "confetti", "action": "none", "mood": "happy", "camera": "medium", "prop": "coffee", "dialog": "Alhamdulillah kelar juga! Lain kali jangan sok pede lagi ya bro, follow dulu biar gak ketinggalan episode berikutnya!"},
        ]

    count = max(2, min(40, int(num_scenes)))
    scenes = []
    for idx in range(1, count + 1):
        item = pool[(idx - 1) % len(pool)]
        scenes.append({"id": idx, "sceneEffect": item.get("sceneEffect", "none"), "action": item.get("action", "none"), **item})

    if genre == "podcast":
        scenes = _ensure_podcast_news_clip(scenes, title=short_title)
    return {
        "title": f"PODKABAR: {short_title[:18]}" if genre == "podcast" else (short_title or "FILM ANIMASI STUDIO"),
        "scenes": scenes,
        "estimated_sec": _estimate_podcast_sec(scenes),
    }


def _get_wav_duration(wav_path: Path) -> float:
    cmd = [
        "ffprobe", "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        str(wav_path),
    ]
    out = subprocess.run(cmd, capture_output=True, text=True, check=True).stdout.strip()
    return float(out)


def compute_audio_envelope(wav_path: Path, fps: int = 30) -> List[float]:
    """Compute normalized per-frame RMS amplitude [0..1] from a WAV file for lip-sync & waveform."""
    try:
        with wave.open(str(wav_path), "rb") as wf:
            n_channels = wf.getnchannels()
            sampwidth = wf.getsampwidth()
            framerate = wf.getframerate()
            n_frames = wf.getnframes()
            raw = wf.readframes(n_frames)
        if sampwidth != 2 or framerate <= 0 or n_frames <= 0:
            return []
        total_samples = len(raw) // 2
        samples = struct.unpack(f"<{total_samples}h", raw)
        if n_channels > 1:
            samples = samples[::n_channels]
        samples_per_frame = max(1, int(round(framerate / float(fps))))
        rms_list: List[float] = []
        for i in range(0, len(samples), samples_per_frame):
            chunk = samples[i : i + samples_per_frame]
            if not chunk:
                break
            sq = sum(s * s for s in chunk) / float(len(chunk))
            rms_list.append(math.sqrt(sq))
        peak = max(rms_list) if rms_list else 1.0
        peak = max(peak, 1.0)
        return [round(min(1.0, (v / peak) * 1.45), 3) for v in rms_list]
    except Exception:
        return []


def _fmt_ts(sec: float) -> str:
    s = max(0, int(round(sec)))
    return f"{s // 60:02d}:{s % 60:02d}"


def _fmt_srt_ts(sec: float) -> str:
    ms_total = max(0, int(round(sec * 1000)))
    h = ms_total // 3_600_000
    m = (ms_total % 3_600_000) // 60_000
    s = (ms_total % 60_000) // 1000
    ms = ms_total % 1000
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def generate_srt_file(built_scenes: List[Dict], clean_title: str) -> str:
    """Export 4-word chunked .srt subtitle file alongside the rendered MP4."""
    srt_name = f"film_animasi_{clean_title}.srt"
    srt_path = OUTPUT_DIR / srt_name
    blocks: List[str] = []
    idx = 1
    for sc in built_scenes:
        words = sc.get("words", [])
        for i in range(0, len(words), 4):
            chunk = words[i : i + 4]
            if not chunk:
                continue
            start_s = float(chunk[0].get("start", sc.get("startSec", 0)))
            end_s = float(chunk[-1].get("end", sc.get("endSec", start_s + 1.0)))
            text = " ".join(str(w.get("text", "")).strip() for w in chunk).strip()
            if text:
                blocks.append(f"{idx}\n{_fmt_srt_ts(start_s)} --> {_fmt_srt_ts(end_s)}\n{text}\n")
                idx += 1
    srt_path.write_text("\n".join(blocks), encoding="utf-8")
    return srt_name


def generate_upload_metadata(title: str, built_scenes: List[Dict], clean_title: str) -> str:
    """Auto-generate TikTok, Instagram Reels, and YouTube Shorts captions + chapters."""
    from clipper_pro.caption_generator import generate_social_captions

    out_filename = f"film_animasi_{clean_title}.mp4"
    res = generate_social_captions(
        title=title,
        output_filename=out_filename,
        scenes=built_scenes,
        output_dir=OUTPUT_DIR,
    )
    return res.get("metadata_filename") or f"film_animasi_{clean_title}_metadata.txt"


_ID_ONES = ["nol", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan"]


def _int_to_id(n: int) -> str:
    if n < 0:
        return "minus " + _int_to_id(-n)
    if n < 10:
        return _ID_ONES[n]
    if n == 10:
        return "sepuluh"
    if n == 11:
        return "sebelas"
    if n < 20:
        return f"{_ID_ONES[n - 10]} belas"
    if n < 100:
        q, r = divmod(n, 10)
        return f"{_ID_ONES[q]} puluh" + (f" {_ID_ONES[r]}" if r else "")
    if n < 200:
        r = n - 100
        return "seratus" + (f" {_int_to_id(r)}" if r else "")
    if n < 1000:
        q, r = divmod(n, 100)
        return f"{_ID_ONES[q]} ratus" + (f" {_int_to_id(r)}" if r else "")
    if n < 2000:
        r = n - 1000
        return "seribu" + (f" {_int_to_id(r)}" if r else "")
    if n < 1_000_000:
        q, r = divmod(n, 1000)
        return f"{_int_to_id(q)} ribu" + (f" {_int_to_id(r)}" if r else "")
    if n < 1_000_000_000:
        q, r = divmod(n, 1_000_000)
        return f"{_int_to_id(q)} juta" + (f" {_int_to_id(r)}" if r else "")
    if n < 1_000_000_000_000:
        q, r = divmod(n, 1_000_000_000)
        return f"{_int_to_id(q)} miliar" + (f" {_int_to_id(r)}" if r else "")
    return str(n)


_ID_MONTHS = [
    "", "januari", "februari", "maret", "april", "mei", "juni",
    "juli", "agustus", "september", "oktober", "november", "desember",
]


def _decimal_to_id(num_str: str) -> str:
    s = num_str.strip().replace(".", ",")
    if "," not in s:
        return _int_to_id(int(s)) if s.isdigit() else s
    whole_s, frac_s = s.split(",", 1)
    whole_txt = _int_to_id(int(whole_s)) if whole_s.isdigit() else whole_s
    # Read fractional digits naturally digit-by-digit in Indonesian (e.g. 6,25 -> "enam koma dua lima", ,05 -> "koma nol lima")
    frac_txt = " ".join("nol" if ch == "0" else (_ID_ONES[int(ch)] if ch.isdigit() else ch) for ch in frac_s)
    return f"{whole_txt} koma {frac_txt}"


def normalize_tts_indonesian(text: str) -> str:
    """Convert percentages, dates, years, ranges, decimals, Rp currency, acronyms, and newlines to natural Indonesian speech."""
    lines = [ln.strip() for ln in str(text or "").splitlines() if ln.strip()]
    joined = " ".join(ln if ln[-1] in ".!?,:;" else f"{ln}." for ln in lines)
    t = (
        joined.replace("\u202f", " ")
        .replace("\u00a0", " ")
        .replace("\u2011", "-")
        .replace("\u2013", "-")
        .replace("\u2014", ", ")
    )
    # Collapse colloquial stretched vowels/letters ("iyaa" -> "iya", "yaaa" -> "ya") without hurting valid words ("saat", "maaf")
    t = re.sub(r"([a-zA-Z])\1{2,}", r"\1", t)
    t = re.sub(r"\biya+\b", "iya", t, flags=re.IGNORECASE)
    t = re.sub(r"\byaa+\b", "ya", t, flags=re.IGNORECASE)
    t = re.sub(r"\bsii+h?\b", "sih", t, flags=re.IGNORECASE)
    t = re.sub(r"\bbroo+\b", "bro", t, flags=re.IGNORECASE)
    t = re.sub(r"\b(ng)?ga+k\b", "nggak", t, flags=re.IGNORECASE)
    t = re.sub(r"\b(nggak|gak)\s+si\b", "nggak sih", t, flags=re.IGNORECASE)
    t = re.sub(r"\bkesini\b", "ke sini", t, flags=re.IGNORECASE)
    t = re.sub(r"\bkesana\b", "ke sana", t, flags=re.IGNORECASE)
    t = re.sub(r"\bdibawah\b", "di bawah", t, flags=re.IGNORECASE)
    t = re.sub(r"\bdiatas\b", "di atas", t, flags=re.IGNORECASE)
    # Turn semicolons into full sentence breaks for natural pitch drop & breathing pause
    t = re.sub(r"\s*;\s*([a-zA-Z])?", lambda m: f". {m.group(1).upper()}" if m.group(1) else ". ", t)
    t = re.sub(r"\b(Halo|Hai)\s+(semua|guys|bro|teman-teman)\b(?!,)", r"\1 \2,", t, flags=re.IGNORECASE)
    t = re.sub(r"\bDim\b", "Dimas", t)
    t = re.sub(r",?\s*\bhaha+\b[!.]*", ".", t, flags=re.IGNORECASE)
    t = re.sub(r"(?:^|(?<=[.!?]\s))\bDimas\b(?![,!?])\s+", "Dimas, ", t)
    t = re.sub(r"\b(Lah|Eh|Nah|Cuy|Bro)\b(?![,!?])\s+", r"\1, ", t)
    # Only add a light contrast pause before tapi/padahal/sedangkan (never before karena/biar which breaks mid-clause flow)
    t = re.sub(r"(?<![,!?.;:])\s+(tapi|padahal|sedangkan)\s+", r", \1 ", t, flags=re.IGNORECASE)
    t = re.sub(r"\bmantra sebentar\b", "mantra bentar", t, flags=re.IGNORECASE)
    acronyms = {
        "HP": "ha-pe",
        "CS": "ce-es",
        "PC": "pi-si",
        "GTA": "ge-te-a",
        "PS5": "pe-es lima",
        "PS4": "pe-es empat",
        "DMCA": "de-em-ce-a",
        "TV": "ti-vi",
        "HRD": "ha-er-de",
        "UMKM": "u-em-ka-em",
        "VPN": "vi-pi-en",
        "GPU": "ge-pe-u",
        "CPU": "ce-pe-u",
        "ROI": "er-o-i",
        "CEO": "si-i-o",
        "BUMN": "be-u-em-en",
        "ASN": "a-es-en",
        "PNS": "pe-en-es",
        "UMR": "u-em-er",
        "BBM": "be-be-em",
        "RAGE": "reij",
        "USD": "u-es-de",
        "SBN": "es-be-en",
        "OJK": "o-je-ka",
        "DJP": "de-je-pe",
        "KPR": "ka-pe-er",
        "RDG": "er-de-ge",
        "SBDK": "es-be-de-ka",
        "DBR": "de-be-er",
        "PTKP": "pe-te-ka-pe",
        "PPh": "pe-pe-ha",
        "DTP": "de-te-pe",
        "TPPU": "te-pe-pe-u",
        "ATM": "a-te-em",
        "OTP": "o-te-pe",
        "QRIS": "kris",
        "KRL": "ka-er-el",
        "TWS": "te-we-es",
        "IDR": "i-de-er",
    }
    # Handle BI-Rate / BI Rate and uppercase BI (Bank Indonesia) before general case-insensitive acronyms
    t = re.sub(r"\bBI[-\s]+Rate\b", "be-i reit", t, flags=re.IGNORECASE)
    t = re.sub(r"\bBI(?:-(nya))?\b", lambda m: f"be-i-{m.group(1)}" if m.group(1) else "be-i", t)
    for k, v in acronyms.items():
        t = re.sub(rf"\b{k}(?:-(nya|ku|mu))?\b", lambda m, _v=v: f"{_v}-{m.group(1)}" if m.group(1) else _v, t, flags=re.IGNORECASE)
    # Phonetic "ey-ai" (2 syllables: consonant-glided "ey" + clear open "ai")
    t = re.sub(r"\bAI(?:-(nya|ku|mu))?\b", lambda m: f"ey-ai-{m.group(1).lower()}" if m.group(1) else "ey-ai", t, flags=re.IGNORECASE)
    # Lowercase remaining ALL-CAPS emphasis words (e.g. AMAN, TERANCAM) so OmniVoice doesn't treat them as English/acronyms ("terankem")
    t = re.sub(r"\b([A-Z]{3,})\b", lambda m: m.group(1).lower(), t)
    # Keep sentence-initial "Ketik" lowercase so OmniVoice uses Indonesian schwa /ə/ instead of open /ɛ/ ("kètik")
    t = re.sub(r"\bKetik\b", "ketik", t)

    phonetic_en = {
        r"\bGoogle\b": "gugel",
        r"\bGoldman\s+Sachs\b": "goldman saks",
        r"\bChatGPT\b": "cet ji-pi-ti",
        r"\bLinkedIn\b": "lingk-in",
        r"\bprogrammer\b": "programer",
        r"\bskills?\b": "skil",
        r"\bfresh\s+graduates?\b": "fres grejuet",
        r"\bentry[-\s]+level\b": "entri level",
        r"\bfreelancer?\b": "frilenser",
        r"\bfloating\s+rate\b": "floting reit",
        r"\bfixed\s+rate\b": "fiks reit",
        r"\bfloating\b": "floting",
        r"\bfixed\b": "fiks",
        r"\bbasis\s+points?\b": "basis poin",
        r"\bbps\b": "basis poin",
        r"\btake\s+over\b": "tek over",
        r"\bTake-Two\b": "tek tu",
        r"\bGitHub\b": "git hab",
        r"\btakedown\b": "tek daun",
        r"\bsubscribe\b": "sabskraib",
        r"\bdownload\b": "daunlod",
        r"\bupload\b": "aplod",
        r"\bupdate\b": "apdet",
        r"\bstreaming\b": "striming",
        r"\bfollowers?\b": "folower",
        r"\bviews?\b": "vyus",
        r"\bdeadline\b": "dedlain",
        r"\bmodder\b": "moder",
        r"\bengine\b": "enjin",
        r"\brepo\b": "ripo",
        r"\bserver\b": "serfer",
        r"\bscript\b": "skrip",
        r"\bcut\b": "kat",
        r"\bcash\b": "kes",
        r"\bnet sell\b": "net sel",
        r"\bauto\b": "oto",
        r"\bupgrade\b": "apgred",
        r"\bbudget\b": "bajet",
        r"\bdollar\b": "dolar",
        r"\bscam\b": "skem",
        r"\bscammer\b": "skemer",
        r"\bdeepfake\b": "dip fek",
        r"\bvoice\b": "vois",
        r"\bshare\b": "ser",
        r"\bcomment\b": "komen",
        r"\blike\b": "laik",
        r"\bfollow\b": "folo",
        r"\bshorts\b": "syorts",
        r"\bswipe\b": "swaip",
        r"\bscroll\b": "skrol",
        r"\bclick\b": "klik",
        r"\bemail\b": "imel",
        r"\blink\b": "ling",
        r"\bpassword\b": "pasword",
        r"\bbackup\b": "bekap",
        r"\bcloud\b": "klaud",
        r"\bapps?\b": "eps",
        r"\byield\b": "yild",
        r"\bgadget\b": "gejet",
        r"\bpodcast\b": "potkes",
        r"\bchannel\b": "cenel",
        r"\bsave\b": "sef",
        r"\bcheck\b": "cek",
        r"\bchill\b": "cil",
        r"\bfake\b": "fek",
        r"\bhoax\b": "hoks",
    }
    for pat, repl in phonetic_en.items():
        t = re.sub(pat, repl, t, flags=re.IGNORECASE)

    # 1. Numeric dates e.g. 17/08/2024 or 02-12-2026 -> tujuh belas agustus dua ribu dua puluh empat
    def _date_repl(m: re.Match) -> str:
        d, mo, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
        if 1 <= d <= 31 and 1 <= mo <= 12:
            return f"{_int_to_id(d)} {_ID_MONTHS[mo]} {_int_to_id(y)}"
        return m.group(0)

    t = re.sub(r"\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b", _date_repl, t)

    # 2. Currency e.g. Rp 2,2 juta or Rp 15.000 -> dua koma dua juta rupiah
    def _rp_scale_repl(m: re.Match) -> str:
        num_part = _decimal_to_id(m.group(1))
        scale = m.group(2).lower()
        return f"{num_part} {scale} rupiah"

    t = re.sub(r"\bRp\.?\s*(\d+(?:[.,]\d{1,2})?)\s*(ribu|juta|miliar|triliun)\b", _rp_scale_repl, t, flags=re.IGNORECASE)

    def _rp_repl(m: re.Match) -> str:
        raw_num = m.group(1).replace(".", "")
        return f"{_int_to_id(int(raw_num))} rupiah" if raw_num.isdigit() else m.group(0)

    t = re.sub(r"\bRp\.?\s*(\d{1,3}(?:\.\d{3})+|\d+)\b", _rp_repl, t, flags=re.IGNORECASE)

    # 3. Percentage ranges e.g. 8-10% or 8,5-10,2 %
    def _pct_range_repl(m: re.Match) -> str:
        return f"{_decimal_to_id(m.group(1))} sampai {_decimal_to_id(m.group(2))} persen"

    t = re.sub(r"\b(\d+(?:[.,]\d+)?)\s*-\s*(\d+(?:[.,]\d+)?)\s*%", _pct_range_repl, t)

    # 4. Single percentages e.g. 15,5% or 5,2 % or 15%
    def _pct_repl(m: re.Match) -> str:
        return f"{_decimal_to_id(m.group(1))} persen"

    t = re.sub(r"\b(\d+(?:[.,]\d+)?)\s*%", _pct_repl, t)

    # 5. Numeric ranges e.g. 2020-2024 or 1-5 -> dua ribu dua puluh sampai dua ribu dua puluh empat
    def _num_range_repl(m: re.Match) -> str:
        return f"{_decimal_to_id(m.group(1))} sampai {_decimal_to_id(m.group(2))}"

    t = re.sub(r"\b(\d+(?:,\d+)?)\s*-\s*(\d+(?:,\d+)?)\b", _num_range_repl, t)

    # 6. Thousand-separated integers e.g. 1.250 or 1.500.000
    def _thou_repl(m: re.Match) -> str:
        raw_num = m.group(0).replace(".", "")
        return _int_to_id(int(raw_num)) if raw_num.isdigit() else m.group(0)

    t = re.sub(r"\b\d{1,3}(?:\.\d{3})+\b", _thou_repl, t)

    # 7. Remaining decimals e.g. 5,2 or 2.5 -> lima koma dua
    def _dec_repl(m: re.Match) -> str:
        return _decimal_to_id(m.group(1))

    t = re.sub(r"\b(\d+(?:,\d+|\.\d{1,2}))\b", _dec_repl, t)

    # 7b. Multipliers e.g. 10x -> sepuluh kali
    t = re.sub(r"\b(\d+)x\b", lambda m: f"{_int_to_id(int(m.group(1)))} kali", t, flags=re.IGNORECASE)

    # 8. All remaining standalone integers / years (e.g. 2023, 24, 500, 1, 5)
    def _int_repl(m: re.Match) -> str:
        s = m.group(0)
        return _int_to_id(int(s)) if s.isdigit() and len(s) <= 12 else s

    t = re.sub(r"\b\d+\b", _int_repl, t)

    # 9. Clean leftover '%' symbol if any
    t = t.replace("%", " persen ")
    return re.sub(r"\s+", " ", t).strip()


_WHISPER_ALIGN_MODEL = None


def _align_words_with_whisper(wav_path: Path, dialog: str, start_sec: float, dur: float) -> List[Dict]:
    """Use faster-whisper word_timestamps for accurate word sync, with proportional weight fallback."""
    global _WHISPER_ALIGN_MODEL
    tokens = [t.strip() for t in dialog.split() if t.strip()]
    if not tokens:
        return []

    try:
        if _WHISPER_ALIGN_MODEL is None:
            from faster_whisper import WhisperModel
            _WHISPER_ALIGN_MODEL = WhisperModel("base", device="cpu", compute_type="int8", cpu_threads=4)
        segs, _ = _WHISPER_ALIGN_MODEL.transcribe(str(wav_path), language="id", word_timestamps=True)
        w_timings: List[tuple] = []
        for seg in segs:
            for w in getattr(seg, "words", []) or []:
                ws = float(getattr(w, "start", 0.0))
                we = float(getattr(w, "end", ws + 0.1))
                w_timings.append((ws, max(ws + 0.06, we)))
        if len(w_timings) >= max(2, int(len(tokens) * 0.65)):
            words: List[Dict] = []
            for i, tok in enumerate(tokens):
                # Map token index proportionally if Whisper merged/split a few words
                ti = min(len(w_timings) - 1, int(round(i * (len(w_timings) - 1) / max(1, len(tokens) - 1)))) if len(tokens) > 1 else 0
                ws, we = w_timings[ti]
                words.append({
                    "text": tok,
                    "start": round(start_sec + ws, 2),
                    "end": round(start_sec + min(dur, we), 2),
                })
            return words
    except Exception:
        pass

    weights = [max(2, len(t.strip(".,!?"))) for t in tokens]
    tot_w = float(sum(weights)) or 1.0
    span = max(0.4, dur - 0.12)
    w_cur = start_sec + 0.06
    words = []
    for tok, wt in zip(tokens, weights):
        dw = span * (wt / tot_w)
        words.append({
            "text": tok,
            "start": round(w_cur, 2),
            "end": round(w_cur + dw, 2),
        })
        w_cur += dw
    return words



def _align_words_cached(cache_key: str, norm_wav: Path, dialog: str, start_sec: float, dur: float) -> List[Dict]:
    w_cache = TTS_CACHE_DIR / f"{cache_key}.words.json"
    tokens = [t.strip() for t in dialog.split() if t.strip()]
    if w_cache.exists():
        try:
            rel_words = json.loads(w_cache.read_text(encoding="utf-8"))
            if isinstance(rel_words, list) and len(rel_words) == len(tokens):
                return [
                    {
                        "text": w["text"],
                        "start": round(start_sec + float(w["rel_start"]), 2),
                        "end": round(start_sec + float(w["rel_end"]), 2),
                    }
                    for w in rel_words
                ]
        except Exception:
            pass
    words = _align_words_cached(tts_key, norm_wav, dialog, start_sec, dur)
    try:
        rel_words = [
            {
                "text": w["text"],
                "rel_start": round(float(w["start"]) - start_sec, 3),
                "rel_end": round(float(w["end"]) - start_sec, 3),
            }
            for w in words
        ]
        w_cache.write_text(json.dumps(rel_words, ensure_ascii=False), encoding="utf-8")
    except Exception:
        pass
    return words


def _scene_sig(sc: Dict) -> Dict:
    return {
        "character": sc.get("character", ""),
        "coStar": sc.get("coStar", "none"),
        "sceneStyle": sc.get("sceneStyle", ""),
        "sceneEffect": sc.get("sceneEffect", "none"),
        "mood": sc.get("mood", "normal"),
        "camera": sc.get("camera", "medium"),
        "prop": sc.get("prop", "none"),
        "action": sc.get("action", "none"),
        "badge": sc.get("badge", ""),
        "overlayText": sc.get("overlayText", ""),
        "sfx": sc.get("sfx", ""),
        "newsClip": sc.get("newsClip"),
        "chartData": sc.get("chartData"),
        "aiMotion": sc.get("aiMotion"),
        "dialog": sc.get("dialog", ""),
    }


def _try_patch_render(
    out_file: Path,
    comp_id: str,
    props_path: Path,
    props: Dict,
    built_scenes: List[Dict],
    fps: int = 60,
    entry_getter=None,
) -> bool:
    manifest_path = MANIFEST_DIR / f"{out_file.name}.json"
    if not out_file.exists() or not manifest_path.exists():
        return False
    try:
        old_m = json.loads(manifest_path.read_text(encoding="utf-8"))
    except Exception:
        return False

    if old_m.get("comp_id") != comp_id or int(old_m.get("fps", 60)) != int(fps):
        return False
    for k in ("studioTheme", "cleanMode", "channelName", "watermarkText", "sources"):
        if old_m.get(k) != props.get(k):
            return False
    if old_m.get("bgmMood") and props.get("bgmMood") and old_m.get("bgmMood") != props.get("bgmMood"):
        return False

    old_scenes = old_m.get("scenes") or []
    if len(old_scenes) != len(built_scenes) or not old_scenes:
        return False

    changed = [i for i, (o, n) in enumerate(zip(old_scenes, built_scenes)) if _scene_sig(o) != _scene_sig(n)]
    if not changed:
        print(f"⚡ [Patch Render] Tidak ada perubahan segmen; memakai output existing {out_file.name}.")
        return True
    if len(changed) > 6:
        return False

    # Group contiguous changed indices into (s_idx, e_idx) blocks
    blocks = []
    bs = be = changed[0]
    for idx in changed[1:]:
        if idx == be + 1:
            be = idx
        else:
            blocks.append((bs, be))
            bs = be = idx
    blocks.append((bs, be))

    from clipper_pro.live_logger import run_logged_subprocess

    fps = 30 if int(fps or 60) == 30 else 60
    old_total_dur = float(old_m.get("durationInSeconds") or 0)
    if old_total_dur <= 0:
        return False

    patch_dir = TEMP_DIR / f"patch_{uuid.uuid4().hex[:8]}"
    patch_dir.mkdir(parents=True, exist_ok=True)
    part_files: List[Path] = []
    try:
        print(f"⚡ [Patch Render] Terdeteksi {len(changed)} segmen berubah ({[i+1 for i in changed]}). Merender ulang segmen berubah saja via Remotion --frames + FFmpeg Splice...")
        old_cursor = 0.0
        for b_i, (s_idx, e_idx) in enumerate(blocks):
            old_s = float(old_scenes[s_idx]["startSec"])
            old_e = float(old_scenes[e_idx]["endSec"])
            new_s = float(built_scenes[s_idx]["startSec"])
            new_e = float(built_scenes[e_idx]["endSec"])

            # 1) Unchanged prefix from old_mp4
            if old_s - old_cursor > 0.05:
                pref = patch_dir / f"part_{len(part_files):02d}_keep.mp4"
                subprocess.run(
                    [
                        "ffmpeg", "-y", "-ss", f"{old_cursor:.3f}", "-to", f"{old_s:.3f}",
                        "-i", str(out_file),
                        "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
                        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
                        str(pref),
                    ],
                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True,
                )
                part_files.append(pref)

            # 2) Changed block rendered via Remotion --frames
            f_start = max(0, int(round(new_s * fps)))
            f_end = max(f_start + 1, int(round(new_e * fps)) - 1)
            seg_raw = patch_dir / f"part_{len(part_files):02d}_remotion.mp4"
            patch_entry = entry_getter() if callable(entry_getter) else "src/index.ts"
            cmd = [
                *_remotion_cmd(), "render",
                patch_entry,
                comp_id,
                str(seg_raw),
                f"--props={str(props_path)}",
                f"--frames={f_start}-{f_end}",
                "--gl=angle",
                "--hardware-acceleration=if-possible",
                "--video-bitrate=10M",
                "--image-format=jpeg",
                "--jpeg-quality=92",
                "--concurrency=8",
            ]
            run_logged_subprocess(cmd, check=True)
            seg_norm = patch_dir / f"part_{len(part_files):02d}_seg.mp4"
            subprocess.run(
                [
                    "ffmpeg", "-y", "-i", str(seg_raw),
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
                    "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
                    str(seg_norm),
                ],
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True,
            )
            part_files.append(seg_norm)
            old_cursor = old_e

        # 3) Unchanged tail from old_mp4
        if old_total_dur - old_cursor > 0.05:
            tail = patch_dir / f"part_{len(part_files):02d}_tail.mp4"
            subprocess.run(
                [
                    "ffmpeg", "-y", "-ss", f"{old_cursor:.3f}",
                    "-i", str(out_file),
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
                    "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
                    str(tail),
                ],
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True,
            )
            part_files.append(tail)

        # 4) Concat filter across all parts
        spliced = patch_dir / "spliced_out.mp4"
        ff_inputs = []
        filter_streams = []
        for pi, pf in enumerate(part_files):
            ff_inputs.extend(["-i", str(pf)])
            filter_streams.append(f"[{pi}:v][{pi}:a]")
        fc = f"{''.join(filter_streams)}concat=n={len(part_files)}:v=1:a=1[v][a]"
        subprocess.run(
            [
                "ffmpeg", "-y", *ff_inputs,
                "-filter_complex", fc,
                "-map", "[v]", "-map", "[a]",
                "-c:v", "libx264", "-preset", "fast", "-crf", "18",
                "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart",
                str(spliced),
            ],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True,
        )
        shutil.move(str(spliced), str(out_file))
        print(f"🎉 [Patch Render] Selesai! {len(changed)} segmen berhasil di-splice ke {out_file.name}.")
        return True
    except Exception as exc:
        print(f"⚠️ [Patch Render] Gagal splice ({exc}), fallback ke full render...")
        return False
    finally:
        shutil.rmtree(patch_dir, ignore_errors=True)


def _apply_bgm_ducking(voice_wav: Path, out_wav: Path, dur_sec: float, bgm_mood: str = "tension") -> bool:
    """Mix subtle ambient/news BGM under voice with sidechaincompress auto-ducking."""
    mood = str(bgm_mood or "none").strip().lower()
    if mood in ("none", "off", "0", ""):
        return False
    bgm_dir = BASE_DIR / "public" / "bgm"
    custom_file = None
    for ext in (".mp3", ".wav", ".m4a"):
        cand = bgm_dir / f"{mood}{ext}"
        if cand.exists():
            custom_file = cand
            break
    dur = max(1.0, float(dur_sec) + 0.5)
    no_win = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    try:
        if custom_file is not None:
            bgm_inputs = ["-stream_loop", "-1", "-t", f"{dur:.2f}", "-i", str(custom_file)]
            bgm_chain = "[1:a]aresample=48000,aformat=channel_layouts=stereo,dynaudnorm=f=150:g=15:p=0.55:m=12,volume=0.24[bgm];"
        elif mood == "lofi":
            # Warm subtle Lo-Fi pad (Cmaj7 soft chord filtered low)
            src_expr = "sine=frequency=130.81:sample_rate=48000,volume=0.30[a];sine=frequency=196.00:sample_rate=48000,volume=0.22[b];sine=frequency=246.94:sample_rate=48000,volume=0.18[c];[a][b][c]amix=inputs=3,lowpass=f=420,afade=t=in:d=0.4"
            bgm_inputs = ["-f", "lavfi", "-t", f"{dur:.2f}", "-i", src_expr]
            bgm_chain = "[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.11[bgm];"
        else:
            # Subtle news/investigative pulse + soft sub-pad
            src_expr = "sine=frequency=73.42:sample_rate=48000,volume=0.35[sub];sine=frequency=146.83:sample_rate=48000,tremolo=f=2.0:d=0.55,volume=0.20[pulse];[sub][pulse]amix=inputs=2,lowpass=f=360,afade=t=in:d=0.3"
            bgm_inputs = ["-f", "lavfi", "-t", f"{dur:.2f}", "-i", src_expr]
            bgm_chain = "[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.12[bgm];"

        filter_complex = (
            "[0:a]aresample=48000,pan=stereo|c0=c0|c1=c0,asplit=2[v1][v2];"
            + bgm_chain
            + "[bgm][v1]sidechaincompress=threshold=0.025:ratio=4:attack=20:release=260[ducked];"
            + "[v2][ducked]amix=inputs=2:duration=first:dropout_transition=0.2:normalize=0[out]"
        )
        cmd = [
            "ffmpeg", "-y",
            "-i", str(voice_wav),
            *bgm_inputs,
            "-filter_complex", filter_complex,
            "-map", "[out]",
            "-c:a", "pcm_s16le", "-ar", "48000", "-ac", "2",
            str(out_wav),
        ]
        subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True, creationflags=no_win)
        return out_wav.exists() and out_wav.stat().st_size > 1000
    except Exception as exc:
        print(f"[BGM Ducking] fallback voice-only ({exc})")
        return False


def render_anime_story(
    title: str,
    scenes: List[Dict],
    aspect_ratio: str = "9:16",
    studio_theme: str = "warm",
    channel_name: str = "PODKABAR",
    watermark_text: str = "",
    clean_mode: bool = False,
    fps: int = 60,
    engine_version: str = "v1",
    sources: List[str] = None,
    auto_ai_motion: bool = False,
    bgm_mood: str = "tension",
) -> str:
    """Synthesize each scene's character voice, merge audio, and render AnimeStudio MP4."""
    from clipper_pro.voice_studio_engine import synthesize_voicestudio
    from clipper_pro.live_logger import run_logged_subprocess

    if not scenes:
        raise ValueError("Minimal harus ada 1 scene untuk dirender.")
    all_dialogs_blob = " ".join(str(s.get("dialog") or "") for s in scenes)
    for _sc in scenes:
        _dlg = _sc.get("dialog", "")
        if _sc.get("overlayText"):
            _sc["overlayText"] = _clean_stale_overlay_text(
                _sc.get("overlayText", ""),
                _dlg,
                title=title,
                all_dialogs=all_dialogs_blob,
            )
        if _sc.get("newsClip"):
            _sc["newsClip"] = _clean_stale_news_clip(
                _sc.get("newsClip"),
                _dlg,
                title=title,
                all_dialogs=all_dialogs_blob,
            )
        if _sc.get("chartData"):
            _sc["chartData"] = _clean_stale_chart_data(
                _sc.get("chartData"),
                _dlg,
                title=title,
                all_dialogs=all_dialogs_blob,
            )
    scenes = _ensure_podcast_news_clip(scenes, title=title, sources=sources)
    scenes = _ensure_podcast_chart_data(scenes, title=title)
    if auto_ai_motion and not any(isinstance(s.get("aiMotion"), dict) and s["aiMotion"].get("svgCode") for s in scenes):
        try:
            scenes = smart_enrich_scenes_with_ai_motion(scenes, title=title)
        except Exception:
            pass

    clean_title = re.sub(r'[\\/*?:"<>|&%!^(),\'+]', "", title).strip()[:38].replace(" ", "_") or "Film_Animasi"
    scene_wavs: List[Path] = []
    built_scenes: List[Dict] = []
    cursor_sec = 0.0
    ar_mode = str(aspect_ratio or "9:16").strip().lower()
    base_gap = 0.36 if ar_mode == "9:16" else 0.38
    silence_cache: Dict[int, Path] = {}

    def _get_silence_wav(sec_val: float) -> Path:
        ms = int(round(sec_val * 1000))
        if ms not in silence_cache:
            sw = TEMP_STORY_DIR / f"silence_{ms}ms.wav"
            subprocess.run(
                ["ffmpeg", "-y", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", f"{sec_val:.3f}", str(sw)],
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True,
            )
            silence_cache[ms] = sw
        return silence_cache[ms]

    prev_char_id = ""
    prev_dialog_str = ""
    for idx, sc in enumerate(scenes, 1):
        char_id = sc.get("character", "tekotok")
        scene_style = sc.get("sceneStyle", "room")
        mood = sc.get("mood", "normal")
        dialog = (sc.get("dialog") or "").strip()
        if not dialog:
            continue

        raw_wav = TEMP_STORY_DIR / f"scene_{idx}_{char_id}.wav"
        tts_text = normalize_tts_indonesian(dialog)
        # Relaxed, unhurried podcast conversational rhythm (not rushed)
        mood_speed = 0.96 if mood == "happy" else 0.98 if mood == "panic" else 0.96 if mood == "angry" else 0.94
        norm_wav = TEMP_STORY_DIR / f"scene_{idx}_24k.wav"
        tts_key = hashlib.sha256(f"v4relaxed|{char_id}|{mood}|{mood_speed}|{tts_text}".encode("utf-8")).hexdigest()[:16]
        cached_wav = TTS_CACHE_DIR / f"{tts_key}.wav"
        if cached_wav.exists() and cached_wav.stat().st_size > 1000:
            shutil.copy2(cached_wav, norm_wav)
            print(f"⚡ [TTS Cache HIT] Scene {idx}/{len(scenes)} ({char_id}): \"{tts_text[:45]}...\"")
        else:
            print(f"🎙️ [Anime Studio] Scene {idx}/{len(scenes)} ({char_id}, mood={mood}, speed={mood_speed}): \"{tts_text[:55]}...\"")
            synthesize_voicestudio(
                text=tts_text,
                character=char_id,
                output_path=raw_wav,
                language="indonesian",
                speed=mood_speed,
                num_step=32,
            )
            # Gentle tempo calm for Raka + soft natural silence margins so word endings breathe cleanly
            ffmpeg_cmd = ["ffmpeg", "-y", "-i", str(raw_wav)]
            af_chain = [
                "silenceremove=start_periods=1:start_silence=0.05:start_threshold=-44dB",
                "areverse",
                "silenceremove=start_periods=1:start_silence=0.08:start_threshold=-44dB",
                "areverse",
            ]
            if char_id.lower().strip() == "raka":
                af_chain.append("atempo=0.93")
            # Per-scene loudness normalization so Dimas and Raka always match at -16 LUFS
            af_chain.append("loudnorm=I=-16:TP=-1.5:LRA=7")
            ffmpeg_cmd.extend(["-af", ",".join(af_chain)])
            ffmpeg_cmd.extend(["-ar", "24000", "-ac", "1", str(norm_wav)])
            subprocess.run(
                ffmpeg_cmd,
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True
            )
            try:
                shutil.copy2(norm_wav, cached_wav)
            except Exception:
                pass
        dur = _get_wav_duration(norm_wav)

        if scene_wavs:
            speaker_changed = bool(prev_char_id and prev_char_id.lower() != char_id.lower())
            prev_was_question = prev_dialog_str.rstrip().endswith("?")
            if speaker_changed and prev_was_question:
                cur_gap = 0.55
            elif speaker_changed:
                cur_gap = 0.46
            else:
                cur_gap = base_gap
            scene_wavs.append(_get_silence_wav(cur_gap))
            cursor_sec += cur_gap
        scene_wavs.append(norm_wav)
        prev_char_id = char_id
        prev_dialog_str = dialog

        start_sec = round(cursor_sec, 2)
        end_sec = round(cursor_sec + dur, 2)

        # Build word timings inside this scene's exact spoken duration (Whisper-aligned with fallback)
        words = _align_words_with_whisper(norm_wav, dialog, start_sec, dur)

        built_scenes.append({
            "id": idx,
            "character": char_id,
            "coStar": sc.get("coStar", "none"),
            "sceneStyle": scene_style,
            "sceneEffect": sc.get("sceneEffect", "none"),
            "mood": mood,
            "camera": sc.get("camera", "medium"),
            "prop": sc.get("prop", "none"),
            "action": sc.get("action", "none"),
            "badge": str(sc.get("badge", "") or "").strip()[:36],
            "overlayText": _clean_stale_overlay_text(
                sc.get("overlayText", ""),
                dialog,
                title=title,
                all_dialogs=all_dialogs_blob,
            ),
            "sfx": str(sc.get("sfx", "") or "").strip().lower(),
            "newsClip": sc.get("newsClip") if isinstance(sc.get("newsClip"), dict) else None,
            "chartData": sc.get("chartData") if isinstance(sc.get("chartData"), dict) else None,
            "aiMotion": sc.get("aiMotion") if isinstance(sc.get("aiMotion"), dict) else None,
            "dialog": dialog,
            "startSec": start_sec,
            "endSec": end_sec,
            "words": words,
        })
        cursor_sec = end_sec

    if not built_scenes:
        raise ValueError("Tidak ada scene dengan dialog valid.")

    # Concatenate all scene wavs into master audio
    concat_txt = TEMP_STORY_DIR / "concat_list.txt"
    with open(concat_txt, "w", encoding="utf-8") as f:
        for wp in scene_wavs:
            f.write(f"file '{wp.as_posix()}'\n")

    master_audio_name = f"story_{clean_title}.wav"
    master_audio_path = AUDIO_ANIM_DIR / master_audio_name
    no_win = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    raw_master_path = TEMP_STORY_DIR / f"raw_{master_audio_name}"
    subprocess.run(
        ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_txt), "-c", "copy", str(raw_master_path)],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True, creationflags=no_win
    )
    if _apply_bgm_ducking(raw_master_path, master_audio_path, cursor_sec, bgm_mood=bgm_mood):
        print(f"🎵 [Anime Studio] BGM ({bgm_mood}) + sidechain ducking diterapkan.")
    else:
        import shutil as _shutil
        _shutil.copyfile(raw_master_path, master_audio_path)

    ar_clean = str(aspect_ratio or "9:16").strip().lower()
    target_fps = 30 if int(fps or 60) == 30 else 60
    total_dur = round(cursor_sec + (0.05 if ar_clean == "9:16" else 0.3), 1)
    comp_prefix = "AnimeStudioV2" if str(engine_version or "v1").strip().lower() == "v2" else "AnimeStudio"
    v_suf = "_v2" if comp_prefix == "AnimeStudioV2" else ""
    targets = [(comp_prefix, v_suf)] if ar_clean == "9:16" else [(f"{comp_prefix}Landscape", f"{v_suf}_16x9")] if ar_clean == "16:9" else [(comp_prefix, v_suf), (f"{comp_prefix}Landscape", f"{v_suf}_16x9")]
    audio_envelope = compute_audio_envelope(master_audio_path, fps=target_fps)
    valid_theme = studio_theme if studio_theme in ("warm", "dark", "neon", "futuristic") else "warm"

    props = {
        "title": title,
        "audioSrc": f"audio_anim/{master_audio_name}",
        "durationInSeconds": total_dur,
        "scenes": built_scenes,
        "audioEnvelope": audio_envelope,
        "studioTheme": valid_theme,
        "cleanMode": bool(clean_mode or valid_theme == "futuristic"),
        "channelName": (channel_name or "PODKABAR").strip(),
        "watermarkText": (watermark_text or "").strip(),
        "sources": [str(s).strip() for s in (sources or []) if str(s).strip()],
        "bgmMood": str(bgm_mood or "tension").strip().lower(),
        "fps": target_fps,
    }
    props_path = TEMP_DIR / f"props_{clean_title}_{int(time.time())}_{uuid.uuid4().hex[:6]}.json"
    with open(props_path, "w", encoding="utf-8") as f:
        json.dump(props, f, indent=2, ensure_ascii=False)

    meta_file = generate_upload_metadata(title, built_scenes, clean_title)
    srt_file = generate_srt_file(built_scenes, clean_title)
    print(f"📝 [Anime Studio] Metadata upload dibuat: {meta_file} | Subtitle SRT: {srt_file}")

    primary_out = ""
    bundle_dir = TEMP_DIR / f"remotion_bundle_{uuid.uuid4().hex[:8]}"
    render_entry = "src/index.ts"
    bundle_attempted = False

    def _get_render_entry() -> str:
        nonlocal render_entry, bundle_attempted
        if bundle_attempted:
            return render_entry
        bundle_attempted = True
        try:
            print("📦 [Anime Studio] Membundle komposisi Remotion sekali pakai (hemat waktu render & thumbnail)...")
            run_logged_subprocess(
                [*_remotion_cmd(), "bundle", "src/index.ts", f"--out-dir={str(bundle_dir)}"],
                check=True,
            )
            if (bundle_dir / "index.html").exists():
                render_entry = str(bundle_dir)
        except Exception as b_exc:
            print(f"⚠️ [Anime Studio] Pre-bundle fallback ke src/index.ts ({b_exc})")
            render_entry = "src/index.ts"
        return render_entry

    try:
        for comp_id, suffix in targets:
            out_filename = f"film_animasi_{clean_title}{suffix}.mp4"
            out_file = OUTPUT_DIR / out_filename
            if not primary_out:
                primary_out = out_filename
            patched_ok = _try_patch_render(
                out_file, comp_id, props_path, props, built_scenes, fps=target_fps, entry_getter=_get_render_entry
            )
            if not patched_ok:
                entry = _get_render_entry()
                print(f"🎬 [Anime Studio] Merender film animasi {len(built_scenes)} scene ({total_dur}s, {comp_id}, theme={valid_theme}) via Remotion (RTX NVENC)...")
                cmd = [
                    *_remotion_cmd(), "render",
                    entry,
                    comp_id,
                    str(out_file),
                    f"--props={str(props_path)}",
                    "--gl=angle",
                    "--hardware-acceleration=if-possible",
                    "--video-bitrate=10M",
                    "--image-format=jpeg",
                    "--jpeg-quality=92",
                    "--concurrency=8",
                ]
                run_logged_subprocess(cmd, check=True)
                print(f"🎉 Film animasi selesai: {out_filename}")
            try:
                manifest_path = MANIFEST_DIR / f"{out_filename}.json"
                manifest_data = {
                    "out_file": out_filename,
                    "comp_id": comp_id,
                    "fps": target_fps,
                    "durationInSeconds": total_dur,
                    "studioTheme": valid_theme,
                    "cleanMode": props["cleanMode"],
                    "channelName": props["channelName"],
                    "watermarkText": props["watermarkText"],
                    "sources": props["sources"],
                    "bgmMood": props["bgmMood"],
                    "scenes": built_scenes,
                }
                manifest_path.write_text(json.dumps(manifest_data, indent=2, ensure_ascii=False), encoding="utf-8")
            except Exception:
                pass
            if comp_id in ("AnimeStudio", "AnimeStudioLandscape", "AnimeStudioV2", "AnimeStudioV2Landscape"):
                thumb_filename = f"film_animasi_{clean_title}{suffix}_thumb.png"
                thumb_file = OUTPUT_DIR / thumb_filename
                if patched_ok and thumb_file.exists():
                    continue
                thumb_comp = "PodcastThumbnailLandscape" if "Landscape" in comp_id else "PodcastThumbnail"
                thumb_cmd = [
                    *_remotion_cmd(), "still",
                    _get_render_entry(),
                    thumb_comp,
                    str(thumb_file),
                    f"--props={str(props_path)}",
                    "--frame=0",
                ]
                try:
                    run_logged_subprocess(thumb_cmd, check=True)
                    print(f"🖼️ [Anime Studio] High-CTR Cover Thumbnail ({thumb_comp}) dibuat: {thumb_filename}")
                except Exception as thumb_exc:
                    print(f"⚠️ [Anime Studio] Gagal render cover thumbnail: {thumb_exc}")
    finally:
        try:
            props_path.unlink(missing_ok=True)
        except Exception:
            pass
        shutil.rmtree(bundle_dir, ignore_errors=True)
    return primary_out
