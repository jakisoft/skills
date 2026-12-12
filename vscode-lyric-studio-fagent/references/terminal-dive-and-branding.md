# Terminal Dive Legibility & Brand Lockup

The last three seconds decide whether the edit reads as professional or as a blurry black frame. Both jobs here are done on the finished render.

## Framing the terminal panel (measured geometry)

Engine facts, so the numbers are not guesses:

- `termTop = wyToShell(-485)`; the shell canvas is 4 px per world unit (`SHELL_H / IDE_H = 3072 / 768`).
- Panel rows sit at `termTop + 104 + row * 46` shell px — the tab strip is only `termTop + 44`.
- Camera target is `lookY + panBiasY`, so the same `panBiasY` frames a different panel row depending on which code line is active.

What that means in practice:

- `panBiasY: -215 … -245` with `dist: 245–268` centres the **tab strip**. The rendered frame shows `DEBUG CONSOLE` and one warning line — the output rows are below the frame or smeared past the bottom. This is the single most common "terminal is blurry / nothing visible" complaint.
- **Use `dist: 320–330`, `panBiasY: -330`, `panBiasX: -6`** to centre the panel body. Verified frame at that setting reads all three rows: `warn ln 5: ts(6133) …`, `~/bahagia-lagi → bun run bahagia-lagi.ts`, `error ln 8: bahagia is not defined`.
- **Drop `META.blurAmount` to ~0.55** (and `monitorFx` ~0.7) when a terminal beat exists. The default `1.45` bloom smears 22–25 px terminal type into an unreadable glow. Bloom is for lyric heroes, not for console output.

### Calibrate instead of guessing

Patch the terminal shot's `panBiasY`/`dist`, reload `?capture=1`, `window.__seek()` to a moment where `TERMINAL_LOGS` rows exist, screenshot, and read the PNG back. Sweep three or four values, pick the one that shows the tab strip **and** the typed rows, then bake it in. Never ship a dive you have not read back.

Read the frame back with pixels, not with a vision critic. When the question is whether a thin glyph (`//`, `{`, `}`) is in frame, an image model answers about the composition instead — measure it: extract the still (`ffmpeg -ss <t> -i render.mp4 -frames:v 1 f.png`) and with PIL take the leftmost and rightmost column above a brightness threshold across the text band. A healthy frame keeps ≥40 px of margin on both sides. Sweep `dist` / `trackX` / `panBiasX` over three or four candidates and keep the one that clears the threshold — `trackX ≈ 0.2` with `panBiasX ≈ 0` fits a short comment line at `dist 265`, while caret-following values (`trackX 0.9`) crop the head of the line off.

**Prove the harness before trusting a negative result.** Two runs whose `choreography.js` differed by a deliberate marker (`XX studio` vs `// studio`) came back **byte-identical**, which nearly got recorded as "the engine strips `//`" — the page had served the cached module. Launch a fresh browser instance per variation and `ffmpeg`/PIL-diff the two PNGs: identical pixels mean the edit never reached the page, not that the glyph is missing. Only after a diff shows the marker change is a framing read-out meaningful.

### Pad the line head — camera settings alone do not fix the crop

The camera anchors on the caret, so the visible window hangs off the **end** of the line. At the macro distances the lint allows for close-ups (`dist 212–265`) the first **1–4 glyph columns fall outside the frame whatever `trackX` / `panBiasX` you choose**; going past `dist 280` to widen the window trips `FLAT_CAMERA`. Measured failures at `dist 262`, `trackX 0.24`, `panBiasX 0`: a `// credits` line rendered as bare `credits`, and `TERMINAL_LOGS` prefixes arrived as `rn` (from `warn`) and `rror` (from `error`) — the user reads that as "the watermark is missing" and "the terminal is unreadable".

So bake the padding into the text, not the camera:

- **Comment lines**: give them a four-space `comment` token before the slashes — `tok('    ', 'comment', t0, t0 + 0.08)` then `tok('//', 'punct', …)` then the words. The crop then eats margin instead of glyphs. Two spaces is not enough; four survives the widest macro.
- **Terminal rows**: pad the `prefix` strings inside `TERMINAL_LOGS` — `'    warn  '`, `'   error '`, `'  ~/about-you → '`, `'  ✓ '` — so the label word starts clear of the frame edge.
- **Re-check after any change**: the padding belongs to the token text, so a later edit to `LINES` can silently unhook it. Capture the beat, crop the text band, and read the **first four to six characters of every line** before the full render. Confirm with the ink-column measurement above; a vision critic describes the composition and will swear a clipped `//` is "not in the image" when it is simply one column off-frame.

## Camera rules the lint enforces (author to these, not to taste)

- `FLAT_CAMERA`: lyric close-ups must sit at `dist 212–265`. Only the autocomplete pullback (`345–385`) and the terminal dive/outro may leave that band.
- `WANDERING_CAMERA`: `panBiasY` must stay within ±12 on lyric shots; the deep negative values exist only for the terminal beat.
- `SLOW_CAMERA_PACING`: no gap larger than 2.5 s between shots; `JERKY_CAMERA` fires under 0.30 s.
- `LINE_TOO_LONG`: the 42-char limit **includes the indent** — a 39-char line at `indent: 4` is 43 and fails. Drop the indent or split the line.

## Ending in beats (terminal → credits → stamp → card)

With ~4 s or more of tail, build the outro as beats instead of one held shot. This is the shape that survived a single end card being called "penutup masih kurang" **and** the ASCII-wordmark card that replaced it being rejected in turn as "gaya penutupan ascii Jaky tersebut, yg itu jelek" — so the settled ending is beats 1–3 plus a pull-out, with no card at all:

1. **Terminal dive** — `bun run <title>.ts` types, one glitch hit, `✓ done — 0 errors` (framing numbers above).
2. **Credit block in the code** — comment-only lines typed after the terminal **or during the instrumental gap / bridge**, roughly 1 s per row: a `credits` banner, then `song` / `edit` / `studio` / `thanks` rows carrying artist, handle and `jaky.dev`. Comment-only lines are excluded from `codeWords`, so they cost no lyric coverage and cannot trip `LYRICS_PARAPHRASED`. When the source audio is a 30 s preview there is no room for a post-song credit roll — put the block in the gap instead and keep the terminal for the last two or three seconds of music.
3. **Final terminal stamp** — dip back into the panel for one `✓ build finished — jaky.dev · @jakisoft` row.
4. **Wide pull-out + fade** — `snapOut` to the wide monitor shot and fade out over the last ~0.6 s, leaving the code as the last thing on screen. **Do not cap it with an ASCII-wordmark card.** The JAKY block-art sign-off is the one element the user has rejected by name; [`scripts/end_card.py`](./scripts/end_card.py) is opt-in only, for a request that literally asks for an end card.

Rules this ordering breaks when ignored:

- **A dive must exist inside the final 6 s** (`panBiasY <= -180`, `dist 240–270`) while a `TERMINAL_LOGS` row is on screen, or `MISSING_TERMINAL_DIVE` fails the gate. Appending credits after a dive that sits 10 s before the end deletes it from that window — beat 3 exists to put one back.
- **Give the credits real time.** A row that types in under 0.4 s reads as a glitch; ~1 s each. Keep the slashes out of the typing race by making them their own token, otherwise they are invisible at macro zoom:

```js
tok('//', 'punct', 33.45, 33.55),
            tok(' song    ', 'comment', 33.55, 33.85),
            tok('The 1975 — About You', 'comment', 33.85, 34.90, { hero: 1.20 }),
```

- **Never buy the tail with silence.** Padding the timeline past the end of the track is what the user named as the defect twice: the outro plays mute and he reports "pas mau ke terminal audio udah ga ada, seharusnya ada". Where a 30 s preview is the only source, keep the whole timeline about one second longer than the music (`0.3 s pad + full track + ~0.9 s tail`) and schedule the outro beats so they land **while the song is still playing** — credits during the instrumental gap or the bridge, terminal dive across the final 2–3 s, pull-out and fade on the last bar. The video ends when the song ends; there is no silent epilogue. If the outro truly needs more time than the source has, loop or fade-extend the track and say so, rather than going quiet.
- **A dive must exist inside the final 6 s**

## Brand lockup — diegetic, not stamped

Two rejected attempts set the rule: a corner watermark reads as a sticker, and a plain centred `jaky.dev` drawtext closing reads as default. The accepted shape puts the handle inside the fiction.

- **Watermark = a code cameo.** During an instrumental gap, type `// wm: @jakisoft` then `// built by jaky.dev` as ordinary `comment`-coloured tokens, at `indent: 4` inside the block, with a `hero` glow on the handle so it lands. Comment-only lines are excluded from the lyric-coverage metric (`codeWords` skips `isCommentOnly` lines), so the cameo never trips `LYRICS_PARAPHRASED` and needs no lyric words. Give them 2.5–3 s each — a fast scroll past them reads as a glitch.
- **Opening card** (drawtext, 0.2–1.9 s): `@jakisoft · jaky.dev`, `fontsize 52`, white, alpha ramps in over 0.3 s and out over 0.5 s, parked at `y=h-330` so it never sits on the code.
- **Closing is the pull-out, not a card.** Draw the last line, pull the camera wide and fade; the credits block already carries `jaky.dev` and `@jakisoft`, so a separate sign-off graphic adds nothing a user has not already called ugly.
- **Pacing**: the terminal beat holds ≥1.2 s after the command finishes; if a card ships it stays up ≥3 s with a 0.8 s fade-in. All of that has to fit inside the music — size `META.duration` to `edit.wav` (pad + track + short tail), not to a tail of silence, or the ending plays mute.

Working filter shape:

```bash
FF=<project>/assets/CascadiaCode.ttf
ffmpeg -y -i master.mp4 -vf "\
drawtext=fontfile=$FF:text='@jakisoft · jaky.dev':fontsize=52:fontcolor=white:x=(w-text_w)/2:y=h-330:alpha='if(lt(t,0.2),0,if(lt(t,1.6),1,max(0,(1.9-t)/0.3)))'\
" -c:v libx264 -crf 20 -c:a copy delivered.mp4
```

For the end card, overlay a full-frame PNG instead of drawing text: `ffmpeg -i branded.mp4 -loop 1 -i closing_card.png -filter_complex "[1:v]format=rgba,fade=t=in:st=31.9:d=0.8:alpha=1[card];[0:v][card]overlay=0:0:enable='gte(t,31.9)'"`. Building the card itself is a PIL job — see the next section.

Validate the lockup on a 2 s slice before running the full pass — `-ss 0.6 -i test.mp4 -frames:v 1` then read the PNG; a `-ss` past the slice end silently writes a 0-byte file and looks like an encoder failure.

## Designed end card (`scripts/end_card.py`) — opt-in only

**Do not reach for this by default.** The ASCII wordmark sign-off was explicitly rejected ("gaya penutupan ascii Jaky tersebut, yg itu jelek"); the default ending is the in-code credits plus a wide pull-out. Only build a card when the user asks for one, and keep the ASCII block art out of it unless they ask for that specifically.

When a card *is* wanted, run `python3 scripts/end_card.py <out.png> [--font <ttf>]` to render a 1080×1920 terminal-window sign-off: macOS title bar with `jaky.dev — zsh`, prompt `~/jaky-dev → bun run <slug>.ts`, a wordmark painted with a magenta→cyan gradient plus bloom, `// @jakisoft · jaky.dev`, `✓ done — 0 errors`, `exit 0` with a block cursor, hairline rule above the brand block, scanlines and a vignette. Composite it with the concat route in [host-budget-and-audio.md](./references/host-budget-and-audio.md) — an `overlay` held across the timeline costs half an hour on a CPU-only box.

Why PIL and not drawtext: the card needs the ASCII art gradient, bloom, chrome and scanlines the engine's `drawtext` cannot produce, and it must be re-generatable when the song changes. Keep the top of the content block near 33 % of the frame — a card whose ink stops at 60 % reads as a mockup that ran out of content, so anchor the bottom with `exit 0` + cursor.

Design rules the critique loop settled — apply before rendering the card:

- **A chroma split must be full-saturation and thin.** Translucent duplicates behind the wordmark read as a faded sticker; offset copies in `#FF2D95` / `#22E0FF` at ~10 px, screened behind the live gradient glyphs, read as deliberate displacement.
- **Anchor the brand block.** A hairline rule above `jaky.dev` plus `exit 0` and a block cursor at the bottom stop the panel reading as a screenshot that ran out of output.
- **Balance the stack.** Land the wordmark top near 33 % of the frame so top and bottom margins sit within a few percent — content that stops at 60 % reads as unfinished centring.
- **Stay inside the app's fiction.** Terminal chrome, mono type and syntax colours are what make the card feel designed; a floating centred brand in a system font is the "default dan jelek" rejection.

Validate the card as a still before rendering the video; then overlay it on the finished master rather than inside the scene.

## Delivery sizes

- Full TikTok HD master and a smaller share copy both belong in the reply. Re-encoding the 1080p master at `-crf 22` lands a mostly-black 48 s edit around 20 MB — small enough to send straight through Telegram (bot uploads choke near 50 MB), while the 74 MB `tiktok_prep` output stays on disk as the archive copy.
