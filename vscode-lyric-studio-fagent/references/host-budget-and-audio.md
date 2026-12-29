# Host Budget, Audio Intake & Alignment Pitfalls

Read this before planning a render or sourcing audio on a box without a GPU.

## Render budget (measured, 4 vCPU, headless Chromium + SwiftShader)

| Canvas | Per frame | 48.4s @ 60fps (2904 frames) |
|---|---|---|
| 1080×1920 | 4.1–4.5 s | ~3.3 h |
| 720×1280 | 2.1–2.3 s | ~95 min |
| 540×960 | 1.4 s | ~70 min |

- **The cost is per-frame overhead, not pixel count.** Dropping to 540p only buys ~3× while area drops 4×, and setting `blurAmount: 0` / `monitorFx: 0` changes nothing measurable. Do not spend time tuning shader knobs to make a CPU render fast.
- **CDP payload transfer is not the bottleneck.** A loop that seeks and encodes eight frames inside one `page.evaluate` costs the same per frame as one evaluate per frame, so batching calls does not help.
- **Default: 720p60 then upscale.** Render `WIDTH=720 HEIGHT=1280 FPS=60`, then `ffmpeg -i master.mp4 -vf "scale=1080:1920:flags=lanczos,unsharp=5:5:0.5:5:5:0.0" -c:v libx264 -crf 16 -preset fast -pix_fmt yuv420p -c:a copy -movflags +faststart master_1080p60.mp4` (~4 min) and feed that to `tiktok_prep.mjs`. Announce the trade instead of silently shipping soft pixels or making them wait seven hours.
- **If sharpness is the complaint, switch axes: native 1080p at 30 fps beats 720p60 upscaled.** 1080×1920 at 30 fps costs the same per frame as 1080p60 — only half the frames — so a 30 s clip is ~60 min and the text stays crisp. Upscale the timeline with `-vf fps=60` (frame duplication) before `tiktok_prep.mjs`; for typing-text content the duplication is invisible, and camera moves should already be `float`/`zolly` with no `whip` transitions at 30 fps.
- **A 48 s 1080p120 master is not reachable on a 4 vCPU box.** Say the number out loud and pick a smaller target; do not start a render that will not finish.
- **Always set `FRAME_FORMAT=jpeg`** when using the bundled renderer. `toDataURL('image/png')` on a 1080×1920 canvas measured ~5.2 s on its own.
- Report progress from the renderer's own `Rendered N/M | ... | X fps` lines; the growing MP4 size is not a reliable progress signal (mostly-black OLED footage compresses far smaller than expected).

## Audio intake when YouTube refuses

YouTube answers `Sign in to confirm you're not a bot` for every `player_client` (`tv`, `web_safari`, `android_vr`, `ios`, `mweb`, `web_embedded`) from a datacenter IP, with or without `--js-runtimes deno` and over IPv4 or IPv6. Public Invidious/Piped instances return 403/410/521.

### Ladder (stop at the first rung that yields the official master)

1. **Officially supplied file** — if the user hands over an mp3, use it. Nothing beats it and it ends the whole argument about tempo.
2. **Music catalog preview APIs** — free, no key, and the audio is the licensed master:
   - Deezer: `https://api.deezer.com/search?q=<artist>+<title>` → `preview` **must be used in full, including the `?hdnea=...` signature** (a truncated URL returns a ~278-byte stub that ffprobe rejects), plus `duration` to confirm it is the real track.
   - iTunes: `https://itunes.apple.com/search?term=<artist>+<title>&entity=song&limit=5&country=ID` → `previewUrl` (`.m4a`, ~259 kbps) and `trackTimeMillis`. The `country` param matters; without it the same query returns zero rows.
   - Previews are 30 s and **each service picks a different excerpt** — Deezer handed back the pre-chorus, iTunes the chorus hook. Transcribe the preview and check which lines it actually contains before committing to a clip plan.
3. **SoundCloud through yt-dlp** (fallback only) — `yt-dlp --flat-playlist --print "%(uploader)s|%(duration)s|%(webpage_url)s" "scsearch8:<artist> <song>"`, then `-x --audio-format wav --audio-quality 0` on the best candidate. Treat every result as a possible *different edit*.
   - **The official artist account is often the one that refuses**: the artist's own upload returns `ERROR: [soundcloud] <id>: This video is DRM protected`. When it does, take a re-upload whose duration sits closest to the catalog duration (a 322.8 s re-upload against a 326.5 s official track is the same arrangement; the 377 s and 408 s hits are the slowed/reverb edits). Verify duration with `ffprobe` and BPM with `extract_audio_beats.mjs` before cutting anything.
   - A full-length re-upload is what makes a **longer bed** possible: with the whole track you can cut any window, so the edit no longer has to fit inside a 30 s preview. That is the fix when the user says the clip feels rushed — reach for a full track instead of stretching a preview.

### Verify the master before you author a single line

Fan re-uploads change the arrangement and often the speed. Compare the candidate against the catalog facts:

- **BPM**: `node scripts/extract_audio_beats.mjs --input <file> --start 0 --duration 40 --outdir /tmp/x` and compare with the official preview. Same song at a different BPM is a sped-up/slowed re-upload — the user hears it instantly as "tempo gak sesuai".
- **Structure**: transcribe the first 45 s. An upload that opens on the chorus, or contains verses absent from the LRCLIB text, is a re-edit, not the record.
- If the ladder only reaches a 30 s preview, say so plainly and build the edit on the hook it actually contains; do not stretch a re-upload to cover a 48 s chorus.

Verify before cutting:
1. The artist/track identity comes from LRCLIB (`fetch_lyrics.mjs` prints `Track: <artist> - <title>`). If the user names a specific artist, show them that line — a fan re-upload is acceptable audio, an unverified artist is not.
2. A re-upload is often a different edit (a 192 s upload whose chorus starts at 0.00 vs a 226 s official lyric video). Never assume LRCLIB timestamps transfer; run Whisper on the actual file and locate the chorus from its word timings.

## faster-whisper on a box with a new PyAV

`faster-whisper` 1.2.x calls `av.open(..., metadata_errors="ignore")`, which PyAV 19 removed — `TypeError: open() got an unexpected keyword argument 'metadata_errors'`. Old PyAV will not build on Python 3.14. Wrap instead of pinning:

```python
import sys, runpy
import av
_open = av.open

def _patched_open(*args, **kwargs):
    kwargs.pop("metadata_errors", None)
    return _open(*args, **kwargs)

av.open = _patched_open
script = sys.argv[1]
sys.argv = sys.argv[1:]
runpy.run_path(script, run_name="__main__")
```

Run the kit's `scripts/transcribe_lyrics.py` through that wrapper.

## Alignment pitfalls that cost a full re-run

- **Do not pass official lyrics as `--prompt` to the `small` model on a short clip.** It hallucinates filler (`MUELLER`, `roportion`, merged tokens like `lagiTiada`). Running `small` with no prompt on the cut audio produced clean per-word timings that matched the vocal exactly.
- **No model is trustworthy over instrumental.** On a 30 s preview whose first ten seconds carry no vocal, `small` invented the hook — three identical `Do you think I've forgotten` segments at 0.0 / 5.0 / 9.7 s — and the times looked plausible enough to author against. Run `medium` on the same file: it found the real onset at 10.08 s and the bridge at 31.38 s. The tell is a repeated segment landing on a quiet stretch, or the same phrase three times at even spacing.
- `medium` with the prompt merges words across line breaks (`temaniKu`, `sendiriKupastikan`) and is slower on CPU. Prefer `small` without a prompt, then hand-map the sung lines onto the timings — **except when the clip opens with instrumental**, where `medium` on the plain file is the model that gets the onset right.
- **Gate every run on the level profile**, not on the model name: `python3 scripts/check_audio_head.py <project>/assets/edit.wav` prints 2 s bins in dB. If the first transcribed word sits in a bin below about -40 dB, that word is hallucinated — fix the audio or the model before authoring a single `tok(...)`.
- **Never derive timings by arithmetic shift.** Subtracting an offset from a transcript taken on a *different* build of the audio ("medium said 10.08, the pad is 10.2, so 0.59 works") leaves every word a fraction late — measured 0.2–0.6 s, worst on the last line, and the user hears it as "timing ketik lirik dan suara ga pas sama sekali". Re-run the transcription on the exact `assets/edit.wav` that the renderer will mux, and copy those numbers straight into `tok(...)`; the cost is three minutes, the cost of the shift is a full re-render.
- Validate the transcript against `official_lyrics.txt` before authoring; if a line is missing or garbled, re-run rather than inventing token times.

## Clip prep

- **When the user says the edit is too fast, lengthen the audio, do not speed up the typing.** Cut a *later* window of the full track (e.g. start 145 s into a 322 s master and run 45 s) and build the ending on music that is still playing: lyrics finish around 38 s, terminal dive holds ~3 s, credit block types ~2.7 s, fade 1.5 s. Those trailing lyrics do **not** have to be visualized in code — the sung words carry the bed while the camera is on the terminal. Aim for `0.8–1.5 s` per sung word; that spacing is what reads as "tidak buru-buru".
- **Budget the longer cut honestly**: native 1080p30 is ~0.24 fps, so 31 s is ~60 min and 45 s is ~95 min. State the new ETA when the duration grows; the user prefers the wait over a cramped edit.
- **Cut the video to the music, not the other way round.** A preview that is 30 s long cannot carry a 35 s edit: the terminal beat lands in silence and the user reports the audio dying before the picture. Build `edit.wav` as `0.3 s pad + full track + ~0.9 s tail`, set `META.duration` to that exact length, and place the terminal dive in the final 2–3 s while the song is still playing. Only loop or fade-extend the track when the outro genuinely needs more time than the source has.
- **Pad 0.4 s of silence in front** (`ffmpeg -f lavfi -t 0.4 -i anullsrc=r=44100:cl=stereo -i src.wav -filter_complex "[0:a][1:a]concat=n=2:v=0:a=1"`) so the `async function` signature can type before the first vocal instead of clipping the chorus onset or breaking the no-line-overlap rule.
- **`concat` plays its inputs in order — a tail written in the head order silently wrecks the whole edit.** Building the outro tail as `-f lavfi -t <tail> -i anullsrc -i song.wav -filter_complex "[0:a][1:a]concat"` puts the silence *first*: the vocal then starts at 0:10 and every authored timestamp is 10 s early, which the user reports as "suara baru ada di detik 10, lirik dan lagu ga pas tempo nya". Write the music as input 0 and the silence as input 1, then prove the result with `python3 scripts/check_audio_head.py <project>/assets/edit.wav` — a head that reads silent is a bad concat, not a quiet master.
- Cut with `extract_audio_beats.mjs --start/--duration` — it owns the `edit.wav`/`edit.mp3`/`edit_envelopes.json` triple and the fades. Do not hand-cut `edit.wav` first; the script writes the same filename and refuses an in-place overwrite.

## Choreography gate gotchas

- `LINE_OVERLAP` fires on consecutive code lines, so a blank `{ blank: true }` line between them does not reset it — retime the earlier line's last token to end before the next line starts.
- Keep brace counts equal: an `if (...) {` opened in a body line needs a closing `}` line placed before the final frame, and indentation may only step +2 into brace lines.
- `TOOLTIP_MIN`, `GHOST_MIN`, `SELECT_MIN` and friends are hard errors, not warnings; count them from the lint JSON before assuming the file is done.
- `DURATION_LONG` above 45 s is a warning only — an 8-line chorus at 48 s passes, just say why it is long.

## Assembly: concatenate, do not overlay across the timeline

- **Never `tpad` + `overlay` a still across a whole 1080p60 timeline.** Cloning the last frame and compositing a card PNG over ~40 s measured ~30 min of encoding on 4 vCPU; the same deliverable via clips finishes in minutes. Frame it as: encode the master to the delivery fps (`-vf fps=60 -c:v libx264 -preset veryfast`), encode the still as its own short clip (`-loop 1 -framerate 60 -t 2 -i card.png -f lavfi -t 2 -i anullsrc=...`), then `printf "file 'main60.mp4'\nfile 'card_clip.mp4'\n" > concat.txt` and `ffmpeg -f concat -safe 0 -i concat.txt -c copy`. The concat copies streams, so audio length must already match — pad the master's audio with `-af apad=whole_dur=<total>`.
- **`avg_frame_rate` from the concat is fractional** (`19568640/326323`) while `r_frame_rate` stays `60/1`; that is fine for upload, but if a flat `60/1` is required re-encode once with `-fps_mode cfr -r 60`.
- **Grain is the bitrate.** Per-frame noise on 1080p pushes CRF 17 output toward 90 MB for 80 s; a CRF 25–26 delivery pass lands ~20–30 MB.

## Probe the host before committing to a length

- **The published rate is a best case, not a promise.** Under host load the software-WebGL engine has measured ~0.02 fps at 1080×1920 (43 s per frame) — a 60 s clip would be 20+ hours. Render 4 frames spread across the timeline and time them before promising anything.
- **A 2D-canvas engine is 50–100× cheaper** and is the right fallback for hybrid code→photo cuts: mock the VS Code chrome (title bar, tabs, breadcrumb, gutter, minimap, status bar, terminal) in 2D, bake photo grading once per image into an offscreen canvas, and keep per-frame work to drawImage + text.
- **Capture the canvas, not the page.** Playwright screenshots composite through the software rasterizer and add tens of seconds per frame; `canvas.toDataURL('image/png')` right after `__seek(t)` in one `page.evaluate` reads the drawing buffer directly.
- **When the outro lives inside the code there is nothing to overlay** — the cheapest and best-looking assembly is `fps=60` plus the opening `drawtext` stamp, then straight to `tiktok_prep.mjs`. Prefer designing the ending that needs no compositing step.
