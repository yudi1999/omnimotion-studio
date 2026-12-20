"""
Context-Aware Emoji & Keyword Highlighting Annotator
Automatically attaches high-converting viral emojis and visual emphasis to podcast keywords.
Supports Indonesian & English vocabulary.
"""

from typing import List, Dict, Optional

# Emoji trigger keywords dictionary
KEYWORD_EMOJI_MAP = {
    # Money / Business / Wealth
    ("uang", "duit", "cuan", "omzet", "profit", "bisnis", "modal", "kaya", "investasi", 
     "saham", "crypto", "gaji", "jutawan", "miliaran", "money", "cash", "wealth", "rich", 
     "million", "billion", "profit", "revenue", "dollar"): "💰",
    
    # Fire / Energy / Viral
    ("api", "semangat", "gila", "gokil", "keren", "mantap", "parah", "viral", "trending", 
     "pecah", "meledak", "hype", "fire", "crazy", "insane", "wild", "energy"): "🔥",
    
    # Success / Win / Trophy
    ("sukses", "juara", "menang", "berhasil", "top", "terbaik", "pemenang", "hebat", 
     "unggul", "prestasi", "success", "win", "winner", "victory", "champion", "trophy"): "🏆",
     
    # Growth / Fast / Rocket
    ("roket", "naik", "tumbuh", "cepat", "melejit", "loncat", "scale", "growth", 
     "fast", "speed", "rocket", "boost", "surge"): "🚀",
     
    # Mindset / Ideas / Brain
    ("otak", "pikir", "mindset", "ide", "gagasan", "ilmu", "belajar", "tahu", "cerdas", 
     "pintar", "wawasan", "brain", "think", "thought", "mind", "idea", "intellect"): "🧠",
     
    # Secret / Key
    ("kunci", "rahasia", "rahasianya", "trik", "tips", "bocoran", "key", "secret", "hack", "unlock"): "🔑",
    
    # Warning / Danger / Stop
    ("bahaya", "salah", "rugi", "awas", "jangan", "stop", "berhenti", "gagal", "hancur", 
     "risiko", "danger", "warning", "stop", "mistake", "fail", "failure", "risk"): "⚠️",
     
    # Target / Goal / Bullseye
    ("target", "tujuan", "fokus", "arah", "visi", "misi", "goal", "focus", "aim", "target"): "🎯",
    
    # Time / Speed / Watch
    ("waktu", "jam", "hari", "tahun", "tunggu", "detik", "cepat", "sekarang", 
     "time", "now", "clock", "hour", "day", "wait"): "⏱️",
     
    # Heart / Passion / Love
    ("cinta", "suka", "senang", "passion", "hati", "tulus", "peduli", "love", "heart", "care"): "❤️",

    # Podcast / Voice / Talk
    ("podcast", "bicara", "ngomong", "cerita", "suara", "obrolan", "talk", "speak", "voice", "chat"): "🎙️",
}


def annotate_words_with_emojis(words: List[Dict]) -> List[Dict]:
    """
    Scans word list and attaches emojis and emphasis colors to trigger words.
    """
    annotated = []
    for w in words:
        raw_text = w["text"].strip().lower()
        # Clean punctuation
        clean_text = "".join(c for c in raw_text if c.isalnum())

        matched_emoji = None
        is_highlight = False

        for triggers, emoji in KEYWORD_EMOJI_MAP.items():
            if clean_text in triggers:
                matched_emoji = emoji
                is_highlight = True
                break

        annotated.append({
            "text": w["text"].upper(),
            "start": w["start"],
            "end": w["end"],
            "emoji": matched_emoji,
            "is_highlight": is_highlight
        })

    return annotated
