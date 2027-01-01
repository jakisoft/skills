# /root/skills

Hub skill animasi. Ini **tempat file aslinya hidup**; Hermes dan tool lain membacanya lewat symlink.

Isi:

- **11 skill animasi** dari upstream `claude-animation-skills` (Artem Novitckii, MIT)
- **vscode-lyric-studio-fagent** (lyric / kinetic typography untuk VS Code)
- **ai-studio-tts** (TTS Google AI Studio lewat browser Camoufox)
- **kit/** — engine bersama yang dipakai semua skill animasi
- **docs/** — dua gambar contoh (`skills.jpg`, `five-styles.jpg`)
- **LICENSE** — MIT, lihat bagian Lisensi

## Hubungan dengan Hermes

```
~/.hermes/skills/creative/<nama>  ->  /root/skills/<nama>   (symlink)
~/.hermes/skills/media/ai-studio-tts -> /root/skills/ai-studio-tts (symlink)
~/.hermes/skills/kit              ->  /root/skills/kit       (symlink)
```

Hermes tetap melihat semuanya sebagai skill biasa (scanner mengikuti symlink). Edit file di `/root/skills`; perubahan langsung terbaca di Hermes, tidak perlu copy ulang.

Peringatan: `rm -rf symlink` menghapus link-nya saja, tapi `rm -rf symlink/` (pakai slash di akhir) bisa ikut menghapus isi target. Hati-hati.

## Daftar skill

### Quick skills (spec JSON kecil -> mp4)

Semua pakai pola: tulis `<nama>.<skill>.json`, jalankan `build.py`, keluar `<nama>.<skill>.mp4` (1080x1920, 30 fps) plus `<nama>.<skill>.sheet.jpg` (contact sheet dengan safe area Instagram). 2D sekitar 10 detik, 3D sekitar 1,5 menit.

| Skill | Yang dibuat | Contoh |
|---|---|---|
| `graph` | Line graph minimal dengan angka count-up di ujung garis | `/graph 0 to 100K followers in 9 months: 1.2K, 2.1K, 3.4K, 5K, 9K, 24K, 51K, 78K, 100K` |
| `minimalistic-graphics` | Line art hitam-putih, tangga garis rambut dan satu titik yang melompat naik | `/minimalistic-graphics every step feels small until you look back` |
| `map-route` | Rute 3D di kota putih, pin drop, kartu ETA, kartu tujuan | `/map-route home to the gym, 2.8 km, 9 minutes` |
| `breakdown` | Exploded view 3D, tiap part dapat leader line dan label | `/breakdown my phone, every part labelled` |
| `dan-koe` | Line art hitam-putih ala Dan Koe: satu titik tumbuh jadi pohon pilihan | `/dan-koe one choice, then the next` |
| `kurzgesagt` | Space flat-vector, planet bergaya Kurzgesagt dengan label | `/kurzgesagt do all the planets fit between Earth and the Moon?` |
| `low-poly` | 3D era PS1/N64: pixel chunky, vertex goyang, dithering, caption kuning kecil | `/low-poly the dog who waited at the station for 10 years` |
| `minecraft` | Voxel blocky: cottage dibangun blok demi blok, tekstur 16x16 prosedural | `/minecraft build a tiny cottage block by block` |

### Engine skills (reel explainer penuh)

Butuh sesi kerja, bukan satu perintah: copy project contoh, tulis script, buat/ambil voiceover, timing caption per kata, tulis shot di code, cek still, render.

| Skill | Yang dibuat |
|---|---|
| `stick-figure` | Explainer stick-figure 9:16, 30–45 s. Dunia kartun terang, wajah besar, whip transition, caption 1–2 kata, musik + SFX dari code. Contoh lengkap: pirate reel 37 s. |
| `zach-d-films` | 3D cartoon "what if" explainer 9:16, three.js. Slow-motion impact, red force ripple, caption 1–3 kata mengikuti voiceover. Contoh: armour vs arrow 29 s. |
| `zach-3d-films` | Alias dari `zach-d-films` (nama yang dipakai di reel). |
| `3d-stickman` | Cerita kartun: stickman 2D berkepala kacang di dunia 3D berwarna, three.js di Remotion. 9:16/16:9, sampai 10 menit, MP4 2K, VO + naskah. |
| `robmotion-by-ridwan-tamami` | Gaya "game showcase" avatar balok plastik ala Roblox, Remotion + React Three Fiber, caption kuning sinkron VO. |
| `rid-animations` | Kartun edukasi 2D flat dua tokoh tetap (pria berpeci + wanita berhijab), panel infografis, VO + naskah. |
| `documentary` | Dokumenter "Arsip Noir" gaya berkas arsip, Remotion. VO + naskah atau topik saja. |
| `teknika-3d-v1` | Penjelasan teknik 3D: bangunan/infrastruktur dibelah, anotasi menyala, kamera sinematik, Remotion + three.js. |

Lima skill terakhir rakitan sendiri: masing-masing membawa `engine/` sendiri (Remotion), tidak memakai `kit/` bersama. `node_modules` tidak ikut disertakan, jadi install dulu di `engine/` saat pertama dipakai (lihat `SKILL.md` masing-masing).

### Lainnya

| Skill | Yang dibuat |
|---|---|
| `vscode-lyric-studio-fagent` | Video lyric / kinetic typography bertema coding VS Code (OLED melengkung 3D). |
| `apple-ui-pmv` | Video PMV estetis 4:3 60fps bergaya Apple-UI & Social-OS (macOS Desktop + AirDrop, Your Library, Burgundy Glass Player, White Bridge, Instagram Grid, 3D Stories Carousel, 5-Card Photo Fan), 16-bar FFT nyata + ClearSFX. |
| `y2k-arcade-pmv` | Video PMV 4:5 60fps seamless-loop bergaya Y2K Retro-OS & Arcade Pop-Art (iOS Orbit, Win95 `Instagram.exe`, 3-Photo Collage + Heart, Poster + Pixel START, Eye-Strip Crop, iOS 6 SMS, Arcade CRT, 2-Beat Sunbursts, Dreamcore Sky Polaroid, Vintage Beige CRT Flower Field), chunky kinetic lyric stickers, rack-focus bokeh, whip-pan + PopSFX. |
| `ai-studio-tts` | TTS suara natural (WAV 24 kHz mono) via Google AI Studio "Gemini Flash TTS": browser Camoufox login Google + proxy, pilih voice (`Elio`, `Fola`, ...), style preset/teks bebas, tag emosi inline (`<sigh>`, `<whispering>`). Login noVNC on-demand saat sesi habis. |

## Struktur

```
/root/skills/
  README.md                    <- file ini
  kit/                         engine bersama
    anim.py                    fill template, render, snapshot, contact sheet
    words.py                   word timing dari voiceover (Parakeet, lokal)
    setup.sh / setup.ps1       setup sekali jalan (three.js, Playwright, GSAP, HyperFrames)
    fonts/                     Inter, Inter Tight, Poppins, JetBrains Mono, Montserrat, Lora (OFL)
    models/                    Kokoro voice, Parakeet timing, voices-v1.0.bin
    node_modules/              three, playwright, @fontsource  (jangan diedit manual)
    vendor/                    library pihak ketiga
  <skill>/
    SKILL.md                   instruksi yang diikuti agent: langkah, spec, aturan rasa
    build.py                   spec.json -> template.html -> HyperFrames -> mp4
    template.html              animasinya (GSAP, atau three.js untuk 3D)
  stick-figure/engine/         canvas engine, tools voice + timing, make.sh, reel pirate contoh
  zach-d-films/engine/         three.js engine (people, props, effects, renderer), short armour contoh
```

## Kebutuhan

- **ffmpeg**, **Node.js 18+**, **Python 3.9+** (voice butuh Python 3.10–3.13)
- Model voice dan timing sudah ada di `kit/models/`, tidak perlu download ulang
- Di upstream, setup dijalankan dengan `./install.sh` (link ke `~/.claude/skills` + setup kit). Di sini kit sudah terpasang; kalau perlu setup ulang: `bash kit/setup.sh`.

## Cara pakai

Quick skill:

```bash
cd /root/skills/graph
cat > /tmp/demo.graph.json <<'EOF'
{ "title": "0 to 100K followers", "points": [1200, 2100, 3400, 5000, 9000, 24000, 51000, 78000, 100000] }
EOF
python3 build.py /tmp/demo.graph.json
```

Spec lengkap tiap skill ada di `SKILL.md`-nya (field wajib, field opsional, DEFAULTS di `build.py`).

Engine skill: baca `SKILL.md` dulu, lalu ikuti `make.sh` di project contoh (`stick-figure/engine/`, `zach-d-films/engine/`).

## Editing

- **Aturan rasa / langkah agent**: edit `SKILL.md` di skill terkait.
- **Tampilan animasi**: edit `template.html` (spec masuk sebagai `const SPEC = __SPEC__`).
- **Default spec**: edit `DEFAULTS` di `build.py`.
- **Jangan edit** `kit/node_modules/` atau `kit/vendor/` manual; update lewat `kit/setup.sh` atau upstream.
- **Tambah skill quick baru**: salin folder yang paling mirip (mis. `graph`), rename, sesuaikan `SKILL.md` + `build.py` + `template.html`, lalu `ln -s /root/skills/<nama> ~/.hermes/skills/creative/<nama>`.
- **Simpan spec dan hasil render** di folder kerja sendiri (mis. `/root/reels/<project>/`), jangan di dalam skill, biar hub tetap bersih.
- **Jangan pindahkan skill keluar dari `/root/skills`** tanpa membawa `kit`; `build.py` mencari kit lewat `HERE.parents[1] / 'kit'`.

## Upstream & Lisensi

MIT, dibuat oleh [Artem Novitckii](https://novitckii.com) untuk repo [claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills). Repo lokal lamanya sudah dihapus; update dari GitHub bila perlu.

- [HyperFrames](https://github.com/heygen-com/hyperframes) (HeyGen) merender quick skills
- [three.js](https://threejs.org), [GSAP](https://gsap.com), [Playwright](https://playwright.dev)
- Voice: [Kokoro](https://github.com/thewh1teagle/kokoro-onnx); word timing: NVIDIA Parakeet via [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx)
- Font: Inter, Inter Tight, Poppins, JetBrains Mono, Montserrat, Lora (SIL OFL 1.1, lihat `kit/fonts/OFL-*.txt`)
- `zach-d-films` meniru gaya short Zack D. Films, tidak berafiliasi.
