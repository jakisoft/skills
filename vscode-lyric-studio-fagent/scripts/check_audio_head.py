#!/usr/bin/env python3
"""Level profile for a prepared edit.wav — catches a silent head or tail before authoring.

Usage:
  python3 scripts/check_audio_head.py [assets/edit.wav] [--bin 2] [--silent -40]

Prints the per-bin level in dB (ffmpeg decodes to 16 kHz mono f32le, so no extra
python deps are needed beyond the standard library) and exits 1 when the head is
silent for longer than one bin: that is a mis-ordered concat, not a quiet master.
A first transcribed word landing inside a silent bin is a Whisper hallucination.
"""
import argparse
import array
import math
import subprocess
import sys


def decode(path, sr=16000):
    proc = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(sr), "-f", "f32le", "pipe:1"],
        capture_output=True,
    )
    if proc.returncode != 0:
        sys.exit(f"ffmpeg could not read {path}: {proc.stderr.decode(errors='ignore').strip()[:300]}")
    samples = array.array("f")
    samples.frombytes(proc.stdout)
    return samples, sr


def rms_db(chunk):
    if not chunk:
        return -180.0
    total = 0.0
    for v in chunk:
        total += v * v
    rms = math.sqrt(total / len(chunk))
    return 20.0 * math.log10(rms + 1e-9)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("audio", nargs="?", default="assets/edit.wav")
    ap.add_argument("--bin", type=float, default=2.0, help="bin width in seconds")
    ap.add_argument("--silent", type=float, default=-40.0, help="dB floor treated as silence")
    args = ap.parse_args()

    samples, sr = decode(args.audio)
    span = max(1, int(args.bin * sr))
    total = len(samples) / sr

    bins, audible = [], []
    start = 0
    while start < len(samples):
        db = rms_db(samples[start:start + span])
        t = start / sr
        bins.append((t, db))
        if db > args.silent:
            audible.append(t)
        start += span

    print(f"{args.audio}  —  {total:.2f}s, {args.bin:g}s bins, silence floor {args.silent:g} dB")
    for t, db in bins:
        bar = "#" * max(0, int((min(db, 0.0) + 60) / 2))
        print(f"{t:6.1f}-{t + args.bin:6.1f}s  {db:7.1f} dB  {bar}")

    if not audible:
        sys.exit("FAIL: the whole file is silent")

    head, tail = audible[0], total - (audible[-1] + args.bin)
    print(f"\nfirst audible bin: {head:.1f}s   last audible bin: {audible[-1]:.1f}s   tail silence: {max(0.0, tail):.1f}s")

    status = 0
    if head > args.bin:
        print("FAIL: silent head — the song input is not first in the concat; "
              "swap the inputs so music is [0:a] and the pad/tail is [1:a]")
        status = 1
    else:
        print("OK: audio starts at the head — author timings against these bins")
    if tail < 1.0:
        print("WARN: no silence tail — the outro beats have no room; pad the audio before extract_audio_beats.mjs")
    sys.exit(status)


if __name__ == "__main__":
    main()
