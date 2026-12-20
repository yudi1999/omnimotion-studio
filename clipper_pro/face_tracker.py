"""
Smart Face Tracking & Auto-Crop Engine for Vertical 9:16 Re-framing
Uses OpenCV to track speakers and compute butter-smooth camera panning.
"""

import cv2
from pathlib import Path
from typing import List, Dict, Tuple, Optional


class FaceTracker:
    def __init__(self, sample_fps: float = 4.0, smoothing_alpha: float = 0.15):
        self.sample_fps = sample_fps
        self.smoothing_alpha = smoothing_alpha
        cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
        self.face_cascade = cv2.CascadeClassifier(cascade_path)

    def analyze_video(self, video_path: Path, max_duration: Optional[float] = None) -> Dict:
        cap = cv2.VideoCapture(str(video_path))
        if not cap.isOpened():
            raise ValueError(f"Could not open video file: {video_path}")

        video_fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        video_width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        video_height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        duration = total_frames / video_fps
        if max_duration:
            duration = min(duration, max_duration)

        frame_step = max(1, int(video_fps / self.sample_fps))
        track_points = []

        last_cx = 0.5  # default to middle
        last_cy = 0.45 # slightly upper third

        frame_idx = 0
        while cap.isOpened():
            ret, frame = cap.read()
            if not ret:
                break

            current_time = frame_idx / video_fps
            if max_duration and current_time > max_duration:
                break

            if frame_idx % frame_step == 0:
                gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
                # Resize for ultra-fast detection
                scale_factor = 0.5
                small = cv2.resize(gray, (0, 0), fx=scale_factor, fy=scale_factor)
                
                faces = self.face_cascade.detectMultiScale(
                    small,
                    scaleFactor=1.1,
                    minNeighbors=5,
                    minSize=(30, 30)
                )

                if len(faces) > 0:
                    # Pick largest face
                    faces = sorted(faces, key=lambda f: f[2] * f[3], reverse=True)
                    x, y, w, h = faces[0]
                    # Convert back to relative coords (0..1)
                    cx_raw = ((x + w / 2) / scale_factor) / video_width
                    cy_raw = ((y + h / 2) / scale_factor) / video_height

                    # Smooth with Exponential Moving Average (EMA)
                    smoothed_cx = (1 - self.smoothing_alpha) * last_cx + self.smoothing_alpha * cx_raw
                    smoothed_cy = (1 - self.smoothing_alpha) * last_cy + self.smoothing_alpha * cy_raw
                    last_cx, last_cy = smoothed_cx, smoothed_cy
                else:
                    # Slow drift back towards center if face lost
                    smoothed_cx = (1 - 0.05) * last_cx + 0.05 * 0.5
                    smoothed_cy = (1 - 0.05) * last_cy + 0.05 * 0.45
                    last_cx, last_cy = smoothed_cx, smoothed_cy

                track_points.append({
                    "time": round(current_time, 2),
                    "cx": round(smoothed_cx, 3),
                    "cy": round(smoothed_cy, 3)
                })

            frame_idx += 1

        cap.release()

        # Check if wide 16:9 format or vertical
        aspect_ratio = video_width / max(1, video_height)
        is_landscape = aspect_ratio > 1.2

        return {
            "video_width": video_width,
            "video_height": video_height,
            "aspect_ratio": round(aspect_ratio, 2),
            "is_landscape": is_landscape,
            "duration": round(duration, 2),
            "track_points": track_points
        }


def get_face_track(video_path: Path, max_duration: Optional[float] = None) -> Dict:
    tracker = FaceTracker()
    return tracker.analyze_video(video_path, max_duration)
