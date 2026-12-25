#!/usr/bin/env python3
"""Generate TTS di Google AI Studio (gemini-3.8-flash-tts) -> file WAV.

Contoh:
    .venv/bin/python tts.py --text "Halo, ini tes suara." --out out/tes.wav
    .venv/bin/python tts.py --text-file narasi/contoh-narasi.txt --out narasi/narasi.wav
    .venv/bin/python tts.py --text "..." --voice Fola --timeout 200
    .venv/bin/python tts.py --text "..." --headful

Butuh: profil login Google di ./profile dan PROXY_URL di .env (exit negara
yang didukung AI Studio). Kalau sesi habis, jalankan ./login_ai_studio.sh.
Dokumentasi lengkap (parameter, batas kuota, troubleshooting): SKILL.md.
"""
from __future__ import annotations

import argparse
import json
import base64
import os
import signal
import subprocess
import time
from pathlib import Path

from aistudio import PROFILE_DIR, ROOT, URL, camoufox_kwargs, masked_proxy
from camoufox.sync_api import Camoufox
from extract_audio import parse_body
from session import check_session

GENERATE_RPC = "MakerSuiteService/GenerateContent"
MIN_BYTES = 12000  # di bawah ini = placeholder, bukan hasil TTS


def log(msg: str) -> None:
    print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)


def dismiss_overlays(page) -> None:
    """Hapus cookie bar dan tutup panel run settings.

    Cookie bar (.glue-cookie-notification-bar) menutupi kartu composer sehingga
    klik tidak pernah sampai, dan bisa muncul lagi setelah render.
    """
    for _ in range(3):
        try:
            removed = page.evaluate(
                "() => { const e = document.querySelectorAll('.glue-cookie-notification-bar');"
                " e.forEach(x => x.remove()); return e.length; }"
            )
        except Exception:
            removed = 0
        for sel in ('button:has-text("Hide")', 'button:has-text("OK, got it")',
                    'button[aria-label="Dismiss"]',
                    'button[aria-label="Close run settings panel"]'):
            try:
                btn = page.locator(sel).first
                if btn.count() and btn.is_visible():
                    btn.click(timeout=3000)
                    page.wait_for_timeout(250)
            except Exception:
                pass
        if not removed:
            break
        page.wait_for_timeout(400)


def open_composer(page, timeout_s: int = 90) -> None:
    """Masuk ke editor.

    Halaman generate-speech adalah tampilan jelajah (kartu template) tanpa
    textarea. Editor terbuka setelah menekan kartu "Create new dialog"; klik
    Playwright sering terhalang overlay, jadi dipakai JS click.
    """
    waited = 0
    while waited < timeout_s * 1000:
        if page.locator("textarea").count() and page.locator("textarea").first.is_visible():
            return
        dismiss_overlays(page)
        card = page.locator(".create-dialog-card").first
        try:
            if card.count() and card.is_visible():
                card.scroll_into_view_if_needed()
                card.evaluate("el => el.click()")
                page.wait_for_timeout(4000)
                continue
        except Exception:
            pass
        page.wait_for_timeout(1000)
        waited += 1000
    raise RuntimeError("textarea tidak muncul; editor tidak bisa dibuka")


def fill_text(page, text: str) -> None:
    """Isi speech block pertama tanpa klik mouse.

    Animasi .composer-fade-in membuat klik Playwright terhalang ("intercepts
    pointer events"), jadi textarea difokuskan lewat JS lalu diisi via keyboard.
    """
    boxes = page.locator("textarea")
    n = boxes.count()
    first = boxes.first
    first.wait_for(state="visible", timeout=20000)
    page.wait_for_timeout(1500)  # tunggu animasi fade-in selesai

    def set_dom(value: str) -> None:
        first.evaluate("""(el, v) => {
            const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
            set.call(el, v);
            el.dispatchEvent(new Event('input', {bubbles: true}));
            el.dispatchEvent(new Event('change', {bubbles: true}));
        }""", value)

    if "<" in text:
        # Mengetik "<" via keyboard membuka menu autocomplete ekspresi dan
        # menyisipkan teks tambahan (bahkan memecah speech block). Isi DOM saja.
        first.evaluate("el => { el.focus(); }")
        set_dom(text)
        page.wait_for_timeout(700)
    else:
        first.evaluate("el => { el.focus(); el.select && el.select(); }")
        page.keyboard.press("Control+a")
        page.keyboard.press("Delete")
        page.keyboard.type(text, delay=1)
        page.wait_for_timeout(600)

    got = first.input_value()
    if got.strip() != text.strip():
        set_dom(text)
        page.wait_for_timeout(500)
        got = first.input_value()

    # pastikan menu autocomplete tag tidak tertinggal terbuka
    page.keyboard.press("Escape")
    page.wait_for_timeout(200)

    for i in range(1, n):
        try:
            b = boxes.nth(i)
            if b.is_visible() and b.input_value():
                b.evaluate("""el => {
                    const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
                    set.call(el, '');
                    el.dispatchEvent(new Event('input', {bubbles: true}));
                }""")
        except Exception:
            pass
    log(f"teks diisi ({len(got)} karakter), speech block: {n}")


def pick_voice(page, voice: str | None) -> None:
    """Pilih voice lewat panel "Speaker settings".

    Panel memakai kartu berisi tombol "play_arrow" dan nama voice, bukan
    [role="option"], jadi dicocokkan lewat teks kartu lalu klik JS.
    """
    if not voice:
        return
    try:
        page.evaluate("() => document.querySelector('button.voice-chip').click()")
        page.wait_for_timeout(3500)

        # nama voice ada di span.voice-name; klik elemen itu (bukan induknya)
        ok = page.evaluate("""(name) => {
            const want = name.toLowerCase();
            const names = [...document.querySelectorAll('.voice-name')]
                .filter(e => e.getBoundingClientRect().width > 0);
            const el = names.find(e => (e.textContent || '').trim().toLowerCase() === want);
            if (!el) return false;
            el.click();
            return true;
        }""", voice)
        page.wait_for_timeout(2000)

        if not ok:
            log(f"PERINGATAN: voice {voice!r} tidak ada di daftar; audio akan "
                f"dibuat dengan voice default. Lihat SKILL.md bagian daftar voice.")
            page.keyboard.press("Escape")
            return

        # panel tidak tertutup sendiri setelah memilih -> tutup manual
        page.wait_for_timeout(1200)
        page.evaluate("""() => {
            const dlg = document.querySelector('mat-dialog-container,[role="dialog"],.cdk-overlay-pane');
            if (!dlg || !dlg.getBoundingClientRect().width) return;
            const b = [...dlg.querySelectorAll('button')]
                .find(e => /close/i.test((e.getAttribute('aria-label') || '') + ' ' + (e.className || '')));
            if (b) b.click();
        }""")
        page.wait_for_timeout(1500)

        label = page.evaluate("() => (document.querySelector('.voice-chip-label')||{}).innerText || ''")
        log(f"voice: {label.strip() or voice}")
    except Exception as exc:
        log(f"gagal pilih voice {voice!r}: {str(exc)[:100]}")


def set_style(page, style: str | None) -> None:
    """Isi kolom style pada speech block.

    Menu "Style" punya preset (Whisper, Friendly, Narration, Promote, Podcast)
    dan textarea bebas "Describe the voice style. e.g. Tone, mood, pace...".
    """
    if not style:
        return
    try:
        page.evaluate("() => document.querySelector('button[aria-label=\"Style\"]').click()")
        page.wait_for_timeout(2500)

        # preset dulu: judulnya ada di span.preset-label.
        # Ada beberapa mat-menu sisa (ukuran 0x0) di DOM, jadi ambil yang terlihat saja.
        preset = page.evaluate("""(want) => {
            const menus = [...document.querySelectorAll('mat-menu,.mat-mdc-menu-panel,[role="menu"]')]
                .filter(m => m.getBoundingClientRect().width > 0);
            const w = want.toLowerCase();
            for (const menu of menus) {
                const el = [...menu.querySelectorAll('.preset-label')]
                    .find(e => (e.textContent || '').trim().toLowerCase() === w);
                if (!el) continue;
                const target = el.closest('button,[role="menuitem"],li,[class*="preset"]') || el;
                target.click();
                return true;
            }
            return false;
        }""", style)

        if preset:
            page.wait_for_timeout(1500)
            label = page.evaluate("() => (document.querySelector('.attribute-chip .chip-label')||{}).innerText || ''")
            log(f"style: preset {label.strip() or style}")
            return

        # bukan preset -> tulis bebas ke textarea
        ok = page.evaluate("""(text) => {
            const menu = [...document.querySelectorAll('mat-menu,.mat-mdc-menu-panel,[role="menu"]')]
                .find(m => m.getBoundingClientRect().width > 0);
            const ta = (menu || document).querySelector('.daikon-custom-style-textarea, textarea');
            if (!ta) return false;
            const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
            set.call(ta, text);
            ta.dispatchEvent(new Event('input', {bubbles: true}));
            ta.dispatchEvent(new Event('change', {bubbles: true}));
            return true;
        }""", style)
        page.wait_for_timeout(1200)
        page.keyboard.press("Escape")
        page.wait_for_timeout(1200)
        log(f"style: {style!r}" if ok else f"gagal menulis style {style!r}")
    except Exception as exc:
        log(f"gagal set style {style!r}: {str(exc)[:100]}")


def detect_problem(page) -> str | None:
    if "available-regions" in page.url:
        return "diblokir region (redirect ke /docs/available-regions) - cek PROXY_URL"
    if "accounts.google.com" in page.url or "/login" in page.url:
        return "sesi Google tidak valid (dialihkan ke halaman login)"
    try:
        body = page.evaluate("document.body.innerText.toLowerCase()")
    except Exception:
        return None
    for kw in ("not available in your country", "unavailable in your country",
               "link a paid api key", "quota", "resource exhausted", "rate limit",
               "don't have access", "no access", "failed to generate"):
        if kw in body:
            return f"UI melaporkan: {kw!r}"
    return None


def _stop(proc: subprocess.Popen, grace: int = 60) -> None:
    """Hentikan skrip login supaya trap cleanup-nya jalan dan VNC dimatikan."""
    if proc.poll() is not None:
        return
    try:
        os.killpg(os.getpgid(proc.pid), signal.SIGINT)
    except (ProcessLookupError, PermissionError):
        pass
    try:
        proc.wait(timeout=grace)
        return
    except subprocess.TimeoutExpired:
        pass
    try:
        os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
    except (ProcessLookupError, PermissionError):
        pass
    try:
        proc.wait(timeout=10)
    except subprocess.TimeoutExpired:
        pass


def login_with_vnc(reason: str, profile: Path, timeout: int = 1800) -> bool:
    """Nyalakan VNC + browser, tunggu user login, lalu matikan lagi.

    Return True bila sesi menjadi valid. Skrip login_ai_studio.sh sudah
    mengurus Xvfb/x11vnc/websockify dan membersihkannya sendiri.
    """
    log(f"sesi tidak valid: {reason}")
    log("VNC dinyalakan supaya kamu bisa login.")
    log("  buka log berikut, tunggu sampai muncul URL noVNC:")
    log(f"  tail -f {ROOT / 'logs/login.log'}")

    script = ROOT / "login_ai_studio.sh"
    logfile = ROOT / "logs" / "login.log"
    logfile.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    try:
        logfile.touch(mode=0o600, exist_ok=True)
    except OSError:
        pass

    cmd = ["bash", str(script)]
    if profile != PROFILE_DIR:
        cmd += ["--profile", str(profile)]
    with logfile.open("ab") as fh:
        proc = subprocess.Popen(cmd, stdout=fh, stderr=subprocess.STDOUT, start_new_session=True)

    log(f"menunggu login lewat VNC (maks {timeout // 60} menit)...")
    deadline = time.time() + timeout
    while time.time() < deadline:
        time.sleep(5)
        if proc.poll() is not None:
            break
        valid, why = check_session(profile)
        if valid:
            log(f"login terdeteksi: {why}")
            log("menutup VNC...")
            _stop(proc)
            return True
    else:
        log("batas waktu login habis, menghentikan VNC")
        _stop(proc)

    valid, why = check_session(profile)
    if valid:
        log(f"login berhasil: {why}")
        return True
    log(f"login belum berhasil ({why})")
    log("coba lagi dengan: ./login_ai_studio.sh")
    return False


def api_error(page) -> str | None:
    """Pesan error dari respons GenerateContent yang kecil (bukan audio)."""
    try:
        bodies = page.evaluate("() => window.__ttsBodies || []")
    except Exception:
        return None
    for b in bodies:
        t = b.get("text") or ""
        if 0 < len(t) < 2000:
            try:
                data = json.loads(t)
            except Exception:
                return t[:300]
            def walk(o):
                if isinstance(o, str) and len(o) > 25:
                    yield o
                elif isinstance(o, list):
                    for x in o:
                        yield from walk(x)
            msgs = [m for m in walk(data)]
            if msgs:
                # ambil gabungan pesan unik (pesan utama + detail kuota)
                uniq = []
                for m in sorted(msgs, key=len, reverse=True):
                    m = m.strip()
                    if m and not any(m in u or u in m for u in uniq):
                        uniq.append(m)
                return " | ".join(uniq)[:500]
    return None


def account_problem(msg: str) -> str | None:
    low = msg.lower()
    if "verified" in low and ("account" in low or "gemini api" in low):
        return "akun Google belum terverifikasi"
    if "quota" in low or "resource exhausted" in low or "rate limit" in low:
        return "kuota/limit habis"
    return None


def need_login(reason: str) -> int:
    log(f"sesi tidak valid: {reason}")
    log("login manual: jalankan ./login_ai_studio.sh")
    return 3


def grab_network_audio(page) -> tuple[bytes, str] | None:
    """Audio utama ada di body respons GenerateContent (PCM base64)."""
    try:
        bodies = page.evaluate("() => window.__ttsBodies || []")
    except Exception:
        return None
    for b in bodies:
        got = parse_body(b.get("text") or "")
        if got:
            wav, mime = got
            return wav, f"GenerateContent ({mime})"
    return None


def grab_audio_element(page) -> tuple[bytes, str] | None:
    """Cadangan: <audio> yang sudah berisi data URI WAV utuh."""
    try:
        info = page.evaluate("""() => {
            let best = null;
            for (const a of document.querySelectorAll('audio')) {
                const u = a.src || a.currentSrc || '';
                if (!u.startsWith('data:audio/')) continue;
                if (!best || u.length > best.len) best = {len: u.length, dur: a.duration || 0, url: u};
            }
            return best;
        }""")
    except Exception:
        return None
    if not info or len(info["url"]) < MIN_BYTES * 1.3:
        return None
    header, _, b64 = info["url"].partition(",")
    return base64.b64decode(b64), f"<audio> {header[:24]} dur={info['dur']:.2f}s"


def main() -> int:
    ap = argparse.ArgumentParser(description="Generate TTS via Google AI Studio")
    src = ap.add_mutually_exclusive_group(required=True)
    src.add_argument("--text")
    src.add_argument("--text-file")
    ap.add_argument("--out", default="out/speech.wav")
    ap.add_argument("--model", help="model TTS (default gemini-3.8-flash-tts; "
                                    "alternatif: gemini-3.8-flash-lite-tts)")
    ap.add_argument("--voice", help="nama voice dari panel AI Studio (mis. Fola, Zephyr)")
    ap.add_argument("--style", help="style/emosi, mis. 'Friendly', 'Narration', "
                                    "atau bebas: 'whispered, urgent'")
    ap.add_argument("--timeout", type=int, default=240, help="detik menunggu audio")
    ap.add_argument("--headful", action="store_true", help="tampilkan browser (butuh display)")
    ap.add_argument("--profile", help="folder profil login (default: ./profile)")
    ap.add_argument("--login-timeout", type=int, default=1800,
                    help="detik menunggu login lewat VNC (default 1800)")
    ap.add_argument("--no-vnc", action="store_true",
                    help="jangan nyalakan VNC otomatis; cukup cetak perintah login")
    args = ap.parse_args()

    text = args.text if args.text is not None else Path(args.text_file).read_text(encoding="utf-8")
    text = " ".join(text.split())
    if not text:
        log("teks kosong")
        return 2

    profile = Path(args.profile) if args.profile else PROFILE_DIR

    # cek sesi lokal tanpa membuka browser
    valid, why = check_session(profile)
    if valid:
        log(f"sesi: {why}")
    elif args.no_vnc:
        return need_login(why)
    else:
        if not login_with_vnc(why, profile, args.login_timeout):
            return 3

    out = Path(args.out) if Path(args.out).is_absolute() else ROOT / args.out
    out.parent.mkdir(parents=True, exist_ok=True)
    log(f"proxy: {masked_proxy()}")

    extra = {"user_data_dir": args.profile} if args.profile else {}
    with Camoufox(**camoufox_kwargs(headless=not args.headful, **extra)) as ctx:
        page = ctx.pages[0] if ctx.pages else ctx.new_page()

        def on_response(r):
            if GENERATE_RPC not in r.url:
                return
            try:
                body = r.text()
            except Exception:
                return
            if body:
                page.evaluate("(t) => { (window.__ttsBodies = window.__ttsBodies || []).push({text: t}); }", body)
                if len(body) < 2000:
                    log(f"respons kecil ({len(body)} byte): {body[:500]}")
                else:
                    log(f"respons GenerateContent tertangkap ({len(body)} byte)")

        page.on("response", on_response)

        target = URL
        if args.model:
            target = URL.split("?")[0] + f"?model={args.model}"
            log(f"model: {args.model}")
        log("membuka AI Studio...")
        page.goto(target, wait_until="domcontentloaded", timeout=180000)
        page.wait_for_timeout(10000)

        problem = detect_problem(page)
        if problem:
            if "tidak valid" in problem:
                return need_login(problem)
            log(f"BERHENTI: {problem}")
            page.screenshot(path=str(ROOT / "gagal.png"))
            return 3

        log(f"halaman termuat: {page.url}")
        dismiss_overlays(page)
        log("menyiapkan editor...")
        open_composer(page)
        log("editor siap")
        fill_text(page, text)
        pick_voice(page, args.voice)
        set_style(page, args.style)

        page.locator("textarea").first.press("Control+Enter")
        log("Run dikirim (Ctrl+Enter)")

        started = time.time()
        last_log = -1
        last_sent = time.time()
        resends = 0
        result: tuple[bytes, str] | None = None
        while time.time() - started < args.timeout:
            page.wait_for_timeout(1500)
            result = grab_network_audio(page) or grab_audio_element(page)
            if result:
                break

            # error akun/kuota: tidak ada gunanya menunggu atau kirim ulang
            err = api_error(page)
            if err and account_problem(err):
                log(f"BERHENTI: {account_problem(err)}")
                log(f"  pesan: {err}")
                if account_problem(err) == "akun Google belum terverifikasi":
                    log("  verifikasi di https://aistudio.google.com/verify-account, "
                        "lalu jalankan ulang perintah ini.")
                return 5

            # Ctrl+Enter kadang tidak memicu Run. Kalau belum ada request sama
            # sekali selama 25 detik, kirim ulang.
            if resends < 3 and time.time() - last_sent > 25:
                try:
                    # respons < 2 KB adalah pesan error, bukan audio -> anggap belum
                    has_body = page.evaluate(
                        "() => (window.__ttsBodies || []).some(b => (b.text||'').length > 2000)")
                except Exception:
                    has_body = True
                if not has_body:
                    resends += 1
                    log(f"belum ada respons, kirim ulang Run (#{resends})")
                    page.locator("textarea").first.press("Control+Enter")
                    last_sent = time.time()

            elapsed = int(time.time() - started)
            if elapsed // 10 != last_log // 10:
                last_log = elapsed
                log(f"t={elapsed}s menunggu audio...")

        if result:
            data, source = result
            out.write_bytes(data)
            dur = (len(data) - 44) / (24000 * 2)
            log(f"OK {out} ({len(data)} byte, {dur:.1f} detik) sumber: {source}")
            return 0

        err = api_error(page)
        if err:
            acct = account_problem(err)
            log(f"GAGAL: {acct or 'API menolak permintaan'}")
            log(f"  pesan: {err}")
            if acct == "akun Google belum terverifikasi":
                log("  buka https://aistudio.google.com/verify-account lalu verifikasi akun, "
                    "setelah itu jalankan ulang.")
            page.screenshot(path=str(ROOT / "gagal.png"), full_page=True)
            return 5

        problem = detect_problem(page)
        page.screenshot(path=str(ROOT / "gagal.png"), full_page=True)
        log(f"GAGAL: tidak ada audio. {problem or ''} Lihat gagal.png")
        try:
            snippet = " ".join(page.evaluate("document.body.innerText").split())[:600]
            log(f"isi halaman: {snippet}")
        except Exception:
            pass
        return 4


if __name__ == "__main__":
    raise SystemExit(main())
