# Apple-UI PMV — Choreography, Slot Map & ClearSFX Reference

Detailed technical breakdown of the 7-scene continuous-motion engine in `templates/template.html` and `scripts/build.py`.

## 1. Seven-Scene Master Timeline (Default 28.0s)

All boundaries scale proportionally when `spec.duration != 28.0`, or can be pinned to exact song downbeats via `spec.scenes`:

| Scene | Default Window | Visual World | Signature Motion & Bridge |
| :--- | :--- | :--- | :--- |
| **S1 — macOS Desktop** | `0.00s – 5.20s` | Cool silver-sage desktop (`#d6dce0 → #a9b3b9`), translucent macOS Menu Bar, frosted floating Dock (7 icons) | Hero Photos window floats + heart pops red (`42%`), AirDrop card springs in (`27%`) & flips `Accept → Saved` (`56%`), Finder `Recent` + right Preview window (`P[1]`) slide in; camera pans right and **zooms directly through `P[1]`** into Scene 2. |
| **S2 — Your Library** | `5.20s – 9.80s` | Warm alabaster Apple Music / Spotify Light UI (`#f5f4f1`) | `P[1]` lands seamlessly as the left Featured Cover; live **16-bar red FFT** dances beside circular pause button; right pane shows `Your Library`, pills (`Playlists`), italic lyric (`• stay here`), and 3×2 photo grid. Camera glides diagonally across the grid, highlights card #6 (`P[5]`), and **accelerates into `P[5]`**. |
| **S3 — Burgundy Glass Player** | `9.80s – 13.40s` | Deep velvet burgundy spotlight (`#8f281f → #4e110d → #1a0404`) breathing subtly with RMS | Left frosted dark-glass Apple Music card with square `cover`, live **16-bar white FFT**, scrubbing progress bar, transport controls, `AirPlay` pill, and tucked peek photo (`P[7]`). Right collage carries `P[5]` directly from Scene 2 + italic lyric + tilted polaroid (`P[4]`). Exits via **high-velocity horizontal whip-pan right** with motion blur. |
| **S4 — White Circular Bridge** | `13.40s – 14.50s` | Crisp warm white (`#f4f4f2`) minimalist breathing beat | Centered circular photo (`P[3]`) pulsing subtly to RMS, 8-bar dark FFT + track title + whispered italic lyric above, artist + `♪` below. Sweeps cleanly out via **whip-pan right** into Scene 5. |
| **S5 — Instagram Profile Grid** | `14.50s – 18.00s` | Clean Instagram Web/App light UI tilted subtly in 3D perspective (`rotateY/rotateX`) | IG top bar, gradient Story-ring avatar, `@handle`, `Following` badge, post/follower stats, 3×2 crisp photo grid. Camera pans down and **dives straight into bottom-right tile (`P[7]`)**. |
| **S6 — Dark 3D IG Stories** | `18.00s – 22.80s` | Obsidian studio void (`#09090b`) | 4 consecutive vertical 9:16 IG Story cards (`P[7], P[8], P[9], P[3]`) arranged in 3D `perspective(1400px)` carousel with live segmented progress bars, avatar/handle/timestamps, `Send message` pill, and animated popping red hearts. Continuous overlapping camera glide across all 4 cards (zero dead stops), then pull-back bloom into Scene 7. |
| **S7 — Burgundy 5-Card Fan Finale** | `22.80s – 28.00s` | Bookend return to deep burgundy velvet spotlight | 5 curved polaroid-framed cards (`P[0], P[4], P[6] center, P[5], P[1]`) fan out symmetrically with staggered spring physics (`0°, ±7°, ±14.5°`). Center card carries italic micro-caption; bold white italic serif finale lyric + translucent **Dynamic Island Mini Pill** with album art & live **16-bar white FFT** rise cleanly before the 0.95s velvet fade to black. |

---

## 2. Photo Pool Slot Assignment (`photos[0..9]`)

Order your 8–10 photos intentionally for maximum visual storytelling and match-cut cohesion:

| Slot | Where It Appears | Recommended Shot Type |
| :--- | :--- | :--- |
| `photos[0]` | S1 Hero Center Window · S5 IG Tile 1 · S7 Outer-Left Fan | Bright, charismatic mid-shot (strong opener) |
| `photos[1]` | **Match-Cut Bridge**: S1 Right Preview Window → S2 Left Featured Cover · S7 Outer-Right Fan | Clean studio portrait / contrasty background |
| `photos[2]` | S1 Left Mini Card · S2 Grid #2 · S5 IG Tile 2 | Candid outdoor / coffee / lifestyle shot |
| `photos[3]` | S1 AirDrop Popup · S2 Grid #5 · S4 White Circular Avatar · S5 IG Tile 3 · S6 Story #4 | Warm laughing / candid smile close-up |
| `photos[4]` | S1 Finder Thumb · S2 Grid #4 · S3 Tilted Bottom Polaroid · S7 Mid-Left Fan | Aesthetic gallery / architectural mid-shot |
| `photos[5]` | **Match-Cut Bridge**: S2 Grid #6 ("stuck on you") → S3 Right Hero Collage · S7 Mid-Right Fan | Direct eye-contact smile or heart gesture |
| `photos[6]` | S1 Finder Thumb · S5 IG Tile 5 · **S7 Center Hero Polaroid** | Iconic signature pose (e.g. heart hands / sunset wide) |
| `photos[7]` | S3 Left Peek Card · **Match-Cut Bridge**: S5 IG Bottom-Right Tile → S6 Story #1 | Dramatic moody portrait (transitions light → dark cleanly!) |
| `photos[8]` | S2 Grid #1 · S6 Story #2 | Vertical-friendly standing/casual portrait |
| `photos[9]` | S2 Grid #3 · S5 IG Tile 4 · S6 Story #3 | Soft side-profile / atmospheric close-up |

---

## 3. Audio, 16-Bar FFT & ClearSFX Specification

- **16-Bar FFT (`extract_16bar_fft` in `build.py`)**:
  - Decodes the exact trimmed music window at 16 kHz mono PCM via `ffmpeg`.
  - Computes 16 logarithmically spaced Goertzel DFT frequency bands (`68 Hz → 6400 Hz`) with a 512-sample Hann window per video frame.
  - Applies 94th-percentile auto-gain + smooth asymmetric exponential attack/release so visualizers stay rhythmic across soft indie pop, acoustic ballads, or bass-heavy R&B.
- **ClearSFX (`synthesize_clear_sfx` in `build.py`)**:
  - **6 Airy Transition Whooshes**: Bandpass-swept stereo noise (`320 Hz → 2100 Hz → 380 Hz`) with smooth bell envelope at every scene transition (`s1_end` through `s6_end`).
  - **7 Tactile Apple UI Clicks/Pops**: Short pitch-bent sine + soft micro-transient (`32–48ms`) locked to:
    1. S1 AirDrop popup arrival (`s1 * 0.29`)
    2. S1 Hero Photos heart like (`s1 * 0.43`)
    3. S1 AirDrop `Accept → Saved` (`s1 * 0.56`)
    4. S2 Library card focus (`s1 + (s2 - s1) * 0.58`)
    5. S6 Story #1 heart tap (`s5 + s6_len * 0.16`)
    6. S6 Story #2 heart tap (`s5 + s6_len * 0.46`)
    7. S6 Story #4 heart tap (`s5 + s6_len * 0.84`)
  - Mixed cleanly with the song track via `ffmpeg` `amix` + `alimiter=limit=0.95` + AAC 256 kbps stereo (`44.1 kHz`).

---

## 4. Typography & Resolution Scaling

- **Logical Stage**: `1440×1080` (`4:3`).
- **Crisp Scaling via `deviceScaleFactor`**:
  - `--res preview` → `960×720` (`dpr = 0.667`) — ultra-fast motion draft
  - `--res hd` → `1440×1080` (`dpr = 1.0`) — sharp social/TikTok master
  - `--res 2k` → `2160×1620` (`dpr = 1.5`)
  - `--res 4k` → `2880×2160` (`dpr = 2.0`) — razor-sharp 4K master with zero CSS layout shifts
- **Fonts**: Local offline `Inter` (`500/600/700` from `/root/skills/kit/fonts/`) paired with local `Instrument Serif Italic` (`resources/fonts/InstrumentSerif-Italic.ttf`).
