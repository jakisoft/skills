---
name: apple-ui-pmv
description: >-
  Creates 4:3 60fps Apple-UI & Social-OS aesthetic Photo Music Videos (PMV) with
  7 continuous choreographed scenes (macOS Desktop + AirDrop popup, Apple Music
  "Your Library" grid, Deep Burgundy Glass Player collage, White Circular beat
  bridge, 3D Instagram Profile grid, Dark-mode 3D Instagram Stories carousel,
  and Burgundy 5-card curved Photo Fan finale), real 16-bar audio FFT
  visualizers, and procedural ClearSFX (whooshes + UI clicks). Use this skill
  whenever the user asks to make an aesthetic PMV, macOS/iOS UI photo music
  video, Instagram/Spotify/AirDrop motion edit, or a video styled like the
  "Stuck — LANY" 4:3 60fps Apple-UI PMV.
---

# Apple-UI / Social-OS Aesthetic PMV (`apple-ui-pmv`)

Turn a curated photo set + song clip into a silky **4:3 (1440×1080 HD / 2K / 4K) @ 60fps** editorial Photo Music Video with real 16-bar FFT audio visualizers and synthesized studio **ClearSFX** (transition whooshes + tactile Apple UI clicks).

## Bundled Files

- [scripts/build.py](./scripts/build.py) — Zero-dependency Python 3 CLI: photo pool validator (`--allow-cycle` guard), 16-bar Goertzel FFT extractor, procedural ClearSFX synthesizer, audio mixer, and QA contact-sheet generator.
- [scripts/render.mjs](./scripts/render.mjs) — Deterministic Playwright + Chromium → `ffmpeg` pipe renderer (`stills`, `--slice`, 30/60fps, HD/2K/4K).
- [templates/template.html](./templates/template.html) — 7-scene continuous-motion HTML/CSS/SVG engine with `Inter` + `Instrument Serif Italic` webfonts.
- [references/choreography-spec.md](./references/choreography-spec.md) — Exact 7-scene timeline, match-cut photo-slot mapping, color tokens, and ClearSFX timing reference.
- [examples/demo.spec.json](./examples/demo.spec.json) — Ready-to-copy JSON spec template.

---

## Workflow (Always Follow This Order)

### 1. Prepare a Working Folder & Assets

Keep project specs, photos, audio, and outputs **outside** `/root/skills/` (for example `/root/reels/<project-name>/`):

- **Photos**: Collect **8–10 unique curated photos** of the subject/muse (sharp portraits, candids, smile/gesture shots). `build.py` enforces a minimum of 8 unique photos by default to prevent obvious repetition across the 7 scenes; pass `--allow-cycle` only if the user explicitly wants to reuse fewer photos.
- **Album Cover**: 1 square cover art image (`cover.jpg`). If omitted, slot 0 is used as fallback.
- **Song Audio**: `.mp3`, `.wav`, or `.m4a` trimmed to a clean musical phrase (default `28.0s`, or set `audio_start` + `duration` in `spec.json`).
- **Face-Safe Framing**: Portraits default to `object-position: "50% 22%"` so heads are never cropped. Override per photo via `{"src": "...", "pos": "50% 15%"}`.

### 2. Write `<project>.spec.json`

Start from [examples/demo.spec.json](./examples/demo.spec.json). Key fields:

| Field | Purpose |
| :--- | :--- |
| `title`, `artist`, `album` | Displayed in Library mini-player, Burgundy Glass Player, White Bridge, and Finale Dynamic Island pill. |
| `duration`, `audio`, `audio_start` | Total clip length (default `28.0s`) and offset into source song. All 7 scenes scale proportionally, or override exact timestamps via `scenes: { s1_end, s2_end, ... }`. |
| `cover`, `photos` | Square album art + 8–10 photos (see slot map in [choreography-spec.md](./references/choreography-spec.md)). |
| `profile` | `handle`, `avatar` (photo index or path), `posts`, `followers`, `following`, `airdrop_sender`, `library_cards` (6 lowercase titles), `story_times` (4 strings). |
| `lyrics` | `scene1_prefix`, `scene1_accent`, `scene2_accent`, `scene3_accent`, `scene4_whisper`, `scene7_caption`, `scene7_finale`. |
| `theme` | Optional hex overrides for desktop sage, library alabaster, burgundy gradient, dark void, and accent red. |
| `sfx` | `{ "enabled": true, "whoosh_gain": 0.24, "click_gain": 0.34 }` — disable with `--no-sfx`. |

### 3. Fast Visual Gate — Render All 7 Scene Stills First (~4 seconds)

Never render a full 60fps master blind. Always inspect stills across all 7 scenes first:

```bash
python3 /root/skills/apple-ui-pmv/scripts/build.py /root/reels/<project>/spec.json \
  --snap 0.8,2.6,6.5,11.0,13.9,15.8,20.4,25.5
```

Open the generated PNGs in `*.snaps/` and verify:
1. No face/head clipped in any frame (adjust `pos` on specific photo entries if needed).
2. `Instrument Serif Italic` lyrics and `Inter` UI chrome render cleanly with zero overflow.
3. Match-cut pairs align cleanly: Photo `[1]` bridges Scene 1 → Scene 2, Photo `[5]` bridges Scene 2 → Scene 3, Photo `[7]` bridges Scene 5 → Scene 6.

### 4. Motion Slice Check (Optional, Recommended Before 4K/60fps)

Render a 5–6 second slice at 30fps to confirm transition feel & ClearSFX balance:

```bash
python3 /root/skills/apple-ui-pmv/scripts/build.py /root/reels/<project>/spec.json \
  --slice 8.5-15.0 --fps 30 --res hd
```

### 5. Render the 60fps Master + Auto Contact Sheet

```bash
# 4:3 HD Master (1440x1080 @ 60fps + ClearSFX + real 16-bar FFT)
python3 /root/skills/apple-ui-pmv/scripts/build.py /root/reels/<project>/spec.json --res hd --fps 60

# 4:3 4K Master (2880x2160 @ 60fps)
python3 /root/skills/apple-ui-pmv/scripts/build.py /root/reels/<project>/spec.json --res 4k --fps 60
```

### 6. Final QA Checklist

1. Inspect the auto-generated `*.sheet.jpg` (4×3 contact sheet) — verify zero black flashes, zero broken images, balanced typography, and clean outro fade.
2. Verify output streams with `ffprobe`: `yuv420p`, `bt709`, target FPS (`60/1`), AAC stereo audio (`44100 Hz`), matching audio/video duration with zero silent tail.
3. If the user wants custom scene tweaks (extra overlays, different dock icons, custom color world), copy [templates/template.html](./templates/template.html) into the project directory, point `"template": "./template.html"` in `spec.json`, and edit the local copy so the shared skill stays clean.
