---
name: y2k-arcade-pmv
description: >-
  Creates 4:5 (1080×1350 HD / 2K / 4K) 60fps Y2K Retro-OS & Arcade Pop-Art
  Kinetic Typography Photo Music Videos (PMV) with 10 seamlessly looping
  choreographed scenes (Floating iOS Orbit Card, Windows 95 Instagram.exe,
  3-Photo Collage + Hand-Drawn Red Heart + Pixel Heart, Graphic Design Poster +
  Pixel START Button, Tilted Eye-Strip Crop, Classic iOS 6 SMS Chat, Retro
  Arcade Cabinet CRT + Joysticks, 2-Beat Pop-Art Rotating Sunbursts, Dreamcore
  Frutiger Aero Sky Polaroid, and Vintage Beige CRT Monitor in a Wildflower
  Field looping seamlessly back to Scene 1), chunky pop-art lyric stickers,
  rack-focus bokeh blur, whip-pan transitions, and procedural PopSFX (whooshes,
  UI clicks, arcade pops, mouse click). Use this skill whenever the user asks to
  make a Y2K / retro-OS / Windows 95 / iOS 6 / arcade / dreamcore CRT aesthetic
  kinetic lyric PMV, or a 4:5 seamless-loop photo music video with chunky pop
  sticker typography.
---

# Y2K Retro-OS & Arcade Pop-Art Kinetic PMV (`y2k-arcade-pmv`)

Turn a curated photo set + song clip + lyric phrases into a punchy **4:5 (1080×1350 HD / 2K / 4K) @ 60fps** seamlessly looping Photo Music Video packed with retro UI worlds (Windows 95 `Instagram.exe`, iOS 6 SMS, Arcade CRT, Dreamcore Polaroid, Beige CRT in a wildflower field), chunky pop-art sticker typography, rack-focus bokeh pulls, whip-pan transitions, and synthesized **PopSFX**.

## Bundled Files

- [scripts/build.py](./scripts/build.py) — Zero-dependency Python 3 CLI: photo pool validator (`--allow-cycle` guard), audio beat/RMS envelope extractor, procedural PopSFX synthesizer (whip-pan whooshes + tactile pop/click/arcade SFX), audio mixer, and 4×3 QA contact-sheet generator.
- [scripts/render.mjs](./scripts/render.mjs) — Deterministic multi-worker Playwright + Chromium → `ffmpeg` pipe renderer (`stills`, `--slice`, 30/60fps, `preview`/`hd`/`2k`/`4k`).
- [templates/template.html](./templates/template.html) — 10-scene continuous-motion + seamless-loop 4:5 HTML/CSS/SVG engine with bundled offline `Poppins Black/Bold`, `Archivo Black`, `Pixelify Sans`, `Inter`, and `JetBrains Mono`.
- [references/choreography-spec.md](./references/choreography-spec.md) — Exact 10-scene timeline, photo slot mapping (`photos[0..7]`), lyric slot schema, rack-focus blur rhythm, and PopSFX cue table.
- [examples/demo.spec.json](./examples/demo.spec.json) — Ready-to-copy JSON spec template with full 10-scene lyric & UI defaults.

---

## Workflow (Always Follow This Order)

### 1. Prepare a Working Folder & Assets

Keep project specs, photos, audio, and outputs **outside** `/root/skills/` (for example `/root/reels/<project-name>/`):

- **Photos**: Collect **6–8 unique curated photos** of the subject (sharp portraits, close-up eyes shot for Scene 5, playful glasses/selfie for Arcade Scene 7, bright portraits for Sunburst & CRT scenes). `build.py` enforces a minimum of 6 unique photos by default; pass `--allow-cycle` if reusing fewer photos intentionally.
- **Song Audio**: `.mp3`, `.wav`, or `.m4a` trimmed to a crisp musical loop (default `19.60s`, or set `audio_start` + `duration` in `spec.json`).
- **Face-Safe & Eye-Strip Framing**: Portraits default to `object-position: "50% 22%"`. For **Scene 5 (Eye-Strip Crop, `photos[2]` or `eye_photo`)**, set `eye_pos` (default `"50% 34%"`) so both eyes sit dead-center inside the tilted horizontal strip!

### 2. Write `<project>.spec.json`

Start from [examples/demo.spec.json](./examples/demo.spec.json). Key fields:

| Field | Purpose |
| :--- | :--- |
| `duration`, `audio`, `audio_start`, `bpm` | Clip duration (default `19.60s`), source song offset, and BPM displayed in Arcade HUD (`STAGE 01 · 108 BPM`). All 10 scenes scale proportionally, or pin exact boundaries via `scenes`. |
| `photos` | Array of 6–8 photo paths (or `{"src": "...", "pos": "50% 20%"}`). See slot map in [choreography-spec.md](./references/choreography-spec.md). |
| `eye_photo`, `eye_pos` | Optional dedicated photo index/path + `object-position` for Scene 5's tilted eye-strip crop. |
| `ui` | Retro UI labels: `win95_title` (`Instagram.exe`), `win95_filters` (4 labels), `sms_contact`, `sms_top_bubble`, `sms_bottom_bubble`, `arcade_stage` (`STAGE 01 · 108 BPM`), `crt_brand` (`Heldoch`). |
| `lyrics` | Structured per-scene kinetic lyric phrases (S1–S10) — swap effortlessly for English, Indonesian, Mandarin/pinyin, or mixed lyrics! |
| `sfx` | `{ "enabled": true, "whoosh_gain": 0.28, "pop_gain": 0.34, "click_gain": 0.38 }` — disable with `--no-sfx`. |

### 3. Fast Visual Gate — Render All 10 Scene Stills First (~4 seconds)

Never render a full 60fps master blind. Inspect stills across all 10 scenes first:

```bash
python3 /root/skills/y2k-arcade-pmv/scripts/build.py /root/reels/<project>/spec.json \
  --snap 0.55,1.10,2.45,3.55,4.70,5.60,6.85,7.70,9.10,10.55,12.25,13.40,15.50,16.70,18.20,19.45
```

Open the generated PNGs in `*.snaps/` and verify:
1. No face/head clipped; Scene 5's tilted eye-strip centers cleanly on the eyes (adjust `eye_pos` if needed).
2. Kinetic lyric stickers have crisp black outlines, readable contrast, and stay inside safe margins.
3. Scene 10 (`18.20s`) keeps the subject's face inside the CRT bezel unobstructed while lyrics sit cleanly on top/bottom bezels, and `19.45s` whips seamlessly back into Scene 1 (`0.00s`).

### 4. Motion Slice Check (Optional, Recommended Before 4K/60fps)

Render a 5-second slice at 30fps to verify rack-focus bokeh timing, whip-pan speed, and PopSFX balance:

```bash
python3 /root/skills/y2k-arcade-pmv/scripts/build.py /root/reels/<project>/spec.json \
  --slice 3.5-9.6 --fps 30 --res preview
```

### 5. Render the 60fps Master + Auto Contact Sheet

```bash
# Compact social/chat share MP4 (720x900 @ 30fps, CRF 26, AAC 112k — ultra-small file)
python3 /root/skills/y2k-arcade-pmv/scripts/build.py /root/reels/<project>/spec.json --compact --fps 30

# 4:5 HD Master (1080x1350 @ 60fps + PopSFX + seamless loop)
python3 /root/skills/y2k-arcade-pmv/scripts/build.py /root/reels/<project>/spec.json --res hd --fps 60

# 4:5 4K Master (2160x2700 @ 60fps)
python3 /root/skills/y2k-arcade-pmv/scripts/build.py /root/reels/<project>/spec.json --res 4k --fps 60
```

### 6. Final QA Checklist

1. Inspect the auto-generated `*.sheet.jpg` (4×3 contact sheet) — verify zero black flashes, zero clipped text, crisp rack-focus transitions, and balanced exposure across all 10 worlds.
2. Verify output streams with `ffprobe`: `yuv420p`, `bt709`, `1080x1350` (or target res), target FPS (`60/1`), AAC stereo audio (`44100 Hz`), matching audio/video duration.
3. For custom scene styling (custom stickers, extra beat cuts, custom monitor label/palette), copy [templates/template.html](./templates/template.html) into your project folder, set `"template": "./template.html"` in `spec.json`, and edit the local copy so the shared skill stays pristine.
