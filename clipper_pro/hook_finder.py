"""
AI Hook & Viral Segment Finder
Scans long podcast transcripts to score and extract the top viral 30-60 second segments
with clean sentence-snapped boundaries and punchy Indonesian/English hook titles.
"""

import re
from typing import List, Dict


VIRAL_KEYWORDS = {
    # Uang, bisnis, karier
    "UANG", "DUIT", "CUAN", "BISNIS", "PROFIT", "KAYA", "MISKIN", "SEDERHANA",
    "SUKSES", "JUARA", "MENANG", "RAHASIA", "KUNCI", "TIPS", "MODAL", "INVESTASI",
    "GAJI", "KERJA", "KARIR", "MILIK", "MILIAR", "JUTA", "RUPIAH", "HARGA",
    # Emosi & retensi tinggi
    "GILA", "KEREN", "MANTAP", "VIRAL", "PARAH", "MELEDAK", "SHOCK", "KAGET",
    "JANGAN", "BAHAYA", "SALAH", "STOP", "GAGAL", "HANCUR", "TAKUT", "SEDIH",
    "MARAH", "KESAL", "NYESEL", "MENYESAL", "PENYESALAN", "BERSYUKUR",
    # Pola pikir & cerita hidup
    "MINDSET", "OTAK", "PIKIR", "BELAJAR", "TAHU", "PAHAM", "SADAR", "HIDUP",
    "KELUARGA", "ORANG", "TUA", "IBU", "BAPAK", "AYAH", "ANAK", "MASA",
    # Hook / pertanyaan / kontras
    "KENAPA", "MENGAPA", "BAGAIMANA", "GIMANA", "PERNAH", "TERNYATA",
    "SEBENARNYA", "PADAHAL", "JUJUR", "SERIUS", "BENERAN", "FAKTA", "BUKTI",
    "MONEY", "RICH", "POOR", "SUCCESS", "SECRET", "NEVER", "ALWAYS", "WHY",
}

FILLER_PREFIXES = (".", ",", "!", "?", "-", "—", ":", ";", "\"", "'")


def _clean_phrase(tokens: List[str], max_chars: int = 52) -> str:
    cleaned = []
    for tok in tokens:
        t = tok.strip()
        if not t or all(ch in ".,!?-—:;\"'" for ch in t):
            continue
        t = t.lstrip(".,!?-—:;\"'")
        if t:
            cleaned.append(t)
    if not cleaned:
        return "MOMEN VIRAL PODCAST"
    phrase = " ".join(cleaned)
    if len(phrase) <= max_chars:
        return phrase.upper()
    cut = phrase[:max_chars].rsplit(" ", 1)[0]
    return (cut or phrase[:max_chars]).upper()


def _is_sentence_boundary(prev_word: Dict, curr_word: Dict) -> bool:
    prev_txt = prev_word["text"].strip()
    if prev_txt.endswith((".", "?", "!")):
        return True
    if curr_word["start"] - prev_word["end"] >= 0.45:
        return True
    return False


def _snap_start_index(words: List[Dict], approx_idx: int, search_radius: int = 18) -> int:
    lo = max(0, approx_idx - search_radius)
    hi = min(len(words) - 1, approx_idx + search_radius)
    best_idx = approx_idx
    best_dist = 9999
    for i in range(max(1, lo), hi + 1):
        if _is_sentence_boundary(words[i - 1], words[i]):
            dist = abs(i - approx_idx)
            if dist < best_dist:
                best_dist = dist
                best_idx = i
    return best_idx


def _snap_end_index(words: List[Dict], start_idx: int, min_dur: float, target_dur: float, max_dur: float) -> int:
    start_t = words[start_idx]["start"]
    best_idx = start_idx
    for i in range(start_idx + 1, len(words)):
        dur = words[i]["end"] - start_t
        if dur > max_dur:
            break
        best_idx = i
        if dur >= target_dur - 8.0 and _is_sentence_boundary(words[i - 1], words[i]):
            return i
        if dur >= target_dur:
            return i
    return best_idx


def _extract_best_hook_title(win_words: List[Dict]) -> str:
    """Pick the punchiest sentence/clause inside the first ~18s of the clip."""
    # Split win_words into sentences/clauses
    clauses: List[List[Dict]] = []
    cur: List[Dict] = []
    for i, w in enumerate(win_words):
        cur.append(w)
        is_end = w["text"].strip().endswith((".", "?", "!"))
        if not is_end and i + 1 < len(win_words) and (win_words[i + 1]["start"] - w["end"]) >= 0.5:
            is_end = True
        if is_end and len(cur) >= 3:
            clauses.append(cur)
            cur = []
    if cur:
        clauses.append(cur)

    # Prefer clauses near the beginning (first 3 clauses) that have viral keywords or questions
    best_clause = win_words[:8]
    best_score = -1.0
    for idx, cl in enumerate(clauses[:5]):
        if len(cl) < 4:
            continue
        hits = sum(1 for w in cl if any(k in w["text"] for k in VIRAL_KEYWORDS))
        has_q = any("?" in w["text"] for w in cl)
        pos_bonus = max(0.0, 2.0 - idx * 0.4)
        sc = hits * 3.0 + (2.5 if has_q else 0.0) + pos_bonus
        if sc > best_score:
            best_score = sc
            best_clause = cl

    return _clean_phrase([w["text"] for w in best_clause[:9]], max_chars=52)


def find_top_clips(
    words: List[Dict],
    target_duration: float = 45.0,
    min_duration: float = 25.0,
    max_duration: float = 60.0,
    top_k: int = 5
) -> List[Dict]:
    if not words:
        return []

    start_time = words[0]["start"]
    end_time = words[-1]["end"]
    total_duration = end_time - start_time

    # If the video is already short (< 65s), return it directly as the primary clip
    if total_duration <= max_duration:
        return [{
            "start": round(start_time, 2),
            "end": round(end_time, 2),
            "duration": round(total_duration, 2),
            "score": 100.0,
            "title": _extract_best_hook_title(words),
            "words": words
        }]

    # Sliding window search stepped by 5s, snapped to clean sentence boundaries
    window_step = 5.0
    candidates = []
    seen_starts = set()

    t = start_time
    w_ptr = 0
    while t + min_duration <= end_time:
        while w_ptr < len(words) and words[w_ptr]["start"] < t:
            w_ptr += 1
        if w_ptr >= len(words):
            break

        s_idx = _snap_start_index(words, w_ptr)
        if s_idx in seen_starts:
            t += window_step
            continue
        seen_starts.add(s_idx)

        e_idx = _snap_end_index(words, s_idx, min_duration, target_duration, max_duration)
        win_words = words[s_idx:e_idx + 1]
        win_start = win_words[0]["start"]
        win_end = win_words[-1]["end"]
        dur = win_end - win_start

        if dur >= min_duration and len(win_words) >= 18:
            # 1. Speech Density Score (max 38)
            wps = len(win_words) / max(1.0, dur)
            density_score = min(38.0, wps * 12.5)

            # 2. Keyword Energy & Diversity Score (max 36)
            matched_keys = set()
            keyword_hits = 0
            for w in win_words:
                for k in VIRAL_KEYWORDS:
                    if k in w["text"]:
                        keyword_hits += 1
                        matched_keys.add(k)
            keyword_score = min(36.0, keyword_hits * 4.5 + len(matched_keys) * 2.5)

            # 3. Question / Hook Opening Score (max 16)
            first_15 = win_words[:25]
            q_marks = sum(1 for w in win_words if "?" in w["text"] or "!" in w["text"])
            opening_hook = sum(1 for w in first_15 if any(k in w["text"] for k in VIRAL_KEYWORDS))
            hook_score = min(16.0, q_marks * 4.0 + opening_hook * 3.0)

            # 4. Dead-Air Silence Penalty
            long_pauses = sum(
                1 for i in range(len(win_words) - 1)
                if (win_words[i + 1]["start"] - win_words[i]["end"]) > 1.3
            )
            pause_penalty = long_pauses * 5.0

            total_score = max(10.0, min(99.5, density_score + keyword_score + hook_score - pause_penalty))

            candidates.append({
                "start": round(win_start, 2),
                "end": round(win_end, 2),
                "duration": round(dur, 2),
                "score": round(total_score, 1),
                "title": _extract_best_hook_title(win_words),
                "words": win_words
            })

        t += window_step

    # Sort by score descending and ensure >= 12s separation between selected clips
    candidates.sort(key=lambda c: c["score"], reverse=True)
    selected = []
    min_gap = 12.0
    for cand in candidates:
        overlap = any(
            not (cand["end"] + min_gap <= s["start"] or cand["start"] >= s["end"] + min_gap)
            for s in selected
        )
        if not overlap:
            selected.append(cand)
        if len(selected) >= top_k:
            break

    # If strict min_gap yielded fewer than top_k, relax gap to 0
    if len(selected) < top_k:
        for cand in candidates:
            if cand in selected:
                continue
            overlap = any(
                not (cand["end"] <= s["start"] or cand["start"] >= s["end"])
                for s in selected
            )
            if not overlap:
                selected.append(cand)
            if len(selected) >= top_k:
                break

    return selected or [{
        "start": 0.0,
        "end": min(total_duration, 45.0),
        "duration": min(total_duration, 45.0),
        "score": 50.0,
        "title": "PODCAST HIGHLIGHT",
        "words": words[:60]
    }]
