"""Konfigurasi bersama: loader .env + builder Camoufox untuk AI Studio.

AI Studio memblokir akses berdasarkan IP, dan Indonesia tidak ada di daftar
region yang didukung. Karena itu semua request wajib lewat PROXY_URL di .env
dengan exit dari negara yang didukung (mis. Jerman).

Profil login Google tersimpan di ./profile dan dipakai ulang oleh tts.py.
"""
from __future__ import annotations

import os
import re
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
ENV_PATH = ROOT / ".env"
PROFILE_DIR = ROOT / "profile"
URL = "https://aistudio.google.com/generate-speech?model=gemini-3.8-flash-tts"


def load_env(path: Path = ENV_PATH) -> dict[str, str]:
    """Baca .env sederhana (KEY=VALUE, komentar #) tanpa menimpa env yang sudah ada."""
    values: dict[str, str] = {}
    if not path.exists():
        return values
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        values[key.strip()] = val.strip().strip('"').strip("'")
    for k, v in values.items():
        os.environ.setdefault(k, v)
    return values


def proxy_config(env: dict[str, str] | None = None) -> dict[str, str] | None:
    """PROXY_URL -> dict Camoufox {server, username, password}."""
    env = env or load_env()
    raw = env.get("PROXY_URL") or os.environ.get("PROXY_URL")
    if not raw:
        return None
    parts = urlsplit(raw if "://" in raw else f"http://{raw}")
    cfg = {"server": f"{parts.scheme}://{parts.hostname}:{parts.port}"}
    if parts.username:
        cfg["username"] = parts.username
    if parts.password:
        cfg["password"] = parts.password
    return cfg


def geoip_ok() -> bool:
    """True bila IP exit proxy bisa dibaca (dibutuhkan geoip Camoufox).

    Camoufox memanggil layanan IP publik saat start; bila layanan itu sedang
    tidak bisa dihubungi, seluruh peluncuran gagal. Kegagalan seperti itu
    sementara, jadi cukup matikan geoip untuk run ini daripada menggagalkan run.
    Hasilnya di-cache supaya lookup hanya sekali per proses.
    """
    cached = os.environ.get("_AISTUDIO_GEOIP_OK")
    if cached is not None:
        return cached == "1"
    ok = False
    try:
        from camoucore.ip import Proxy, public_ip

        cfg = proxy_config()
        public_ip(Proxy(**cfg).as_string() if cfg else None)
        ok = True
    except Exception:
        ok = False
    os.environ["_AISTUDIO_GEOIP_OK"] = "1" if ok else "0"
    return ok


def camoufox_kwargs(headless: bool = True, **overrides) -> dict:
    kwargs: dict = {
        "headless": headless,
        "humanize": True,
        "canvas_noise": False,
        "persistent_context": True,
        "user_data_dir": str(PROFILE_DIR),
        "proxy": proxy_config(),
        "geoip": geoip_ok(),
        "os": "windows",
        "locale": "id-ID",
    }
    kwargs.update(overrides)
    return kwargs


def masked_proxy() -> str:
    raw = load_env().get("PROXY_URL", "")
    return re.sub(r"(://)[^:]+:[^@]+@", r"\1***:***@", raw) or "(tidak diset)"
