import cv2
import numpy as np
from typing import Tuple


def detect_burned_in_subtitles(video_path: str) -> Tuple[bool, str]:
    """
    Mendeteksi apakah video sumber sudah memiliki subtitle permanen (burned-in/hardcoded)
    di area bawah frame agar tidak terjadi double subtitle.

    Returns:
        (has_subtitles, detail_reason)
    """
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        return False, "Video tidak dapat dibuka untuk deteksi subtitle"

    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    if total <= 0 or h <= 0 or w <= 0:
        cap.release()
        return False, "Metadata frame video tidak valid"

    # Sample 8 frames evenly across 8%..92% of the clip
    idxs = np.linspace(int(total * 0.08), max(1, int(total * 0.92)), 8, dtype=int)
    y1, y2 = int(h * 0.66), int(h * 0.96)
    x1, x2 = int(w * 0.12), int(w * 0.88)

    k5 = np.ones((5, 5), np.uint8)
    min_ch = max(8, int(h * 0.016))
    max_ch = max(20, int(h * 0.14))

    masks = []
    letter_counts = []

    for idx in idxs:
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(idx))
        ok, frame = cap.read()
        if not ok or frame is None:
            continue

        roi = frame[y1:y2, x1:x2]
        hsv = cv2.cvtColor(roi, cv2.COLOR_BGR2HSV)
        hue, sat, val = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]

        # Bright white or yellow text pixels surrounded by dark outline/shadow
        bright = ((val >= 205) & ((sat <= 95) | ((hue >= 14) & (hue <= 40)))).astype(np.uint8)
        dark = (val <= 85).astype(np.uint8)
        outlined = bright & cv2.dilate(dark, k5)

        num_labels, _, stats, _ = cv2.connectedComponentsWithStats(outlined, connectivity=8)
        valid_chars = 0
        for i in range(1, num_labels):
            cw = stats[i, cv2.CC_STAT_WIDTH]
            ch = stats[i, cv2.CC_STAT_HEIGHT]
            area = stats[i, cv2.CC_STAT_AREA]
            if min_ch <= ch <= max_ch and 2 <= cw <= int(w * 0.20) and area >= 8:
                valid_chars += 1

        letter_counts.append(valid_chars)
        masks.append(cv2.resize(outlined, (160, 48)))

    cap.release()

    if len(masks) < 2:
        return False, "Terlalu sedikit frame terbaca"

    frames_with_text = sum(1 for c in letter_counts if c >= 6)
    diffs = [
        float(np.mean(np.abs(masks[i].astype(float) - masks[i - 1].astype(float))))
        for i in range(1, len(masks))
    ]
    avg_diff = float(np.mean(diffs)) if diffs else 0.0

    # Must appear in >=3 sampled frames AND change over time (not a static watermark)
    detected = frames_with_text >= 3 and avg_diff > 0.005
    reason = f"frames_with_text={frames_with_text}/8, avg_diff={avg_diff:.4f}"
    return detected, reason
