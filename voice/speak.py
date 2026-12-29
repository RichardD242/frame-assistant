"""Speaks lines with Chatterbox Nano, using the official implementation.

usage: python speak.py job.json
job: {"model": folder, "lines": [{"text", "out", "temperature", "topP", "seed"}]}
Each line becomes a 24 kHz WAV file with a JSON note of how it was made.
"""
import contextlib
import functools
import io
import json
import os
import sys
import time
from pathlib import Path

# Speech is made on this computer or not at all.
os.environ.update(HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1")

import soundfile  # noqa: E402
import torch  # noqa: E402
from chatterbox.tts_turbo import ChatterboxTurboTTS  # noqa: E402


# Speech tokens per second of audio.
TOKEN_RATE = 25


def longest(text: str) -> int:
    """Twice as long as the text should take, so a take that gets stuck ends early."""
    return int(TOKEN_RATE * (2 + len(text) / 8))


def main() -> None:
    job = json.loads(Path(sys.argv[1]).read_text("utf8"))
    # One thread per real core: the extra logical ones only compete.
    torch.set_num_threads(max(1, (os.cpu_count() or 2) // 2))
    started = time.time()
    model = ChatterboxTurboTTS.from_local(job["model"], "cpu", nano=True)
    assert model.conds is not None, "the built-in voice (conds.pt) is missing"
    infer = model.t3.inference_turbo
    print(f"model loaded in {time.time() - started:.0f}s", flush=True)

    for line in job["lines"]:
        started = time.time()
        torch.manual_seed(line["seed"])
        model.t3.inference_turbo = functools.partial(infer, max_gen_len=longest(line["text"]))
        # The library prints its progress to stdout.
        with torch.inference_mode(), contextlib.redirect_stdout(io.StringIO()):
            wav = model.generate(line["text"], temperature=line["temperature"], top_p=line["topP"])
        samples = wav.squeeze(0).numpy()
        mark = float(model.watermarker.get_watermark(samples, sample_rate=model.sr).mean())
        soundfile.write(line["out"], samples, model.sr, subtype="PCM_16")
        note = {
            **line,
            "engine": f"Chatterbox {model.model_label}",
            "audioSeconds": round(len(samples) / model.sr, 3),
            "workSeconds": round(time.time() - started, 1),
            "watermark": round(mark, 3),
        }
        Path(line["out"]).with_suffix(".made.json").write_text(json.dumps(note), "utf8")
        print(f"{note['audioSeconds']}s of speech in {note['workSeconds']}s", flush=True)


if __name__ == "__main__":
    main()
