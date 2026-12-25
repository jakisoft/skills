# Detail teknis internal

Dokumen ini untuk agent yang perlu memodifikasi atau men-debug skill. Tidak
dibaca otomatis; baca bila troubleshooting atau ingin mengubah otomasi.

## Struktur file

```
SKILL.md               # instruksi skill (parameter, voice, style, tag, kuota)
aistudio.py            # loader .env + builder Camoufox (proxy, profil, geoip)
tts.py                 # CLI utama: isi teks -> Run -> tangkap audio -> WAV
extract_audio.py       # PCM audio/l16 -> WAV (modul + CLI)
session.py             # cek sesi login lokal (baca cookies.sqlite, tanpa browser)
login_ai_studio.sh     # VNC login on-demand (Xvfb/x11vnc/websockify/Caddy)
login_browser.py       # bagian browser dari login_ai_studio.sh
requirements.txt       # camoufox[geoip]
.env.example           # contoh konfigurasi
references/teknis.md   # dokumen ini
```

Folder runtime (dibuat saat setup/pakai, tidak dibawa di zip):
`.venv/`, `.env`, `profile/`, `logs/`, `out/`, `gagal.png`.

## Alur generate (`tts.py`)

1. `check_session(profile)` membaca `profile/cookies.sqlite` lokal.
   Valid = cookie `SID`, `__Secure-1PSID`, `__Secure-3PSID` ada, nilai >10
   karakter, belum kedaluwarsa.
2. Bila invalid dan bukan `--no-vnc`: jalankan `login_ai_studio.sh` di
   subprocess (sesi baru), cetak lokasi `logs/login.log`, poll sesi tiap 5
   detik sampai valid atau timeout, lalu kirim SIGINT ke grup proses agar trap
   `cleanup` mematikan VNC.
3. Buka `https://aistudio.google.com/generate-speech?model=<model>` via
   Camoufox headless, proxy dari `PROXY_URL`, profil persisten.
4. Daftarkan listener `page.on("response")` untuk URL yang mengandung
   `MakerSuiteService/GenerateContent`; body disimpan ke
   `window.__ttsBodies` di halaman.
5. `dismiss_overlays` hapus cookie bar; `open_composer` klik kartu
   `.create-dialog-card` lewat JS; `fill_text` isi textarea; `pick_voice`;
   `set_style`; kirim `Ctrl+Enter`.
6. Loop tunggu: `grab_network_audio` → `extract_audio.parse_body` (PCM base64
   → WAV), fallback `grab_audio_element` (data URI `<audio>`).
7. Error API (body < 2 KB) diparse oleh `api_error`; `account_problem` map ke
   "akun Google belum terverifikasi" / "kuota/limit habis" → exit `5`.
8. Jika 25 detik tanpa respons > 2 KB, kirim ulang `Ctrl+Enter` maksimal 3×.

## Format respons audio

Respons `GenerateContent` (`application/json+protobuf`) berisi:

```json
["audio/l16; rate=24000; channels=1", "<base64 PCM 16-bit>", "..."]
```

`extract_audio.py` mengambil header `audio/l16`, rate/channels, lalu
menggabungkan semua chunk base64 menjadi PCM dan membungkus header RIFF/WAVE.

Halaman AI Studio tidak menyediakan audio yang bisa diunduh langsung: elemen
`<audio>` berisi PCM tanpa header (durasi terbaca ~0.03 detik) dan tombol
Download tidak memicu event download. Karena itu audio diambil dari body
respons.

## Selektor UI yang penting (mudah berubah)

| Tujuan | Selektor / cara |
|---|---|
| Kartu editor | `.create-dialog-card` → `.click()` via JS |
| Textarea speech block | `textarea` pertama; fokus via JS; tag `<` diisi via DOM |
| Panel voice | `button.voice-chip`; nama di `span.voice-name`; tutup `aria-label="Close panel"` |
| Tombol Style | `button[aria-label="Style"]` |
| Preset style | `span.preset-label` di `mat-menu` yang terlihat (`width > 0`) |
| Style bebas | `.daikon-custom-style-textarea` di menu yang terlihat |
| Label style aktif | `.attribute-chip .chip-label` |
| Label voice aktif | `.voice-chip-label` |
| Kirim Run | `Ctrl+Enter` di textarea |

Catatan: klik Playwright sering terhalang animasi `.composer-fade-in` atau
overlay, jadi banyak aksi memakai `el.click()` via `page.evaluate`. Ada banyak
`mat-menu` tersisa berukuran 0×0; selalu filter menu yang terlihat.

## Kenapa wajib proxy luar negeri

| Lokasi | Hasil |
|---|---|
| Server Indonesia | redirect `/docs/available-regions` |
| Proxy `region-ID` | "not available in your country" |
| Proxy `region-DE` | berfungsi |
| `SG`/`GB`/`NL`/`JP` (provider ini) | gagal konek |
| `US`/`AU` | didukung |

Provider proxy memuat kode negara di username (`...region-DE...`). `aistudio.py`
mem-parse `PROXY_URL` menjadi `{server, username, password}` untuk Camoufox.

`geoip_ok()` memeriksa apakah layanan IP publik bisa dihubungi; bila gagal,
geoip dimatikan untuk run tersebut agar tidak menggagalkan seluruh run.

## VNC login

`login_ai_studio.sh`:

- Cek sesi dulu (kecuali `--force` / `--stop`).
- Menyalakan hanya yang belum jalan: `Xvfb :101` (1600×1000×24),
  `x11vnc -display :101 -listen 127.0.0.1 -rfbport 5900`,
  `websockify --web /usr/share/novnc 6080 127.0.0.1:5900`.
- Blok Caddy sementara untuk `aistudio-<ip-dengan-tanda-minus>.sslip.io`; bila
  Caddy tidak tersedia memakai `http://<ip>:6080`.
- `login_browser.py` membuka browser headful di `:101`; selesai saat halaman
  AI Studio terbuka dan sesi valid, atau halaman `verify-account` melaporkan
  terverifikasi.
- Trap `INT/TERM/HUP` + `EXIT` memanggil `cleanup`: matikan layanan yang
  dinyalakan, hapus blok Caddy, hapus `logs/.vncpass`.

Proses dicari lewat scan `/proc/*/cmdline` (bukan `pgrep -f`) agar tidak
mencocokkan shell pemanggil sendiri.

## Keamanan

- `.env` = mode `600` (berisi kredensial proxy + password VNC).
- `profile/` dan `logs/` = mode `700`; `logs/login.log` = `600`.
- Jangan pernah menampilkan isi `.env`, cookie, atau `cookies.sqlite` ke output.
- `login_ai_studio.sh --stop` membersihkan sisa layanan VNC kapan pun.

## Menambah dukungan parameter

Lokasi edit:

- argumen CLI: `main()` di `tts.py`;
- pilih voice: `pick_voice()`;
- style: `set_style()`;
- model: target URL dibentuk di `main()` dari `--model`.

Setelah mengubah kode, jangan langsung generate untuk menguji (kuota 25/hari).
Lakukan cek statis (`python -m py_compile`, `bash -n`) dan uji hanya sekali
bila perlu.
