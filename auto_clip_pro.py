"""
CLI Entry Point for Podcast Clipper Pro
"""

import sys
import argparse
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
INPUT_DIR = BASE_DIR / "input"

from clipper_pro.pipeline import run_pipeline
from clipper_pro.presets import PRESETS


def main():
    parser = argparse.ArgumentParser(description="Podcast Clipper Pro AI")
    parser.add_argument("--preset", choices=list(PRESETS.keys()), default="hormozi", help="Visual preset style")
    parser.add_argument("--video", type=str, default=None, help="Path to video file")
    parser.add_argument("--duration", type=float, default=60.0, help="Max clip duration in seconds")
    args = parser.parse_args()

    if args.video:
        target_video = Path(args.video)
    else:
        # Check input directory
        video_files = list(INPUT_DIR.glob("*.mp4")) + list(INPUT_DIR.glob("*.mov")) + list(INPUT_DIR.glob("*.mkv"))
        if video_files:
            target_video = video_files[0]
        else:
            sample = INPUT_DIR / "sample_podcast.mp4"
            if not sample.exists():
                print("❌ Tidak menemukan video di input/. Silakan letakkan video Anda di folder input/ terlebih dahulu.")
                sys.exit(1)
            target_video = sample

    run_pipeline(
        video_path=target_video,
        preset_name=args.preset,
        max_duration=args.duration
    )


if __name__ == "__main__":
    main()
