"""
Visual Presets for Podcast Video Clippers
Defines color schemes, typography, layout dimensions, and animation dynamics.
"""

from typing import Dict, Any

PRESETS: Dict[str, Dict[str, Any]] = {
    "renx_cinematic": {
        "name": "Renx / Clippo Cinematic (Widescreen 16:9 Letterbox & Clean White)",
        "font_family": "'Montserrat', 'Poppins', 'Inter', -apple-system, sans-serif",
        "font_size": 76,
        "active_color": "#FFFFFF",      # Crisp Pure White
        "highlight_color": "#FFFFFF",
        "inactive_color": "rgba(255, 255, 255, 0.85)",
        "outline_color": "transparent",
        "outline_width": 0,
        "scale_bounce": 1.08,
        "glow_color": "rgba(0, 0, 0, 0.95)",
        "layout_mode": "cinema_letterbox",
        "broll_overlay": True,
        "ambient_lofi": True,
    },
    "hormozi": {
        "name": "Alex Hormozi (Viral High-Retention)",
        "font_family": "'Impact', 'Arial Black', sans-serif",
        "font_size": 60,
        "active_color": "#FFE600",      # Electric Gold
        "highlight_color": "#00FF66",   # Neon Lime
        "inactive_color": "#FFFFFF",
        "outline_color": "#000000",
        "outline_width": 14,
        "scale_bounce": 1.25,
        "glow_color": "rgba(255, 230, 0, 0.9)",
        "badge_bg": "linear-gradient(90deg, #FF007A, #7928CA)",
        "badge_text": "✦ VIRAL PODCAST",
        "progress_gradient": "linear-gradient(90deg, #FF007A 0%, #7928CA 50%, #00DFD8 100%)",
        "progress_glow": "#00DFD8",
        "speaker_border": "2px solid rgba(255, 255, 255, 0.2)",
        "speaker_radius": 28,
        "speaker_shadow": "0 25px 60px rgba(0,0,0,0.85)"
    },
    "mrbeast": {
        "name": "MrBeast (Bright, Ultra-Punchy)",
        "font_family": "'Montserrat', 'Arial Black', sans-serif",
        "font_size": 62,
        "active_color": "#00F0FF",      # Cyber Cyan
        "highlight_color": "#FFE600",   # Punchy Yellow
        "inactive_color": "#FFFFFF",
        "outline_color": "#000000",
        "outline_width": 16,
        "scale_bounce": 1.30,
        "glow_color": "rgba(0, 240, 255, 0.95)",
        "badge_bg": "linear-gradient(90deg, #FFE600, #FF5B2E)",
        "badge_text": "🔥 MUST WATCH",
        "progress_gradient": "linear-gradient(90deg, #00F0FF 0%, #FFE600 100%)",
        "progress_glow": "#FFE600",
        "speaker_border": "3px solid #00F0FF",
        "speaker_radius": 32,
        "speaker_shadow": "0 30px 70px rgba(0, 240, 255, 0.3)"
    },
    "cyberpunk": {
        "name": "Cyberpunk Tech (AI & Futuristic)",
        "font_family": "'Chakra Petch', 'Consolas', monospace, sans-serif",
        "font_size": 56,
        "active_color": "#00FFEA",      # Neon Aqua
        "highlight_color": "#FF0055",   # Neon Pink
        "inactive_color": "#A0B0C0",
        "outline_color": "#050B14",
        "outline_width": 12,
        "scale_bounce": 1.18,
        "glow_color": "rgba(0, 255, 234, 0.85)",
        "badge_bg": "linear-gradient(90deg, #FF0055, #00FFEA)",
        "badge_text": "[ AI TECH STREAM ]",
        "progress_gradient": "linear-gradient(90deg, #FF0055 0%, #00FFEA 100%)",
        "progress_glow": "#00FFEA",
        "speaker_border": "2px solid #00FFEA",
        "speaker_radius": 16,
        "speaker_shadow": "0 20px 50px rgba(0, 255, 234, 0.35)"
    },
    "minimal_luxe": {
        "name": "Minimal Luxe (Deep Conversations)",
        "font_family": "'Georgia', 'Segoe UI', serif, sans-serif",
        "font_size": 52,
        "active_color": "#E5C07B",      # Warm Luxury Gold
        "highlight_color": "#FFFFFF",
        "inactive_color": "rgba(255, 255, 255, 0.75)",
        "outline_color": "#0A0A0A",
        "outline_width": 10,
        "scale_bounce": 1.12,
        "glow_color": "rgba(229, 192, 123, 0.6)",
        "badge_bg": "rgba(255, 255, 255, 0.12)",
        "badge_text": "DEEP TALK",
        "progress_gradient": "linear-gradient(90deg, #E5C07B 0%, #D4AF37 100%)",
        "progress_glow": "#E5C07B",
        "speaker_border": "1px solid rgba(229, 192, 123, 0.4)",
        "speaker_radius": 24,
        "speaker_shadow": "0 20px 45px rgba(0,0,0,0.9)"
    },
    "tekotok_cartoon": {
        "name": "Tekotok 2D Animasi (Beto On-Screen)",
        "font_family": "'Impact', 'Arial Black', sans-serif",
        "font_size": 64,
        "active_color": "#FFE600",      # Electric Yellow
        "highlight_color": "#FF2222",   # Angry Red
        "inactive_color": "#FFFFFF",
        "outline_color": "#000000",
        "outline_width": 16,
        "scale_bounce": 1.35,
        "glow_color": "rgba(255, 230, 0, 0.95)",
        "badge_bg": "linear-gradient(90deg, #F59E0B, #EF4444)",
        "badge_text": "⚡ LUX ANIMATION",
        "progress_gradient": "linear-gradient(90deg, #F59E0B 0%, #EF4444 100%)",
        "progress_glow": "#EF4444",
        "speaker_border": "3px solid #000000",
        "speaker_radius": 20,
        "speaker_shadow": "0 25px 60px rgba(0,0,0,0.85)"
    },
    "noir_documentary": {
        "name": "Noir Documentary (Cinematic Investigasi)",
        "font_family": "'Georgia', 'Times New Roman', serif",
        "font_size": 58,
        "active_color": "#FF3B3B",      # Crimson Red
        "highlight_color": "#FFFFFF",
        "inactive_color": "rgba(255, 255, 255, 0.78)",
        "outline_color": "#000000",
        "outline_width": 8,
        "scale_bounce": 1.10,
        "glow_color": "rgba(255, 59, 59, 0.75)",
        "badge_bg": "linear-gradient(90deg, #991B1B, #DC2626)",
        "badge_text": "🕵️ DARK CASE / STORY",
        "progress_gradient": "linear-gradient(90deg, #DC2626 0%, #F59E0B 100%)",
        "progress_glow": "#DC2626",
        "speaker_border": "2px solid rgba(220, 38, 38, 0.45)",
        "speaker_radius": 18,
        "speaker_shadow": "0 25px 60px rgba(0,0,0,0.95)",
        "layout_mode": "cinema_letterbox",
        "broll_overlay": True,
        "ambient_lofi": True,
    },
    "neon_gaming": {
        "name": "Neon Gaming / Hype (Hyper Energy)",
        "font_family": "'Montserrat', 'Arial Black', sans-serif",
        "font_size": 62,
        "active_color": "#39FF14",      # Neon Acid Green
        "highlight_color": "#A855F7",   # Electric Purple
        "inactive_color": "#FFFFFF",
        "outline_color": "#090414",
        "outline_width": 15,
        "scale_bounce": 1.28,
        "glow_color": "rgba(57, 255, 20, 0.9)",
        "badge_bg": "linear-gradient(90deg, #7C3AED, #10B981)",
        "badge_text": "🎮 HYPER HYPE",
        "progress_gradient": "linear-gradient(90deg, #A855F7 0%, #39FF14 100%)",
        "progress_glow": "#39FF14",
        "speaker_border": "3px solid #39FF14",
        "speaker_radius": 24,
        "speaker_shadow": "0 25px 65px rgba(57, 255, 20, 0.35)"
    },
    "breaking_news": {
        "name": "Breaking Viral (Red Alert News)",
        "font_family": "'Impact', 'Arial Black', sans-serif",
        "font_size": 60,
        "active_color": "#FF2A2A",      # Urgent Red
        "highlight_color": "#FFE600",   # Alert Yellow
        "inactive_color": "#FFFFFF",
        "outline_color": "#000000",
        "outline_width": 16,
        "scale_bounce": 1.22,
        "glow_color": "rgba(255, 42, 42, 0.95)",
        "badge_bg": "linear-gradient(90deg, #DC2626, #991B1B)",
        "badge_text": "🚨 BREAKING VIRAL",
        "progress_gradient": "linear-gradient(90deg, #FF2A2A 0%, #FFE600 100%)",
        "progress_glow": "#FF2A2A",
        "speaker_border": "3px solid #FF2A2A",
        "speaker_radius": 14,
        "speaker_shadow": "0 25px 60px rgba(255, 42, 42, 0.35)"
    },
    "retro_vhs": {
        "name": "Retro VHS 90s (Vaporwave Glow)",
        "font_family": "'Trebuchet MS', 'Segoe UI', sans-serif",
        "font_size": 56,
        "active_color": "#FFB800",      # Warm VHS Amber
        "highlight_color": "#FF4ECD",   # Vaporwave Pink
        "inactive_color": "#F8FAFC",
        "outline_color": "#1E0B2E",
        "outline_width": 12,
        "scale_bounce": 1.16,
        "glow_color": "rgba(255, 78, 205, 0.85)",
        "badge_bg": "linear-gradient(90deg, #FF4ECD, #FFB800)",
        "badge_text": "📼 RETRO 90s TAPE",
        "progress_gradient": "linear-gradient(90deg, #FF4ECD 0%, #FFB800 100%)",
        "progress_glow": "#FF4ECD",
        "speaker_border": "2px solid rgba(255, 184, 0, 0.6)",
        "speaker_radius": 18,
        "speaker_shadow": "0 20px 55px rgba(255, 78, 205, 0.3)"
    },
    "split_screen": {
        "name": "Split-Screen 2 Pembicara (Podcast Atas-Bawah)",
        "font_family": "'Poppins', 'Inter', 'Segoe UI', sans-serif",
        "font_size": 48,
        "active_color": "#00DFD8",      # Crisp Teal
        "highlight_color": "#FFE600",
        "inactive_color": "#F1F5F9",
        "outline_color": "#000000",
        "outline_width": 8,
        "scale_bounce": 1.12,
        "glow_color": "rgba(0, 223, 216, 0.7)",
        "badge_bg": "linear-gradient(90deg, #00DFD8, #7928CA)",
        "badge_text": "🎙️ 2-SPEAKER PODCAST",
        "progress_gradient": "linear-gradient(90deg, #00DFD8 0%, #FF007A 100%)",
        "progress_glow": "#00DFD8",
        "speaker_border": "2px solid rgba(0, 223, 216, 0.45)",
        "speaker_radius": 0,
        "speaker_shadow": "none",
        "layout_mode": "split_screen"
    },
    "motion_explainer": {
        "name": "Motion Explainer Pro (TikTok Tech Vector)",
        "font_family": "'Inter', 'Poppins', 'Segoe UI', sans-serif",
        "font_size": 48,
        "active_color": "#38BDF8",
        "highlight_color": "#34D399",
        "inactive_color": "#F8FAFC",
        "outline_color": "transparent",
        "outline_width": 0,
        "scale_bounce": 1.05,
        "glow_color": "rgba(56, 189, 248, 0.6)",
        "badge_bg": "rgba(255,255,255,0.08)",
        "badge_text": "01/05 • INTRO",
        "progress_gradient": "linear-gradient(90deg, #38BDF8 0%, #34D399 100%)",
        "progress_glow": "#38BDF8",
        "speaker_border": "none",
        "speaker_radius": 0,
        "speaker_shadow": "none",
        "layout_mode": "motion_explainer"
    }
}


def get_preset(name: str = "hormozi") -> Dict[str, Any]:
    return PRESETS.get(name.lower(), PRESETS["hormozi"])
