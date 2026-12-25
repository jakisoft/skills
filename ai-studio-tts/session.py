"""Deteksi cepat apakah sesi login Google di ./profile masih valid.

Camoufox menyimpan cookie Firefox tanpa enkripsi di profile/cookies.sqlite,
jadi status sesi bisa dicek tanpa membuka browser (instan, tanpa proxy).

Yang dianggap "sesi valid":
  - cookie sesi Google utama ada dan belum kedaluwarsa (SID, __Secure-1PSID, ...)
  - nilai cookie tidak kosong

Catatan: ini pemeriksaan lokal. Google tetap bisa menolak sesi lebih awal
(mis. logout dari perangkat lain), dan kasus itu tertangkap saat generate
lewat cek login di halaman AI Studio.
"""
from __future__ import annotations

import sqlite3
import time
from pathlib import Path

PROFILE_DIR = Path(__file__).resolve().parent / "profile"
COOKIE_DB = PROFILE_DIR / "cookies.sqlite"

# Cookie sesi yang wajib ada pada akun Google yang login.
REQUIRED_COOKIES = ("SID", "__Secure-1PSID", "__Secure-3PSID")


def _read_cookies(db: Path) -> list[tuple] | None:
    """Baca cookie sesi; tahan terhadap lock SQLite saat browser sedang jalan.

    Firefox memegang lock selama profil terbuka. Bila koneksi langsung gagal,
    salinan file dibuat lalu dibaca (beserta WAL-nya bila ada).
    """
    query = ("SELECT name, expiry, length(value) FROM moz_cookies "
             "WHERE name IN (?,?,?)")
    # percobaan 1: baca langsung, tunggu lock sebentar
    try:
        con = sqlite3.connect(f"file:{db}?mode=ro", uri=True, timeout=3)
        try:
            return con.execute(query, REQUIRED_COOKIES).fetchall()
        finally:
            con.close()
    except sqlite3.Error:
        pass

    # percobaan 2: salin ke temp lalu baca
    import shutil
    import tempfile
    try:
        with tempfile.TemporaryDirectory() as tmp:
            dst = Path(tmp) / "cookies.sqlite"
            shutil.copy2(db, dst)
            for suffix in ("-wal", "-shm"):
                src = db.with_name(db.name + suffix)
                if src.exists():
                    shutil.copy2(src, dst.with_name(dst.name + suffix))
            con = sqlite3.connect(f"file:{dst}?mode=ro", uri=True, timeout=3)
            try:
                return con.execute(query, REQUIRED_COOKIES).fetchall()
            finally:
                con.close()
    except (sqlite3.Error, OSError):
        return None


def check_session(profile_dir: Path = PROFILE_DIR) -> tuple[bool, str]:
    """Kembalikan (valid, keterangan)."""
    db = Path(profile_dir) / "cookies.sqlite"
    if not db.exists():
        return False, "belum pernah login (cookies.sqlite tidak ada)"

    rows = _read_cookies(db)
    if rows is None:
        return False, "cookies.sqlite sedang terkunci (browser masih jalan?)"

    if not rows:
        return False, "cookie sesi Google tidak ditemukan"

    now = time.time()
    punya = {}
    for name, expiry, vlen in rows:
        if vlen and vlen > 10 and (not expiry or expiry > now):
            punya[name] = expiry

    hilang = [c for c in REQUIRED_COOKIES if c not in punya]
    if hilang:
        if punya:
            return False, f"cookie sesi kedaluwarsa/hilang: {', '.join(hilang)}"
        return False, "semua cookie sesi Google sudah kedaluwarsa"

    # cookie berlaku paling lama menentukan perkiraan umur sesi
    exp = max(punya.values()) if punya.values() else 0
    sisa_hari = (exp - now) / 86400 if exp else 0
    if sisa_hari > 0:
        return True, f"sesi valid (kedaluwarsa dalam ~{sisa_hari:.0f} hari)"
    return True, "sesi valid"


def main() -> int:
    valid, why = check_session()
    print(f"{'VALID  ' if valid else 'TIDAK VALID'}: {why}")
    return 0 if valid else 1


if __name__ == "__main__":
    raise SystemExit(main())
