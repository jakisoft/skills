"""Bagian Python dari login_ai_studio.sh: buka browser di display VNC,
tunggu sampai login selesai, lalu tutup browser sendiri.

Argumen: <url_vnc> <timeout_detik> [folder_profil] [url_awal]
"""
import sys
import time
from pathlib import Path

from aistudio import PROFILE_DIR, URL, camoufox_kwargs, masked_proxy
from camoufox.sync_api import Camoufox
from session import check_session

vnc_url, timeout_s = sys.argv[1], int(sys.argv[2])
profile = Path(sys.argv[3]) if len(sys.argv) > 3 else PROFILE_DIR
start_url = sys.argv[4] if len(sys.argv) > 4 else URL

print(f"[vnc] proxy: {masked_proxy()}", flush=True)
print(f"[vnc] {vnc_url}", flush=True)
print("[vnc] LOGIN: buka URL di atas, lalu masuk dengan akun Google.", flush=True)

deadline = time.time() + timeout_s
with Camoufox(**camoufox_kwargs(headless=False, user_data_dir=str(profile))) as ctx:
    page = ctx.pages[0] if ctx.pages else ctx.new_page()
    page.goto(start_url, wait_until="domcontentloaded", timeout=120000)
    print(f"[vnc] halaman: {page.url}", flush=True)

    while time.time() < deadline:
        page.wait_for_timeout(3000)
        if "accounts.google.com" in page.url:
            continue
        if "available-regions" in page.url:
            print("[vnc] DIBLOKIR REGION - cek PROXY_URL di .env", flush=True)
            break
        # sudah masuk AI Studio dan cookie sesi tersimpan -> selesai
        if "verify-account" in page.url:
            # di halaman verifikasi: cukup tunggu sampai user selesai
            try:
                body = page.evaluate("document.body.innerText.toLowerCase()")
            except Exception:
                body = ""
            if "verified" in body and "must be verified" not in body:
                print("[vnc] halaman verifikasi melaporkan akun sudah terverifikasi",
                      flush=True)
                break
            continue

        sudah_masuk = (page.locator("textarea").count()
                       or page.locator(".create-dialog-card").count())
        if sudah_masuk:
            valid, why = check_session(profile)
            if valid:
                print(f"[vnc] login berhasil: {why}", flush=True)
                print("[vnc] menutup browser, VNC akan dimatikan.", flush=True)
                break
            print(f"[vnc] halaman terbuka, menunggu sesi tersimpan ({why})", flush=True)
    else:
        print("[vnc] batas waktu habis sebelum login selesai", flush=True)
