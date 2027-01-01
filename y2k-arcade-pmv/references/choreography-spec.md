# Y2K Arcade Pop-Art PMV — Choreography, Slot Map & PopSFX Reference

Complete technical specification of the 10-scene seamlessly looping 4:5 kinetic PMV engine in `templates/template.html` and `scripts/build.py`.

## 1. Ten-Scene Master Timeline (Default `19.60s`, Seamless Loop)

All timestamps scale proportionally when `spec.duration != 19.60`, or can be pinned to exact song downbeats via `spec.scenes`:

| Scene | Default Window | Visual World | Kinetic Lyrics & Rack-Focus Choreography |
| :--- | :--- | :--- | :--- |
| **S1 — Floating iOS Orbit** | `0.00s – 0.78s` | Clean white studio + centered rounded portrait card (`P[0]`) surrounded by 8 orbiting iOS app icons (App Store, Photos, Settings, FaceTime, Safari, Phone, Wallet, Messages) | Opens razor-sharp at `0.00s` (seamless loop anchor!), pulls into dreamy bokeh blur (`0.14s`) as `i` / `see` / `you` + `!?` pop sharp in foreground, then snaps sharp as Win95 chrome expands around `P[0]`. |
| **S2 — Win95 `Instagram.exe`** | `0.78s – 2.88s` | Classic beveled Windows 95 app window (`Instagram.exe`, navy title bar, `File Edit View Options Help`, `Back` / sun / `Next`, 4-filter bottom strip `Mac '86`, `Apple II`, `CGA 4`, scrollbar, `Filter | Edit`) | Sharp window with bright green `looking` badge (`0.80s–1.42s`); pulls into bokeh blur (`1.45s`) for `got that` (+ bouncing blue dot), `little` (charcoal) + `cute` (yellow), and `thing` (royal blue) while previous line dims. Exits via **horizontal whip-pan right**. |
| **S3 — 3-Photo Collage + Hearts** | `2.88s – 3.88s` | White studio collage of 3 softly blurred rounded photos (`P[0]` top-left, `P[2]` bottom-left, `P[1]` large right hero) | Hand-drawn crimson heart outline strokes itself (`stroke-dashoffset`) while `cuz` (red badge) `in my` + huge 3D `HEART` + bouncing **8-bit pixel heart** stack center. Exits via crisp **white zoom flash**. |
| **S4 — Graphic Poster + START** | `3.88s – 5.08s` | Pure white editorial graphic poster canvas | `LET` inside a **vector bounding box** with 4 corner handles + live cursor nudging it → `THE` (red) → `GA-` (gold) `MES` (green) → `BEGIN` (white on green banner) → **3D Pixel `START` button** gets clicked by a gliding pixel cursor! Exits via **vertical whip-pan up**. |
| **S5 — Tilted Eye-Strip Crop** | `5.08s – 5.98s` | Pure white minimalist canvas with a bold tilted (`-2.5deg`) horizontal close-up eye strip (`P[2]` / `eye_photo`) gently zooming in | Dark navy-slate pill bar builds cleanly above the strip: `lihat` (white) `mata` (orange) `kamu` (white). Exits via snappy **zoom-blur morph**. |
| **S6 — Classic iOS 6 SMS Chat** | `5.98s – 7.22s` | Authentic skeuomorphic iOS 6 Messages app (glossy steel header `AT&T`, contact name, glossy lime-green outgoing bubbles + inline photo bubble `P[2]`, bottom `Text Message` bar) | Softly blurred UI (`blur(7px)`) while `I'm feelin'` (slate-blue badges) and `the HEAT` (coral-red badges) pop sharp; snaps crisp right before **horizontal whip-pan right** into the arcade! |
| **S7 — Retro Arcade Cabinet** | `7.22s – 9.48s` | Full-bleed crimson-red & neon-green arcade cabinet, glowing terminal marquee `STAGE 01 · 108 BPM`, curved CRT screen (`P[3]`) with scanlines & 3 pixel HP hearts, foreground 3D red control deck with dual ball-top joysticks & convex colorful buttons | CRT screen pulls bokeh blur on lyric hits and snaps sharp between phrases: `you're a NERD !?` → `but I can't` → `def- / eat`. Joysticks tilt & buttons pulse subtly on beats. Exits via **vertical whip-pan**. |
| **S8 — Pop-Art Sunbursts (2-Beat)** | `9.48s – 13.88s` | **8A (`9.48–11.58s`)**: Rotating teal/cream/rust carnival sunburst + rounded framed card (`P[4]`). **8B (`11.58–13.88s`)**: Rotating warm gold/cream sunburst framed by deep crimson diagonal bars + cream-bordered card (`P[5]`) | **8A**: `cuz I CHOOSE` → sharp reveal `YOU` → `FIRST` (teal badge) → `BABY` on full-bleed **diagonal gold sash**. **8B**: `gonna LOVE` → sharp reveal `YOU` → `BACK !?` + `BABY`. Exits via **vertical whip-pan up**. |
| **S9 — Dreamcore Sky Polaroid** | `13.88s – 15.92s` | Sunlit Frutiger Aero blue sky with soft clouds, rolling green grassy hills, 3 swaying white daisies, tilted white minimalist Polaroid/Mac frame (`P[6]`) | `asal- / kan` → `bisa !? / jaga` over blurred photo → photo snaps crystal sharp as `HATI` + **8-bit pixel heart** pop above the top Polaroid bezel. Exits via **zoom-blur cut**. |
| **S10 — Beige CRT in Flower Field + Loop** | `15.92s – 19.60s` | Surreal vintage beige CRT computer monitor (`Heldoch` badge, power LED) nestled in a vivid sunlit wildflower meadow (fluffy clouds + pink/white/yellow daisies) framing `P[7]` inside the recessed CRT screen | Blurred intro (`15.95–16.95s`): `ni xian` / `SHUO` (+ pink daisy sticker) / `ai WO`. Sharp hero (`17.00–18.80s`): lyrics dance cleanly along **top & bottom monitor bezels** (`wo ken ding` above, `yong yuan` / `ai NI` below) leaving the face 100% clear! At `19.12s–19.60s`, **high-speed horizontal whip-pan right** lands directly on Scene 1 (`0.00s`) for an invisible infinite loop! |

---

## 2. Photo Pool Slot Assignment (`photos[0..7]`)

| Slot | Where It Appears | Recommended Shot Type |
| :--- | :--- | :--- |
| `photos[0]` | **Seamless Loop Anchor**: S1 Orbit Card · S2 Win95 `Instagram.exe` Hero · S3 Collage Top-Left · S10 Loop Return | Iconic cozy/charismatic close-up (hoodie, strong gaze) |
| `photos[1]` | S2 Filter Strip #2 · S3 Collage Large Right Hero | Bright smiling mid-shot portrait |
| `photos[2]` | S2 Filter Strip #3 · S3 Collage Bottom-Left · **S5 Eye-Strip Crop** (unless `eye_photo` set) · S6 SMS Inline Photo | Close-up where both eyes sit cleanly horizontally |
| `photos[3]` | S2 Filter Strip #4 · **S7 Arcade Cabinet CRT Screen** | Playful selfie (glasses / mirror selfie / cute pout) |
| `photos[4]` | **S8A Teal/Red Sunburst Card** | Expressive candid pose (red/warm accent clothing pops nicely!) |
| `photos[5]` | **S8B Gold/Crimson Sunburst Card** | Peace-sign / cheerful pose against clean wall |
| `photos[6]` | **S9 Dreamcore Sky Polaroid** | Soft daylight portrait / braided hair / pastel top |
| `photos[7]` | **S10 Vintage Beige CRT Monitor Hero** | Calm editorial mid-shot (framed cleanly inside square CRT) |

---

## 3. PopSFX Procedural Audio Specification

Synthesized cleanly in `scripts/build.py` (44.1 kHz stereo WAV, zero external Python deps):
- **Whip-Pan Whooshes**: High-velocity bandpass-swept stereo air bursts at S2→S3, S4→S5, S6→S7, S7→S8A, S8B→S9, and S10→S1 seamless loop wrap.
- **Pop-Art Lyric & UI Ticks**: Crisp short pitch-bent sine + micro-transient pops on key graphic reveals (Win95 window snap, pixel heart pop, mouse clicking `START`, iOS 6 SMS send chime, Arcade coin/button blip, and daisy/heart pops).

---

## 4. Resolution Presets (4:5 Vertical Portrait)

- Logical Stage: `1080×1350` (`4:5`, exact TikTok / Instagram Feed portrait ratio).
- `--res preview` → `544×680` (`dpr = 0.504`) — ultra-fast draft
- `--res tiktok` → `720×900` (`dpr = 0.667`) — exact reference dimensions
- `--res hd` → `1080×1350` (`dpr = 1.0`, default) — crisp social master
- `--res 2k` → `1440×1800` (`dpr = 1.333`)
- `--res 4k` → `2160×2700` (`dpr = 2.0`) — ultra-sharp 4K master
