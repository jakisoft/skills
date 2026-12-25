---
name: ai-studio-tts
description: Use when generating TTS voiceover via Google AI Studio.
---

# AI Studio TTS

Skill mandiri untuk membuat audio TTS dari Google AI Studio (Playground web)
lewat browser Camoufox yang sudah login. Output: **WAV 24 kHz, mono, 16-bit PCM**.

Skill ini **terisolasi**: semua file runtime (`.venv/`, `.env`, `profile/`,
`logs/`, `out/`) dibuat di folder skill ini sendiri, tidak menyentuh proyek lain.

## Kapan dipakai

- User minta "buat narasi / voiceover / TTS / dubbing" suara manusia.
- User menyebut voice AI Studio (mis. `Elio`, `Fola`, `Zephyr`) atau style
  (`Narration`, `Podcast`, `Whisper`).
- User butuh audio berbahasa Indonesia/Inggris dengan kontrol emosi
  (`--style` + tag inline seperti `<sigh>`).

## Prasyarat (install sekali)

Jalankan dari **folder skill ini** (direktori tempat `SKILL.md` berada):

```bash
# 1. Dependensi Python
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt        # camoufox[geoip]
.venv/bin/python -m camoufox fetch                # unduh browser (~2.5 GB)

# 2. Alat sistem untuk login VNC (hanya bila sesi kedaluwarsa)
apt-get install -y xvfb x11vnc websockify x11-utils novnc          # noVNC di /usr/share/novnc
# Opsional: Caddy untuk URL HTTPS noVNC. Tanpa Caddy dipakai IP:6080.

# 3. Konfigurasi
cp .env.example .env
chmod 600 .env
# isi wajib:
#   PROXY_URL=<proxy dengan exit region yang didukung, mis. ...region-DE...>
#   AISTUDIO_VNC_PASSWORD=<password noVNC>

# 4. Login Google sekali (membuka VNC bila sesi belum ada)
./login_ai_studio.sh
```

Catatan penting:

- **Proxy wajib**. Server Indonesia tidak didukung AI Studio (redirect ke
  `/docs/available-regions`). Proxy `region-ID` juga gagal. `region-DE` sudah
  teruji berhasil; `US`/`AU` juga didukung. `SG`/`GB`/`NL`/`JP` gagal konek di
  provider ini.
- **Jangan pernah commit** `.env`, `profile/`, `logs/`. Sudah ada di `.gitignore`.
- Login Google butuh interaksi manusia (VNC). Minta user membuka URL noVNC yang
  tercetak di `logs/login.log`.

## Perintah utama

```bash
# Generate dari teks (default output out/speech.wav)
.venv/bin/python tts.py --text "Halo, ini tes suara." --out out/tes.wav

# Narasi dari file
.venv/bin/python tts.py --text-file narasi.txt --voice Elio --style Narration --out out/narasi.wav

# Model cadangan (kuota terpisah)
.venv/bin/python tts.py --text "..." --model gemini-3.8-flash-lite-tts --voice Elio --style Narration

# Cek sesi tanpa browser (instan)
.venv/bin/python session.py
```

Normalnya cukup **satu perintah** `tts.py`. Bila sesi habis, ia menyalakan VNC
sendiri, mencetak URL di `logs/login.log`, menunggu user login, mematikan VNC,
lalu lanjut generate.

## Parameter lengkap (`tts.py`)

| Parameter | Wajib | Default | Keterangan |
|---|---|---|---|
| `--text TEXT` | salah satu | — | Teks langsung. Tidak bisa digabung dengan `--text-file`. |
| `--text-file PATH` | salah satu | — | Baca teks dari file UTF-8. Spasi/newline dinormalisasi. |
| `--out PATH` | tidak | `out/speech.wav` | Path relatif dihitung dari folder skill. |
| `--model NAME` | tidak | `gemini-3.8-flash-tts` | Alternatif: `gemini-3.8-flash-lite-tts` (kuota terpisah). |
| `--voice NAME` | tidak | voice UI terakhir (biasanya `Fola`) | Nama persis dari panel Speaker settings (lihat daftar di bawah). |
| `--style VALUE` | tidak | — | Preset (`Friendly`, `Narration`, ...) atau teks bebas. |
| `--timeout DETIK` | tidak | `240` | Batas menunggu audio setelah Run. |
| `--headful` | tidak | headless | Tampilkan browser (butuh display). |
| `--profile DIR` | tidak | `./profile` | Folder profil login Firefox. |
| `--login-timeout DETIK` | tidak | `1800` | Batas menunggu user login lewat VNC. |
| `--no-vnc` | tidak | off | Jangan nyalakan VNC; keluar dengan exit code `3` bila sesi invalid. |

Contoh hasil:

```
[14:27:06] style: preset Narration
[14:27:16] respons GenerateContent tertangkap (3007986 byte)
[14:27:18] OK out/narasi_elio.wav (2171084 byte, 45.2 detik)
```

Durasi audio ~1 detik per ~10 karakter teks.

## Daftar voice (`--voice`)

Nama **harus persis** seperti di panel AI Studio (bukan nama model API).
Tampilan awal tiap kategori (3 voice per kategori; klik **View all** di panel
untuk sisanya):

| Kategori | Voice yang terlihat |
|---|---|
| Tutor | Bodi, Lumi, Sola, Varo, Sadaltager, Sulafat, Zephyr |
| Commercial Voiceover | Koda, Nika, Tavi |
| Instructional | Kira, Ludo, Mako |
| Podcast | Brio, Jori, Rami |
| Storyteller | Enzo, Riko, Sami |
| Digital Assistant | Gero, Neno, Olin |
| Call Center | Daro, Fola, Hali |
| Concierge | Arlo, Cleo, Finn |
| Tech Support | Enya, Jett, Knox |
| Professional | Cruz, Elio, Tova |

- `Elio` = "Calm and comforting, medium pitch" (cocok untuk narasi tenang).
- `Fola` = default yang terpilih di UI.
- **Nama API Gemini** (`Kore`, `Puck`, `Charon`, ...) **tidak semua ada** di
  panel. Sudah diuji: `--voice Kore` → tidak ditemukan; audio tetap dibuat
  dengan voice default. `tts.py` mencetak `PERINGATAN: voice '...' tidak ada di
  daftar` — jangan anggap sukses bila peringatan ini muncul.

## Style suara (`--style`)

`--style` mengisi tombol **Style** di speech block.

**Preset bawaan** (cocokkan nama persis, tidak peka huruf besar/kecil):

| Preset | Arti |
|---|---|
| `Whisper` | berbisik pelan |
| `Friendly` | hangat & netral, jeda tipis |
| `Narration` | tegas, kaya modulasi, jeda dramatis |
| `Promote` | energik, vokal dipanjangkan |
| `Podcast` | tenang, terukur |

**Teks bebas** (bila bukan nama preset) — ditulis ke textarea "Describe the
voice style" yang mengatur tone, mood, dan pace seluruh kalimat. Contoh valid:

```bash
--style "whispered, urgent, slightly scared"
--style "warm and enthusiastic"
--style "out of breath, running"
--style "monotone and flat"
```

## Tag emosi inline (di dalam teks)

Tag dipakai langsung di teks untuk efek **sesaat**. Selalu pakai bahasa
Inggris walau teksnya Indonesia. Teks bertag diisi lewat DOM (bukan keyboard)
karena mengetik `<` memicu autocomplete AI Studio.

```text
"Selamat malam. <short pause> Inilah saatnya. <sigh> Coba tutup mata. <whispering> Dengarkan napasmu."
```

40 tag yang tersedia:

```
<argh> <breath> <heavy breath> <exhales> <cackle> <cheer> <chuckle> <chuckles>
<cough> <cry> <gasp> <giggle> <groan> <growl> <grunt> <grr> <hiss> <laugh>
<laughter> <moan> <pant> <pff> <phew> <scream> <shout> <shriek> <sigh> <sighs>
<sneeze> <snicker> <snort> <sob> <throat-clearing> <tsk> <whimper> <whispers>
<whispering> <yawn> <short pause> <long pause>
```

Tag hanya memicu gerakan vokal manusia, bukan efek suara (SFX).

## Sesi login & VNC

| Keadaan | Perilaku |
|---|---|
| Sesi valid | `tts.py` jalan headless, **VNC tidak dinyalakan** |
| Sesi invalid | `tts.py` menyalakan VNC otomatis, cetak URL di `logs/login.log`, tunggu login, matikan VNC, lanjut generate |
| Sesi invalid + `--no-vnc` | Berhenti dengan exit code `3` |
| Google menolak saat run | Minta login ulang |

Cek sesi lokal (**instan, tanpa browser/proxy**):

```bash
.venv/bin/python session.py
```

Valid = cookie `SID`, `__Secure-1PSID`, `__Secure-3PSID` ada, tidak kosong, dan
belum kedaluwarsa di `profile/cookies.sqlite`.

`./login_ai_studio.sh` opsi:

```bash
./login_ai_studio.sh            # cek sesi; buka VNC hanya bila perlu
./login_ai_studio.sh --force    # paksa buka VNC
./login_ai_studio.sh --stop     # matikan sisa Xvfb/x11vnc/websockify + blok Caddy
./login_ai_studio.sh --url URL  # buka URL khusus di browser VNC (mis. halaman verifikasi)
```

VNC memakai display `:101`, x11vnc `127.0.0.1:5900`, websockify `:6080`, lalu
blok Caddy sementara; semuanya dimatikan otomatis saat login selesai. Hanya
layanan miliknya sendiri yang dimatikan.

## Kuota & batas

Dua set angka berbeda (jangan tertukar):

| Sumber | `flash-tts` | `flash-lite-tts` |
|---|---|---|
| Dashboard Rate Limit (Free tier, per project) | 3 RPM / 10K TPM / 10 RPD | 3 RPM / 10K TPM / 10 RPD |
| Batas Playground web (per akun per hari) | 25 request (dari pesan error) | belum teramati |

- `gemini-2.5-pro-tts` = 0 di free tier (tidak tersedia).
- Kuota reset tengah malam **Pacific time**.
- Bila muncul `You exceeded your current quota`: ganti ke
  `--model gemini-3.8-flash-lite-tts` (kuotanya terpisah), atau tunggu reset.
- **Hemat kuota**: jangan jalankan tes/percobaan berulang; satu generate bisa
  memakan 1 kuota harian. Uji perubahan kode dengan analisis statis dulu.

## Kesalahan & exit code

| Exit | Arti | Tindakan |
|---|---|---|
| `0` | sukses | cek file WAV |
| `2` | teks kosong | beri teks |
| `3` | sesi tidak valid / butuh login | jalankan `./login_ai_studio.sh` atau tanpa `--no-vnc` |
| `4` | tidak ada audio (timeout/UI error) | lihat `gagal.png` + log; cek `detect_problem` |
| `5` | akun/kuota bermasalah | lihat pesan di log |

Kasus khusus:

- **`Your account must be verified...`** → user harus verifikasi sekali di
  `https://aistudio.google.com/verify-account` (lewat VNC:
  `./login_ai_studio.sh --url https://aistudio.google.com/verify-account`).
  Setelah terverifikasi, `login_browser.py` mendeteksi dan menutup VNC.
- **`You exceeded your current quota`** → ganti `--model` ke lite atau tunggu.
- **`link a paid api key` / Voice Design** → "Create new voice" butuh paid tier;
  TTS biasa tidak butuh.
- **`NS_ERROR_NET_RESET` / proxy mati** → cek proxy:
  `curl -s -o /dev/null -w '%{http_code}\n' --proxy "$PROXY_URL" https://aistudio.google.com`.
  TCP proxy bisa hidup tapi HTTPS gagal sementara; coba lagi beberapa saat.
- **`Camoucat is already running`** → dua proses memakai `profile/` yang sama.
  Jangan pernah jalankan dua generate bersamaan; tunggu proses selesai.
- **Proxy lambat** → satu run bisa 30–60 detik hanya memuat halaman. Gunakan
  timeout generate ≥ 90 detik.
- **`geoip` gagal** → `aistudio.py` otomatis mematikan geoip untuk run itu.

## Aturan untuk agent (wajib dipatuhi)

1. **Satu proses generate pada satu waktu.** Profile Firefox terkunci; run
   paralel gagal dan bisa mengunci state.
2. **Jangan jalankan generate hanya untuk "melihat".** Kuota terbatas (25/hari
   untuk flash-tts). Pastikan parameter benar dulu; gunakan `session.py` dan
   `--help` yang tidak memakai kuota.
3. **Jangan pernah membuka/menampilkan isi `.env` atau `profile/`** ke user atau
   output publik. `.env` berisi proxy berkredensial; `profile/` berisi cookie
   Google. Keduanya harus tetap mode `600`/`700`.
4. **VNC hanya dinyalakan bila diperlukan login.** Jangan tinggalkan
   Xvfb/x11vnc/websockify/Caddy menyala; bila ragu jalankan
   `./login_ai_studio.sh --stop`.
5. **Verifikasi manual dinamis** (UI AI Studio bisa berubah). Selector penting:
   - panel voice: `button.voice-chip`, nama `span.voice-name`, tombol tutup
     `aria-label="Close panel"`;
   - style: `button[aria-label="Style"]`, preset `span.preset-label`, textarea
     bebas `.daikon-custom-style-textarea`;
   - editor: kartu `.create-dialog-card`, `Ctrl+Enter` untuk Run.
   - Ambil menu yang **terlihat** (lebar > 0); ada banyak `mat-menu` sisa 0×0.
6. **Kembalikan folder ke keadaan bersih** setelah selesai: tidak ada file
   probe (`_probe*.py`), `gagal.png`, `__pycache__`, atau WAV percobaan di akar.
7. **Jangan ubah `--text`** dengan memecah speech block; kirim teks utuh dalam
   satu blok.

## Checklist cepat

```bash
# sebelum generate (tanpa kuota)
.venv/bin/python session.py
.venv/bin/python tts.py --help

# generate
.venv/bin/python tts.py --text-file narasi.txt --voice Elio --style Narration --out out/hasil.wav

# cek hasil
.venv/bin/python - <<'PY'
import wave
w = wave.open("out/hasil.wav")
print(f"{w.getnframes()/w.getframerate():.1f}s {w.getnchannels()}ch {w.getframerate()}Hz {w.getsampwidth()*8}bit")
PY
```

Detail teknis otomasi & cara audio diambil ada di `references/teknis.md`.
