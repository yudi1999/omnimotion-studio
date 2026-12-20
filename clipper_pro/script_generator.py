"""
AI Video Script Generator & Text-To-Speech Video Creator
Generates high-retention viral scripts from ideas and turns them directly into videos using Edge-TTS.
"""

import os
import re
import json
import random
import asyncio
import urllib.request
import subprocess
from pathlib import Path
from typing import Dict, List, Optional
import edge_tts

BASE_DIR = Path(__file__).resolve().parent.parent
INPUT_DIR = BASE_DIR / "input"
TEMP_DIR = BASE_DIR / "temp_script"
INPUT_DIR.mkdir(parents=True, exist_ok=True)
TEMP_DIR.mkdir(parents=True, exist_ok=True)

# Rich Topic-Aware Preset Templates for AI Script Generation
SCRIPT_TEMPLATES = {
    "hormozi": {
        "hook_templates": [
            "Mayoritas orang gagal di {topic} bukan karena kurang pintar, tapi karena satu kesalahan fatal ini.",
            "Ini rahasia {topic} yang jarang dibahas orang sukses.",
            "Kalau saya harus mulai dari nol lagi di {topic}, ini langkah nyata yang akan saya kerjakan."
        ],
        "points": [
            "Kebanyakan pemula mengira {topic} butuh modal besar atau keberuntungan semata.",
            "Padahal kunci utama {topic} adalah konsistensi eksekusi harian dan membuang distraksi yang tidak menghasilkan.",
            "Fokus pada satu sistem {topic} yang terbukti jalan, ukur hasilnya tiap minggu, dan ulangi terus selama sembilan puluh hari.",
            "Saat orang lain menyerah di minggu kedua, kamu sudah jauh di depan karena disiplin eksekusi."
        ],
        "call_to_action": "Simpan video ini sekarang dan bagikan ke teman kamu yang butuh diingatkan!"
    },
    "tech_explainer": {
        "hook_templates": [
            "Bosan cara lama soal {topic}? Ini cara modern yang jauh lebih cepat dan rapi.",
            "Tahukah kamu kalau {topic} sekarang bisa diotomatisasi dalam hitungan menit?",
            "Jangan kerjakan {topic} secara manual lagi, ini trik praktis yang bikin kerjaan kamu langsung naik level."
        ],
        "points": [
            "Pertama, pahami alur dasar {topic} supaya kamu tidak buang waktu di langkah yang salah.",
            "Kedua, manfaatkan tools dan sistem otomatis untuk memangkas pekerjaan {topic} hingga sepuluh kali lebih cepat.",
            "Ketiga, simpan template kerja kamu agar setiap kali butuh {topic}, hasilnya langsung konsisten dan profesional.",
            "Dengan setup yang tepat, kamu bisa hemat berjam-jam waktu setiap minggu."
        ],
        "call_to_action": "Tertarik bahas trik lainnya? Tulis topik yang kamu mau di kolom komentar!"
    },
    "tips": {
        "hook_templates": [
            "Stop lakukan kesalahan ini kalau kamu mau cepat menguasai {topic}!",
            "Tiga tips praktis tentang {topic} yang wajib kamu terapkan hari ini juga.",
            "Cara tercepat memahami {topic} bahkan kalau kamu baru mulai dari nol."
        ],
        "points": [
            "Pertama, kuasai fondasi {topic} terlebih dahulu sebelum tergoda trik yang rumit.",
            "Kedua, praktikkan langsung {topic} dalam proyek kecil setiap hari supaya ilmu tidak cuma jadi teori.",
            "Ketiga, evaluasi hasil {topic} kamu setiap pekan agar kamu tahu bagian mana yang paling berdampak.",
            "Langkah kecil yang konsisten selalu mengalahkan rencana besar yang tidak pernah dimulai."
        ],
        "call_to_action": "Komen di bawah bagian mana dari {topic} yang paling ingin kamu pelajari!"
    },
    "story": {
        "hook_templates": [
            "Satu keputusan soal {topic} ini benar-benar mengubah cara pandang saya selamanya.",
            "Dulu saya juga bingung setengah mati menghadapi {topic}, sampai akhirnya sadar satu hal ini.",
            "Pernah merasa mentok saat mencoba mendalami {topic}? Dengar cerita singkat ini."
        ],
        "points": [
            "Awalnya saya sering gagal di {topic} karena terlalu takut salah dan menunda eksekusi.",
            "Begitu saya ubah pola pikir dan mulai belajar {topic} langkah demi langkah, semuanya terasa jauh lebih ringan.",
            "Ternyata hambatan terbesar dalam {topic} bukan kurangnya bakat, melainkan kurangnya keberanian untuk memulai.",
            "Sekarang hasil dari konsistensi itu benar-benar terasa di kehidupan sehari-hari."
        ],
        "call_to_action": "Follow akun ini untuk cerita dan strategi praktis lainnya setiap hari!"
    },
    "tekotok": {
        "hook_templates": [
            "Woi dengerin! Lu masih mikir {topic} itu susah? Gini ya bambang...",
            "Heh lu pada! Mau sampe kapan bingung perkara {topic}? Dengerin nih!",
            "Jangan pada sok tau dulu soal {topic}, lu belum tau trik gila ini kan?!"
        ],
        "points": [
            "Pertama, soal {topic} tuh lu kebanyakan mikir tapi kagak pernah mulai! Gimana mau berhasil kalo cuma rebahan?",
            "Kedua, zaman sekarang udah canggih bro, urusan {topic} bisa dibantu AI biar gak manual kayak zaman purba!",
            "Ketiga, langsung praktik sekarang juga, jangan nunggu mood bagus baru gerak!",
            "Yang penting konsisten bro, jangan cuma semangat di hari pertama doang!"
        ],
        "call_to_action": "Udah paham belom? Kalo belom, klik follow dulu sono biar wawasan lu nambah!"
    }
}


def generate_viral_script(topic: str, style: str = "hormozi", duration_target: str = "30s") -> Dict:
    """
    Generates a structured, topic-aware short-form viral script with length control.
    """
    clean_topic = topic.strip() or "bisnis dan teknologi AI"
    template = SCRIPT_TEMPLATES.get(style, SCRIPT_TEMPLATES["hormozi"])

    hook = random.choice(template["hook_templates"]).format(topic=clean_topic)
    points = [p.format(topic=clean_topic) for p in template["points"]]
    cta = template["call_to_action"].format(topic=clean_topic)

    if duration_target == "15s":
        selected_points = points[:1]
    elif duration_target == "45s":
        selected_points = points[:4]
    else:
        selected_points = points[:2]

    body = " ".join(selected_points)
    full_narration = f"{hook} {body} {cta}"
    word_count = len(full_narration.split())
    est_seconds = round(word_count / 2.4, 1)

    return {
        "topic": clean_topic,
        "style": style,
        "duration_target": duration_target,
        "title": f"{clean_topic.upper()}"[:42],
        "hook": hook,
        "body": body,
        "cta": cta,
        "word_count": word_count,
        "est_seconds": est_seconds,
        "full_narration": full_narration
    }


async def synthesize_speech(
    text: str,
    output_audio: Path,
    voice: str = "tekotok",
    rate: str = "+5%"
):
    """
    Synthesize text to speech with Character Voice Cloning:
    - 'tekotok' / 'beto': Cloned voice of YouTube Tekotok's main character
    - 'martin': Panicked comic character voice (Vernalta)
    - 'reaper': Deep scythe Grim Reaper voice
    - Standard: Edge-TTS voices (id-ID-ArdiNeural, id-ID-GadisNeural, etc.)
    """
    voice_lower = str(voice).lower()
    raw_temp = output_audio.parent / f"raw_tts_{output_audio.name}.mp3"

    if voice_lower in ("tekotok", "beto", "id-tekotok"):
        from clipper_pro.voice_studio_engine import generate_voicestudio_speech
        await generate_voicestudio_speech(text, character="tekotok", output_path=output_audio)

    elif voice_lower in ("martin", "vernalta", "id-martin"):
        from clipper_pro.voice_studio_engine import generate_voicestudio_speech
        await generate_voicestudio_speech(text, character="martin", output_path=output_audio)

    elif voice_lower in ("reaper", "malaikat", "id-reaper"):
        from clipper_pro.voice_studio_engine import generate_voicestudio_speech
        await generate_voicestudio_speech(text, character="reaper", output_path=output_audio)

    elif voice_lower in ("tech_narrator", "narrator", "tech"):
        from clipper_pro.voice_studio_engine import generate_voicestudio_speech
        await generate_voicestudio_speech(text, character="tech_narrator", output_path=output_audio)

    else:
        communicate = edge_tts.Communicate(text, voice, rate=rate)
        await communicate.save(str(output_audio))


def create_video_from_script(
    script_text: str,
    title: str,
    voice: str = "tekotok"
) -> Path:
    """
    Takes a script text, generates voiceover, creates video footage,
    and returns the path to the video ready for clipping.
    """
    print(f"🎙️ Menghasilkan vokal suara AI untuk script: {title}...")
    audio_path = TEMP_DIR / "script_voice.mp3"
    
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        loop = None

    if loop and loop.is_running():
        import concurrent.futures
        with concurrent.futures.ThreadPoolExecutor() as pool:
            pool.submit(lambda: asyncio.run(synthesize_speech(script_text, audio_path, voice=voice))).result()
    else:
        asyncio.run(synthesize_speech(script_text, audio_path, voice=voice))

    # Dapatkan durasi
    cmd_dur = [
        "ffprobe", "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        str(audio_path)
    ]
    dur = float(subprocess.run(cmd_dur, capture_output=True, text=True, check=True).stdout.strip())

    clean_filename = re.sub(r'[\\/*?:"<>|]', "", title).strip()[:40].replace(" ", "_")
    output_video = INPUT_DIR / f"{clean_filename}.mp4"

    print(f"🎬 Merender video base visual untuk script (durasi: {dur:.1f} detik)...")
    cmd_ffmpeg = [
        "ffmpeg", "-y",
        "-f", "lavfi", "-i", "gradients=s=1080x1920:r=30:c0=0x07090E:c1=0x1A1429:x0=0:y0=0:x1=1080:y1=1920,vignette=PI/4",
        "-i", str(audio_path),
        "-t", str(dur),
        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac",
        "-shortest",
        str(output_video)
    ]
    subprocess.run(cmd_ffmpeg, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
    print(f"✅ Video dari script berhasil dibuat di: {output_video.name}")
    return output_video


def generate_explainer_script(topic: str, style: str = "tech_tiktok", duration_sec: int = 25) -> Dict:
    """Generate a ready-to-narrate Motion Explainer Pro title & script via 9router AI (with fallback)."""
    clean_topic = (topic or "").strip() or "Cara kerja AI di dunia modern"
    target_words = max(30, min(110, int(duration_sec * 2.4)))

    style_map = {
        "tech_tiktok": "Gaya TikTok Tech Indonesia yang kalem, modern, informatif, kalimat pendek-pendek yang enak didengar.",
        "edu_pro": "Gaya edukasi profesional yang runtut, padat daging, jelas, tanpa bertele-tele.",
        "viral_hormozi": "Gaya hook tajam ala Alex Hormozi: pancing rasa penasaran di 3 detik pertama, kasih insight nendang, tutup dengan CTA.",
        "tongkrongan": "Gaya santai anak tongkrongan (gua/lu, bro, gampang banget), tetap informatif tapi ngalir natural.",
    }
    style_desc = style_map.get(style, style_map["tech_tiktok"])

    nine_url = os.environ.get("NINE_ROUTER_URL", "https://api.groq.com/openai/v1")
    nine_key = os.environ.get("NINE_ROUTER_KEY", os.getenv("GROQ_API_KEY", ""))
    nine_model = os.environ.get("NINE_ROUTER_MODEL", "openai/gpt-oss-120b")
    if nine_model.startswith("groq/"):
        nine_model = nine_model[5:]

    system_prompt = (
        "Kamu adalah Penulis Naskah Video Short / TikTok Explainer Indonesia.\n"
        "Buat judul singkat dan naskah narasi voice-over dalam format JSON VALID saja (tanpa teks tambahan).\n"
        "ATURAN WAJIB:\n"
        "- Naskah HARUS langsung berupa kalimat lisan yang siap dibaca narator TTS (JANGAN tulis label 'Hook:', 'Narator:', emoji, atau markdown).\n"
        "- Struktur mengalir: Kalimat pembuka yang bikin penasaran -> 2-3 poin penjelasan inti yang mudah dicerna -> kalimat penutup.\n"
        f"- Panjang naskah sekitar {target_words} kata.\n"
        "Format JSON WAJIB:\n"
        "{\"title\": \"JUDUL SINGKAT KAPITAL (MAX 4 KATA)\", \"script\": \"Naskah narasi lengkap siap baca...\"}"
    )
    user_prompt = f"Topik: {clean_topic}\nGaya Narasi: {style_desc}"

    try:
        payload = {
            "model": nine_model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": 0.8,
            "max_tokens": 2400,
        }
        req = urllib.request.Request(
            f"{nine_url.rstrip('/')}/chat/completions",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Authorization": f"Bearer {nine_key}",
                "Content-Type": "application/json",
                "User-Agent": "OmniMotionStudio/1.0",
            },
        )
        with urllib.request.urlopen(req, timeout=25) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
        resp_obj, _ = json.JSONDecoder().raw_decode(raw.lstrip())
        content = resp_obj["choices"][0]["message"]["content"].strip()
        start_idx = content.find("{")
        if start_idx == -1:
            raise ValueError("JSON tidak ditemukan di respons AI")
        parsed, _ = json.JSONDecoder().raw_decode(content[start_idx:])
        title = re.sub(r'[\\/*?:"<>|]', "", str(parsed.get("title", clean_topic))).strip()[:36].upper() or "MOTION EXPLAINER"
        script = str(parsed.get("script", "")).strip()
        if script:
            return {"title": title, "script": script, "ai_powered": True, "model": nine_model}
    except Exception as exc:
        print(f"⚠️ [Explainer AI] 9router fallback ke template lokal: {exc}")

    fallback_preset = "tech_explainer" if style in ("tech_tiktok", "edu_pro") else ("hormozi" if style == "viral_hormozi" else "tekotok")
    fallback_res = generate_viral_script(clean_topic, style=fallback_preset)
    fallback_script = fallback_res.get("full_narration") or ""
    short_title = re.sub(r'[\\/*?:"<>|]', "", clean_topic).strip()[:32].upper() or "MOTION EXPLAINER"
    return {"title": short_title, "script": fallback_script, "ai_powered": False, "model": "template"}
