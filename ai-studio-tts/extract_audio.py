"""Konversi audio dari respons AI Studio menjadi file WAV.

Server mengembalikan potongan PCM mentah:

    ["audio/l16; rate=24000; channels=1", "<base64 PCM 16-bit>", ...]

`audio/l16` tidak punya header, sehingga pemutar di halaman AI Studio gagal
membacanya (durasi terlihat ~0.03 detik). Modul ini menggabungkan potongan
tersebut dan membungkusnya menjadi WAV yang valid.

Bisa dipakai sebagai modul (parse_body) maupun CLI:

    python extract_audio.py respons.json out/hasil.wav
"""
from __future__ import annotations

import base64
import re
import struct
import sys
from pathlib import Path

DEFAULT_RATE = 24000
AUDIO_HEADER_RE = re.compile(r'"(audio/l16[^"]*)"')
B64_CHUNK_RE = re.compile(r'"([A-Za-z0-9+/=]{1000,})"')


def pcm_to_wav(pcm: bytes, rate: int = DEFAULT_RATE, channels: int = 1, bits: int = 16) -> bytes:
    """Bungkus PCM mentah menjadi WAV (RIFF)."""
    block = channels * bits // 8
    header = b"RIFF" + struct.pack("<I", 36 + len(pcm)) + b"WAVE"
    header += b"fmt " + struct.pack("<IHHIIHH", 16, 1, channels, rate,
                                    rate * block, block, bits)
    header += b"data" + struct.pack("<I", len(pcm))
    return header + pcm


def parse_body(text: str) -> tuple[bytes, str] | None:
    """Cari audio di body respons; kembalikan (wav_bytes, mime) atau None."""
    m = AUDIO_HEADER_RE.search(text)
    if not m:
        return None
    mime = m.group(1)
    rate = int(re.search(r"rate=(\d+)", mime).group(1)) if "rate=" in mime else DEFAULT_RATE
    chans = int(re.search(r"channels=(\d+)", mime).group(1)) if "channels=" in mime else 1

    chunks = B64_CHUNK_RE.findall(text[m.end():])
    if not chunks:
        return None
    pcm = b"".join(base64.b64decode(c) for c in chunks)
    return pcm_to_wav(pcm, rate=rate, channels=chans), mime


def main() -> int:
    if len(sys.argv) < 2:
        print("pakai: python extract_audio.py <respons.json> [out.wav]")
        return 2
    src = Path(sys.argv[1])
    dst = Path(sys.argv[2]) if len(sys.argv) > 2 else src.with_suffix(".wav")
    got = parse_body(src.read_text())
    if not got:
        print("tidak ada audio di body")
        return 1
    wav, mime = got
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_bytes(wav)
    rate = int(re.search(r"rate=(\d+)", mime).group(1)) if "rate=" in mime else DEFAULT_RATE
    chans = int(re.search(r"channels=(\d+)", mime).group(1)) if "channels=" in mime else 1
    print(f"mime   : {mime}")
    print(f"durasi : {(len(wav) - 44) / (rate * 2 * chans):.2f} detik")
    print(f"output : {dst} ({len(wav)} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
