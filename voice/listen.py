"""Transcribes recordings with faster-whisper and times every word.

usage: python listen.py job.json
job: {"model": folder, "files": [wav, ...]}
Writes <name>.heard.json beside each recording.
"""
import json
import os
import sys
from pathlib import Path

os.environ.update(HF_HUB_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1")

from faster_whisper import WhisperModel  # noqa: E402


def main() -> None:
    job = json.loads(Path(sys.argv[1]).read_text("utf8"))
    model = WhisperModel(job["model"], device="cpu", compute_type="int8", cpu_threads=max(1, (os.cpu_count() or 2) // 2))
    # Write "minus forty", not "-40", so each spoken word gets its own time.
    vocabulary = model.hf_tokenizer.get_vocab()
    digits = [i for token, i in vocabulary.items() if any(c.isdigit() for c in token) and not token.startswith("<|")]
    for file in job["files"]:
        # The script is deliberately not given as a hint: this is a check.
        segments, _ = model.transcribe(
            file, language="en", beam_size=5, word_timestamps=True, condition_on_previous_text=False,
            temperature=0.0, suppress_tokens=[-1, *digits],
        )
        words = [
            {"text": w.word.strip(), "start": round(float(w.start), 3), "end": round(float(w.end), 3), "probability": round(float(w.probability), 3)}
            for s in segments for w in s.words
        ]
        Path(file).with_suffix(".heard.json").write_text(json.dumps(words), "utf8")


if __name__ == "__main__":
    main()
