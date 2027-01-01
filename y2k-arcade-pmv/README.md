# `y2k-arcade-pmv` — Y2K Retro-OS & Arcade Pop-Art Kinetic PMV

Skill untuk menghasilkan video **Photo Music Video (PMV) 4:5 (1080×1350 HD / 2K / 4K @ 60fps)** yang **looping secara mulus (seamless loop)** dengan 10 dunia retro-OS & pop-art, tipografi stiker kinetik chunky, rack-focus bokeh blur, transisi whip-pan directional blur, dan **PopSFX** prosedural (whoosh, klik mouse, pop iOS, blip arcade).

## Contoh Hasil

### Contact Sheet (10 Scene)

![Preview 10 Scene y2k-arcade-pmv](./examples/preview-sheet.jpg)

### Video Demo (Compressed 544×680 @ 60fps, ~1.2 MB, Seamless Loop + PopSFX)

> Klik untuk memutar / mengunduh contoh video hasil render terkompresi 60fps: **[`examples/demo-preview.mp4`](./examples/demo-preview.mp4)**

---

## 10 Scene Koreografi (Default `19.60s`, Seamless Loop)

| # | Scene | Visual & Prop Utama |
| :- | :--- | :--- |
| **1** | **Floating iOS Orbit Card** | Kartu foto rounded di kanvas studio putih dikelilingi 8 ikon aplikasi iOS yang mengorbit + rack-focus bokeh. |
| **2** | **Windows 95 `Instagram.exe`** | Jendela beveled Windows 95 lengkap (`File Edit View Options Help`, `Back/Next`, strip filter `Mac '86` / `Apple II` / `CGA 4`, scrollbar, tab `Filter \| Edit`). |
| **3** | **3-Photo Collage + Hearts** | Kolase 3 foto bokeh + animasi garis hati merah hand-drawn (`stroke-dashoffset`) + stiker 3D `HEART` + 8-bit pixel heart. |
| **4** | **Graphic Poster + Pixel `START`** | Poster tipografi dengan vector bounding-box + tombol 3D pixel `START` yang diklik kursor pixel secara langsung. |
| **5** | **Tilted Eye-Strip Crop** | Strip sinematik miring fokus ke area mata (`eye_pos` bisa diatur) + pill bar lirik bertahap di atasnya. |
| **6** | **Classic iOS 6 SMS Chat** | Antarmuka iOS 6 Messages skeuomorphic (`AT&T`, gelembung hijau glossy, foto inline, bar `Text Message`). |
| **7** | **Retro Arcade Cabinet CRT** | Kabinet arcade merah/hijau neon, marquee `STAGE 01 · 108 BPM`, layar CRT berscanline + 3 pixel HP heart + dual joystick & tombol warna-warni. |
| **8** | **Pop-Art Sunbursts (2 Beat)** | **8A**: Sunburst teal/cream/merah berputar + selempang diagonal emas full-bleed. **8B**: Sunburst emas/cream + bingkai komik merah marun. |
| **9** | **Dreamcore Sky Polaroid** | Langit Frutiger Aero, awan lembut, bukit hijau, 3 bunga aster bergoyang + bingkai Polaroid/Mac miring + pixel heart. |
| **10** | **Vintage Beige CRT in Wildflower Field** | Monitor CRT beige retro (`Heldoch`, tombol power + LED hijau) di padang bunga liar, lirik menari rapi di bezel atas/bawah, lalu **whip-pan mulus kembali ke Scene 1 (`t = 0.00s`)**. |

---

## Cara Pakai Cepat

1. Siapkan 6–8 foto unik + audio lagu di folder kerja terpisah (mis. `/root/reels/proyek-kamu/`), lalu salin [`examples/demo.spec.json`](./examples/demo.spec.json) sebagai `spec.json`.
2. Cek visual cepat seluruh scene dalam ~4 detik sebelum render penuh:

```bash
python3 /root/skills/y2k-arcade-pmv/scripts/build.py /root/reels/proyek-kamu/spec.json \
  --snap 0.55,1.10,2.55,3.55,4.70,5.60,6.85,7.75,11.20,13.45,15.55,18.20
```

3. Render video sesuai target ukuran & kualitas:

```bash
# Hemat ukuran untuk chat/preview cepat (720x900 @ 30fps, CRF 26, AAC 112k)
python3 /root/skills/y2k-arcade-pmv/scripts/build.py /root/reels/proyek-kamu/spec.json --compact --fps 30

# Master HD 4:5 (1080x1350 @ 60fps + PopSFX + auto contact sheet)
python3 /root/skills/y2k-arcade-pmv/scripts/build.py /root/reels/proyek-kamu/spec.json --res hd --fps 60

# Master 4K 4:5 (2160x2700 @ 60fps)
python3 /root/skills/y2k-arcade-pmv/scripts/build.py /root/reels/proyek-kamu/spec.json --res 4k --fps 60
```

## Preset Resolusi & Ukuran

| Preset / Flag | Dimensi (4:5) | Cocok Untuk |
| :--- | :--- | :--- |
| `--res preview` | `544×680` | Draft gerak super cepat & ringan |
| `--compact` | `720×900` (CRF 26, AAC 112k) | Share cepat / ukuran file kecil (~1–1.5 MB) |
| `--res tiktok` | `720×900` | Rasio referensi standar TikTok |
| `--res hd` *(default)* | `1080×1350` | Master feed Instagram / TikTok tajam |
| `--res 2k` / `--res 4k` | `1440×1800` / `2160×2700` | Master resolusi tinggi |

Detail lengkap skema `spec.json`, slot foto, dan PopSFX lihat di [`SKILL.md`](./SKILL.md) dan [`references/choreography-spec.md`](./references/choreography-spec.md).
