import sys
import argparse
from pathlib import Path

def main():
    parser = argparse.ArgumentParser(description="F5-TTS Voice Cloning Worker")
    parser.add_argument("--character", type=str, default="tekotok")
    parser.add_argument("--text", type=str, required=True)
    parser.add_argument("--output", type=str, required=True)
    args = parser.parse_args()

    import soundfile as sf
    import torch
    import torchaudio

    def sf_load(filepath, *args, **kwargs):
        data, samplerate = sf.read(filepath, dtype='float32')
        tensor = torch.from_numpy(data)
        if tensor.ndim == 1:
            tensor = tensor.unsqueeze(0)
        elif tensor.ndim == 2:
            tensor = tensor.t()
        return tensor, samplerate

    torchaudio.load = sf_load
    from f5_tts.api import F5TTS

    base_dir = Path(__file__).resolve().parent.parent
    audio_dir = base_dir / "public" / "audio_anim"
    out_file = audio_dir / args.output

    char_lower = str(args.character).lower()
    if "martin" in char_lower or "vernalta" in char_lower:
        ref_file = audio_dir / "real_martin_panic.wav"
        ref_text = "Eh eh tubang! Ah aduh itu apa itu kan"
    elif "reaper" in char_lower or "maut" in char_lower:
        ref_file = audio_dir / "real_reaper_shout.wav"
        ref_text = "Martin! Kenapa kau cabut nyawa dia?!"
    else:
        ref_file = audio_dir / "tekotok_ref.wav"
        ref_text = "Pasti lu udah ngambil penonton gua, ngambil content creator gua, ngambil business gua!"

    f5 = F5TTS(device="cpu")
    f5.infer(
        ref_file=str(ref_file),
        ref_text=ref_text,
        gen_text=args.text,
        file_wave=str(out_file),
        nfe_step=8
    )
    print(f"DONE:{out_file.name}")

if __name__ == "__main__":
    main()
