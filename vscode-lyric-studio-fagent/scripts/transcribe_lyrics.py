#!/usr/bin/env python3
# Word-level lyric timestamps for choreography (faster-whisper).
# Usage:
#   python3 scripts/transcribe_lyrics.py assets/edit.wav [medium|small|base] [--prompt "official lyrics..."] [--json assets/word_timings.json]
# Tip: Always pass the official LRCLIB lyrics via --prompt so Whisper aligns the EXACT sung words
#      instead of mishearing words under heavy instrumentals!
import argparse
import json
import sys
import subprocess
import numpy as np
from faster_whisper import WhisperModel


def ffmpeg_decode_f32(path, sr=16000):
    # Decode through system ffmpeg instead of faster-whisper's built-in
    # decode_audio: PyAV >= 19 removed the `metadata_errors` kwarg that
    # faster-whisper still passes, and PyAV < 15 ships no cp312 wheel.
    out = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(sr),
         "-f", "f32le", "pipe:1"],
        capture_output=True, check=True).stdout
    return np.frombuffer(out, dtype=np.float32)

parser = argparse.ArgumentParser(description="Word-level lyric alignment via faster-whisper")
parser.add_argument("audio", help="Path to edit.wav")
parser.add_argument("model", nargs="?", default="medium", help="Whisper model (default: medium; fallback: small)")
parser.add_argument("--prompt", default="", help="Official LRCLIB lyrics text to guide exact word alignment")
parser.add_argument("--lang", default=None, help="Optional ISO language code (e.g. en, id)")
parser.add_argument("--json", dest="json_out", default="", help="Optional path to save structured word_timings.json")
args = parser.parse_args()

m = WhisperModel(args.model, device="cpu", compute_type="int8")
opts = dict(word_timestamps=True, vad_filter=False, beam_size=5)
if args.prompt.strip():
    opts["initial_prompt"] = args.prompt.strip()
if args.lang:
    opts["language"] = args.lang

segs, info = m.transcribe(ffmpeg_decode_f32(args.audio), **opts)
print("lang", info.language, info.language_probability)

all_words = []
for s in segs:
    print(f"[{s.start:6.2f}-{s.end:6.2f}] {s.text}")
    parts = []
    for idx, w in enumerate(s.words):
        word = w.word.strip()
        t0, t1 = float(w.start), float(w.end)
        # Clamp Whisper's well-known silence smear on 1-3 char segment-opening words (e.g. "I@3.02-3.90")
        clamped = False
        if idx == 0 and len(word) <= 3 and (t1 - t0) > 0.50:
            t0 = round(max(t0, t1 - 0.35), 2)
            clamped = True
        flag = "*" if clamped else ""
        parts.append(f"{word}@{t0:.2f}-{t1:.2f}{flag}")
        all_words.append({"word": word, "t0": round(t0, 2), "t1": round(t1, 2), "clamped": clamped})
    print("   ", " ".join(parts))

if args.json_out:
    with open(args.json_out, "w", encoding="utf-8") as f:
        json.dump({"language": info.language, "words": all_words}, f, indent=2, ensure_ascii=False)
    print(f"Saved {len(all_words)} word timings -> {args.json_out}")
