"""
Audio Waveform & Reactivity Analyzer
Calculates frame-by-frame RMS volume and frequency bands for audio-reactive motion visualizers.
"""

import numpy as np
from pathlib import Path
from scipy.io import wavfile
from typing import Dict, List


class AudioAnalyzer:
    def __init__(self, fps: int = 30):
        self.fps = fps

    def analyze_wav(self, wav_path: Path, max_duration: float = 60.0) -> Dict:
        sample_rate, data = wavfile.read(str(wav_path))

        # Convert to mono if stereo
        if len(data.shape) > 1:
            data = data.mean(axis=1)

        # Normalize to float between -1.0 and 1.0
        if data.dtype == np.int16:
            data = data.astype(np.float32) / 32768.0
        elif data.dtype == np.int32:
            data = data.astype(np.float32) / 2147483648.0

        total_samples = len(data)
        duration = total_samples / sample_rate
        if max_duration:
            try:
                max_dur_val = float(max_duration)
                duration = min(duration, max_dur_val)
                data = data[:int(duration * sample_rate)]
            except (ValueError, TypeError):
                pass

        samples_per_frame = int(sample_rate / self.fps)
        num_frames = int(len(data) / samples_per_frame)

        waveform_envelope = []
        silence_threshold = 0.03
        silent_segments = []
        current_silent_start = None

        for i in range(num_frames):
            frame_chunk = data[i * samples_per_frame : (i + 1) * samples_per_frame]
            # RMS amplitude
            rms = np.sqrt(np.mean(frame_chunk ** 2)) if len(frame_chunk) > 0 else 0.0
            norm_val = min(1.0, float(rms * 4.5)) # boosted for visual reactivity
            waveform_envelope.append(round(norm_val, 3))

            t = i / self.fps
            if norm_val < silence_threshold:
                if current_silent_start is None:
                    current_silent_start = t
            else:
                if current_silent_start is not None:
                    silence_dur = t - current_silent_start
                    if silence_dur >= 0.4:
                        silent_segments.append({
                            "start": round(current_silent_start, 2),
                            "end": round(t, 2),
                            "duration": round(silence_dur, 2)
                        })
                    current_silent_start = None

        return {
            "fps": self.fps,
            "duration": round(duration, 2),
            "num_frames": num_frames,
            "waveform": waveform_envelope,
            "silent_segments": silent_segments
        }


def analyze_audio(wav_path: Path, max_duration: float = 60.0, fps: int = 30) -> Dict:
    analyzer = AudioAnalyzer(fps=fps)
    return analyzer.analyze_wav(wav_path, max_duration=max_duration)
