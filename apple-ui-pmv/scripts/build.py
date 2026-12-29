#!/usr/bin/env python3
"""
apple-ui-pmv builder CLI — Zero external Python dependencies (stdlib + ffmpeg + node/Playwright).

Turns a spec.json + curated photos + song audio into a 60fps Apple-UI / Social-OS Aesthetic PMV
with real 16-bar FFT audio visualizers, studio ClearSFX (whooshes + UI clicks), and QA contact sheet.

Usage:
    python3 build.py <spec.json> [options]

Options:
    --snap 0.5,2.5,6.0,11.0,13.7,15.5,20.5,25.0   Render PNG stills only (fast visual check)
    --slice 0.0-6.0                                Render a short video slice (with synced audio)
    --fps 30|60                                    Override FPS (default from spec or 60)
    --res hd|2k|4k|WxH                             Override resolution (hd=1440x1080, 2k=2160x1620, 4k=2880x2160)
    --allow-cycle                                  Allow cycling photos if fewer than 8 unique photos supplied
    --no-sfx                                       Disable ClearSFX transition/click layer
    --crf 16                                       H.264 CRF quality (lower = higher quality, default 16)
    --out <path.mp4>                               Override output MP4 path
"""
import argparse
import json
import math
import os
import random
import shutil
import struct
import subprocess
import sys
import wave
from pathlib import Path

SKILL_DIR = Path(__file__).resolve().parents[1]
KIT_DIR = SKILL_DIR.parent / 'kit'
TEMPLATE_DEFAULT = SKILL_DIR / 'templates' / 'template.html'
RENDER_MJS = SKILL_DIR / 'scripts' / 'render.mjs'

RES_PRESETS = {
    'hd': (1440, 1080),
    '2k': (2160, 1620),
    '4k': (2880, 2160),
    'preview': (960, 720),
}

# Canonical 28.0s scene boundary ratios (all scale smoothly if duration != 28.0)
DEFAULT_SCENE_RATIOS = {
    's1_end': 5.20 / 28.0,   # macOS Desktop + AirDrop -> zoom into right window
    's2_end': 9.80 / 28.0,   # Apple Music / Spotify "Your Library" -> zoom bottom-right card
    's3_end': 13.40 / 28.0,  # Deep Burgundy Glass Player + Collage -> whip-pan right
    's4_end': 14.50 / 28.0,  # Minimalist White Circular Bridge -> whip-pan right
    's5_end': 18.00 / 28.0,  # 3D Instagram Profile Grid -> dive into bottom-right tile
    's6_end': 22.80 / 28.0,  # Dark 3D Instagram Stories 4-Card Carousel -> bloom into burgundy
    's7_end': 1.00,          # Deep Burgundy 5-Card Curved Photo Fan + Finale Pill
}

DEFAULTS = {
    'title': 'Stuck',
    'artist': 'LANY',
    'album': 'soft',
    'duration': 28.0,
    'audio': '',
    'audio_start': 0.0,
    'audio_fade_in': 0.12,
    'audio_fade_out': 1.10,
    'cover': '',
    'photos': [],
    'allow_cycle': False,
    'profile': {
        'handle': 'goyounjung',
        'avatar': 2,
        'posts': '712',
        'followers': '8.4M',
        'following': '142',
        'airdrop_sender': 'My iPhone',
        'library_title': 'Your Library',
        'library_cards': [
            'late afternoon',
            'little moments',
            'quiet hours',
            'gallery walk',
            'favorite smile',
            'stuck on you',
        ],
        'story_times': ['20m', '42m', '1h', '2h'],
    },
    'lyrics': {
        'scene1_prefix': 'I just got this',
        'scene1_accent': 'feeling',
        'scene2_accent': '• stay here',
        'scene3_accent': 'stuck on you',
        'scene4_whisper': 'stuck on you',
        'scene7_caption': 'still stuck on you',
        'scene7_finale': 'without you.',
    },
    'theme': {
        'desktop_bg_inner': '#d6dce0',
        'desktop_bg_outer': '#a9b3b9',
        'library_bg': '#f5f4f1',
        'burgundy_inner': '#8f281f',
        'burgundy_mid': '#4e110d',
        'burgundy_outer': '#1a0404',
        'white_bg': '#f4f4f2',
        'dark_bg': '#09090b',
        'accent_red': '#e84545',
    },
    'sfx': {
        'enabled': True,
        'whoosh_gain': 0.24,
        'click_gain': 0.34,
    },
    'output': {
        'width': 1440,
        'height': 1080,
        'fps': 60,
        'crf': 16,
    },
}


def run(cmd, capture=False):
    cmd_s = [str(c) for c in cmd]
    if capture:
        return subprocess.run(cmd_s, check=True, capture_output=True, text=True)
    return subprocess.run(cmd_s, check=True)


def deep_merge(base, override):
    out = dict(base)
    for k, v in (override or {}).items():
        if isinstance(v, dict) and isinstance(out.get(k), dict):
            out[k] = deep_merge(out[k], v)
        else:
            out[k] = v
    return out


def resolve_path(spec_dir: Path, raw: str) -> Path:
    p = Path(raw)
    return p if p.is_absolute() else (spec_dir / p).resolve()


def compute_scene_times(spec):
    dur = float(spec['duration'])
    custom = spec.get('scenes') or {}
    times = {}
    for k, ratio in DEFAULT_SCENE_RATIOS.items():
        times[k] = float(custom[k]) if k in custom else round(dur * ratio, 3)
    times['duration'] = dur
    return times


def normalize_photos(spec, spec_dir: Path, allow_cycle: bool):
    raw_photos = spec.get('photos') or []
    if not raw_photos:
        sys.exit('ERROR: spec.photos is empty. Provide at least 6-10 photo paths (8-10 recommended for zero duplicates).')

    parsed = []
    seen = set()
    for idx, item in enumerate(raw_photos):
        if isinstance(item, str):
            entry = {'src': item, 'pos': '50% 22%'}
        elif isinstance(item, dict) and item.get('src'):
            entry = {'src': item['src'], 'pos': item.get('pos', '50% 22%')}
            if 'caption' in item:
                entry['caption'] = item['caption']
        else:
            sys.exit(f'ERROR: invalid photo entry at index {idx}: {item!r}')
        full = resolve_path(spec_dir, entry['src'])
        if not full.exists():
            sys.exit(f'ERROR: photo file not found: {full}')
        entry['abs'] = full
        parsed.append(entry)
        seen.add(str(full))

    min_unique = 8
    if len(parsed) < min_unique and not allow_cycle:
        sys.exit(
            f'ERROR: only {len(parsed)} photos provided (minimum {min_unique} unique photos required to avoid visible repetition across 7 scenes).\n'
            f'Add more photos or pass --allow-cycle (or set "allow_cycle": true in spec.json) to explicitly cycle photos.'
        )

    # Expand to 10 logical slots deterministically (slot 0..9)
    slots = []
    for i in range(10):
        src_entry = parsed[i % len(parsed)]
        slots.append(dict(src_entry))
    return parsed, slots


def extract_16bar_fft(audio_path: Path, audio_start: float, duration: float, fps: int):
    """
    Extract real 16-bar logarithmic FFT energy + RMS per frame using pure Python Goertzel DFT.
    Zero external Python dependencies (uses ffmpeg to decode 16kHz mono s16le PCM).
    Returns dict: {"fps": fps, "bands": [[0..99]*16, ...], "rms": [0..99, ...]}
    """
    sr = 16000
    n_frames = max(1, int(round(duration * fps)))
    if not audio_path or not audio_path.exists():
        # Graceful synthetic rhythmic fallback when rendering silent/placeholder previews
        bands = []
        rms = []
        for f in range(n_frames):
            t = f / fps
            beat = 0.5 + 0.5 * math.sin(2 * math.pi * 1.9 * t) ** 2
            row = []
            for b in range(16):
                phase = math.sin(2 * math.pi * (0.7 + b * 0.23) * t + b * 0.8)
                v = int(max(8, min(95, (28 + 42 * beat + 20 * phase) * (1.0 - 0.025 * abs(b - 5)))))
                row.append(v)
            bands.append(row)
            rms.append(int(35 + 45 * beat))
        return {'fps': fps, 'bands': bands, 'rms': rms}

    cmd = [
        'ffmpeg', '-v', 'error',
        '-ss', f'{audio_start:.3f}',
        '-t', f'{duration:.3f}',
        '-i', str(audio_path),
        '-ac', '1', '-ar', str(sr),
        '-f', 's16le', 'pipe:1',
    ]
    proc = subprocess.run(cmd, check=True, capture_output=True)
    raw = proc.stdout
    n_samples = len(raw) // 2
    if n_samples == 0:
        return extract_16bar_fft(None, 0.0, duration, fps)
    samples = struct.unpack(f'<{n_samples}h', raw)

    # 16 logarithmically spaced center frequencies from 68 Hz to 6400 Hz
    f_min, f_max = 68.0, 6400.0
    freqs = [f_min * ((f_max / f_min) ** (i / 15.0)) for i in range(16)]
    win_size = 512
    # Precompute Hann window and Goertzel coefficients
    hann = [0.5 * (1.0 - math.cos(2.0 * math.pi * i / (win_size - 1))) for i in range(win_size)]
    coeffs = [2.0 * math.cos(2.0 * math.pi * (freq / sr)) for freq in freqs]
    # Gentle treble tilt so high bands stay lively visually
    tilt = [0.75 + 0.06 * i for i in range(16)]

    raw_bands = []
    raw_rms = []
    for f_idx in range(n_frames):
        center = int((f_idx + 0.5) * sr / fps)
        start = max(0, min(max(0, n_samples - win_size), center - win_size // 2))
        end = min(n_samples, start + win_size)
        chunk_len = end - start
        if chunk_len < 32:
            raw_bands.append([0.0] * 16)
            raw_rms.append(0.0)
            continue

        # Windowed normalized float block
        block = [0.0] * win_size
        sq_sum = 0.0
        for i in range(chunk_len):
            s = samples[start + i] / 32768.0
            sq_sum += s * s
            block[i] = s * hann[i]
        raw_rms.append(math.sqrt(sq_sum / chunk_len))

        row = []
        for b_idx, c in enumerate(coeffs):
            s1 = 0.0
            s2 = 0.0
            for x in block:
                s0 = x + c * s1 - s2
                s2 = s1
                s1 = s0
            power = s1 * s1 + s2 * s2 - c * s1 * s2
            mag = math.sqrt(max(0.0, power)) / (win_size * 0.5)
            row.append(math.log1p(mag * 18.0) * tilt[b_idx])
        raw_bands.append(row)

    # Auto-gain normalize via 94th percentile so every song looks punchy without clipping
    all_vals = sorted(v for r in raw_bands for v in r if v > 0)
    ref_peak = all_vals[int(len(all_vals) * 0.94)] if all_vals else 1.0
    ref_peak = max(ref_peak, 1e-4)

    rms_sorted = sorted(raw_rms)
    rms_peak = max(rms_sorted[int(len(rms_sorted) * 0.94)] if rms_sorted else 1.0, 1e-4)

    # Smooth exponential attack/release
    smooth_b = [0.0] * 16
    smooth_r = 0.0
    out_bands = []
    out_rms = []
    atk = 0.58 if fps <= 30 else 0.44
    rel = 0.22 if fps <= 30 else 0.14

    for f_idx in range(n_frames):
        row_out = []
        for b in range(16):
            target = min(1.0, raw_bands[f_idx][b] / ref_peak)
            alpha = atk if target > smooth_b[b] else rel
            smooth_b[b] += (target - smooth_b[b]) * alpha
            row_out.append(int(round(max(0.04, min(0.99, smooth_b[b])) * 100)))
        out_bands.append(row_out)

        r_target = min(1.0, raw_rms[f_idx] / rms_peak)
        r_alpha = atk if r_target > smooth_r else rel
        smooth_r += (r_target - smooth_r) * r_alpha
        out_rms.append(int(round(max(0.0, min(0.99, smooth_r)) * 100)))

    return {'fps': fps, 'bands': out_bands, 'rms': out_rms}


def synthesize_clear_sfx(out_wav: Path, duration: float, scene_times: dict, sfx_cfg: dict):
    """
    Synthesize studio-clean ClearSFX WAV (44.1kHz stereo):
      - Silky filtered air whooshes on every scene transition (S1->S2..S6->S7)
      - Crisp Apple UI pop/clicks on 6 key micro-interactions (AirDrop, Hearts, Accept, Card Focus, Story Likes)
    Pure Python stdlib (zero numpy/scipy).
    """
    sr = 44100
    n_total = int(round(duration * sr))
    buf_l = [0.0] * n_total
    buf_r = [0.0] * n_total
    rng = random.Random(42)

    whoosh_gain = float(sfx_cfg.get('whoosh_gain', 0.24))
    click_gain = float(sfx_cfg.get('click_gain', 0.34))

    def add_whoosh(t_center: float, length: float = 0.42, gain: float = whoosh_gain, pan: float = 0.0, bright: float = 1.0):
        n_w = int(length * sr)
        start_i = int((t_center - length * 0.52) * sr)
        # Single-pole dynamic low-pass & high-pass sweeping over noise for silky air whoosh
        lp = 0.0
        hp_prev_x = 0.0
        hp_prev_y = 0.0
        pan_l = math.cos((pan + 1.0) * math.pi * 0.25)
        pan_r = math.sin((pan + 1.0) * math.pi * 0.25)
        for i in range(n_w):
            idx = start_i + i
            if idx < 0 or idx >= n_total:
                continue
            u = i / max(1, n_w - 1)
            # Smooth Gaussian-like bell envelope peaking slightly after midpoint
            env = math.sin(math.pi * (u ** 0.85)) ** 2.2
            # White noise
            x = rng.uniform(-1.0, 1.0)
            # Dynamic LP cutoff sweeping 320 Hz -> 2100 Hz * bright -> 380 Hz
            fc = 320.0 + (1750.0 * bright) * (math.sin(math.pi * u) ** 1.6)
            dt = 1.0 / sr
            rc = 1.0 / (2.0 * math.pi * fc)
            alpha_lp = dt / (rc + dt)
            lp = lp + alpha_lp * (x - lp)
            # Gentle HP around 160 Hz to keep sub-rumble clean
            alpha_hp = 0.978
            hp = alpha_hp * (hp_prev_y + lp - hp_prev_x)
            hp_prev_x = lp
            hp_prev_y = hp
            # Subtle airy harmonic sheen
            sheen = 0.08 * math.sin(2.0 * math.pi * (240.0 + 360.0 * u) * (i / sr))
            val = (hp * 1.85 + sheen) * env * gain
            buf_l[idx] += val * pan_l
            buf_r[idx] += val * pan_r

    def add_ui_pop(t_hit: float, f0: float = 680.0, f1: float = 1280.0, dur: float = 0.042, gain: float = click_gain, pan: float = 0.0):
        n_c = int(dur * sr)
        start_i = int(t_hit * sr)
        pan_l = math.cos((pan + 1.0) * math.pi * 0.25)
        pan_r = math.sin((pan + 1.0) * math.pi * 0.25)
        phase = 0.0
        for i in range(n_c):
            idx = start_i + i
            if idx < 0 or idx >= n_total:
                continue
            u = i / max(1, n_c - 1)
            # Crisp rounded attack + fast exponential decay
            env = math.sin(min(1.0, u * 6.5) * math.pi * 0.5) * math.exp(-7.2 * u)
            freq = f0 + (f1 - f0) * (1.0 - math.exp(-8.0 * u))
            phase += 2.0 * math.pi * freq / sr
            # Fundamental + soft 2nd harmonic + tiny tactile transient
            transient = (rng.uniform(-1.0, 1.0) * math.exp(-42.0 * u)) * 0.16
            val = (math.sin(phase) * 0.78 + math.sin(phase * 2.0) * 0.16 + transient) * env * gain
            buf_l[idx] += val * pan_l
            buf_r[idx] += val * pan_r

    s1 = scene_times['s1_end']
    s2 = scene_times['s2_end']
    s3 = scene_times['s3_end']
    s4 = scene_times['s4_end']
    s5 = scene_times['s5_end']
    s6 = scene_times['s6_end']

    # 6 Transition Whooshes (synced precisely to each scene handoff)
    add_whoosh(s1 - 0.10, length=0.48, gain=whoosh_gain * 0.95, pan=0.18, bright=0.95)   # S1 -> S2 zoom-through
    add_whoosh(s2 - 0.08, length=0.46, gain=whoosh_gain * 1.05, pan=0.12, bright=1.05)   # S2 -> S3 burgundy zoom
    add_whoosh(s3 - 0.05, length=0.34, gain=whoosh_gain * 1.25, pan=0.35, bright=1.30)   # S3 -> S4 whip-pan right
    add_whoosh(s4 - 0.04, length=0.32, gain=whoosh_gain * 1.20, pan=-0.30, bright=1.25)  # S4 -> S5 whip-pan into IG
    add_whoosh(s5 - 0.08, length=0.44, gain=whoosh_gain * 1.00, pan=0.10, bright=0.90)   # S5 -> S6 dive into dark stories
    add_whoosh(s6 - 0.10, length=0.52, gain=whoosh_gain * 1.05, pan=0.00, bright=1.00)   # S6 -> S7 burgundy fan bloom

    # Tactile Apple UI Clicks / Pops (matched to UI animations inside template.html)
    add_ui_pop(s1 * 0.29, f0=620, f1=1180, dur=0.048, gain=click_gain * 0.95, pan=-0.22)  # AirDrop popup arrives
    add_ui_pop(s1 * 0.43, f0=780, f1=1420, dur=0.040, gain=click_gain * 0.90, pan=0.05)   # Scene 1 heart like
    add_ui_pop(s1 * 0.56, f0=860, f1=1320, dur=0.036, gain=click_gain * 0.85, pan=-0.18)  # AirDrop Accept -> Saved
    add_ui_pop(s1 + (s2 - s1) * 0.58, f0=720, f1=980, dur=0.032, gain=click_gain * 0.72, pan=0.22)  # Library card focus
    # Scene 6 IG Story heart reactions (3 crisp taps across stories 1, 2, 4)
    s6_len = s6 - s5
    add_ui_pop(s5 + s6_len * 0.16, f0=760, f1=1460, dur=0.038, gain=click_gain * 0.88, pan=0.0)
    add_ui_pop(s5 + s6_len * 0.46, f0=800, f1=1520, dur=0.038, gain=click_gain * 0.88, pan=0.05)
    add_ui_pop(s5 + s6_len * 0.84, f0=840, f1=1580, dur=0.040, gain=click_gain * 0.92, pan=0.0)

    # Soft-clip & write 16-bit stereo WAV
    out_wav.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(out_wav), 'wb') as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        frames = bytearray(n_total * 4)
        for i in range(n_total):
            l = math.tanh(buf_l[i])
            r = math.tanh(buf_r[i])
            struct.pack_into('<hh', frames, i * 4, int(l * 32000), int(r * 32000))
        wf.writeframes(frames)


def mix_audio(song_path: Path, sfx_wav: Path, out_m4a: Path, song_start: float, duration: float,
              slice_start: float, slice_dur: float, fade_in: float, fade_out: float, use_sfx: bool):
    """Trim song, mix ClearSFX cleanly, apply fades and soft limiter."""
    out_m4a.parent.mkdir(parents=True, exist_ok=True)
    has_song = bool(song_path and song_path.exists())
    has_sfx = bool(use_sfx and sfx_wav and sfx_wav.exists())

    if not has_song and not has_sfx:
        return None

    fo_start = max(0.0, slice_dur - fade_out) if (slice_start + slice_dur >= duration - 0.05) else slice_dur
    fi_filter = f'afade=t=in:st=0:d={fade_in:.2f}' if (slice_start <= 0.05 and fade_in > 0) else 'anull'
    fo_filter = f'afade=t=out:st={fo_start:.2f}:d={fade_out:.2f}' if (fo_start < slice_dur and fade_out > 0) else 'anull'

    if has_song and has_sfx:
        cmd = [
            'ffmpeg', '-y', '-v', 'error',
            '-ss', f'{song_start + slice_start:.3f}', '-t', f'{slice_dur:.3f}', '-i', str(song_path),
            '-ss', f'{slice_start:.3f}', '-t', f'{slice_dur:.3f}', '-i', str(sfx_wav),
            '-filter_complex',
            f'[0:a]volume=0.92,{fi_filter},{fo_filter}[m];'
            f'[1:a]volume=0.88[s];'
            f'[m][s]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.95[out]',
            '-map', '[out]',
            '-c:a', 'aac', '-b:a', '256k', '-ar', '44100', '-ac', '2',
            str(out_m4a),
        ]
    elif has_song:
        cmd = [
            'ffmpeg', '-y', '-v', 'error',
            '-ss', f'{song_start + slice_start:.3f}', '-t', f'{slice_dur:.3f}', '-i', str(song_path),
            '-af', f'{fi_filter},{fo_filter},alimiter=limit=0.95',
            '-c:a', 'aac', '-b:a', '256k', '-ar', '44100', '-ac', '2',
            str(out_m4a),
        ]
    else:
        cmd = [
            'ffmpeg', '-y', '-v', 'error',
            '-ss', f'{slice_start:.3f}', '-t', f'{slice_dur:.3f}', '-i', str(sfx_wav),
            '-c:a', 'aac', '-b:a', '256k', '-ar', '44100', '-ac', '2',
            str(out_m4a),
        ]
    run(cmd)
    return out_m4a


def make_contact_sheet(video_path: Path, out_jpg: Path, cols: int = 4, rows: int = 3):
    n = cols * rows
    dur = float(run([
        'ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(video_path)
    ], capture=True).stdout.strip())
    rate = n / max(0.5, dur)
    run([
        'ffmpeg', '-y', '-v', 'error', '-i', str(video_path),
        '-vf', f'fps={rate:.5f},scale=360:270,tile={cols}x{rows}',
        '-frames:v', '1', '-q:v', '3', str(out_jpg),
    ])


def copy_or_link(src: Path, dst: Path):
    dst.parent.mkdir(parents=True, exist_ok=True)
    if dst.exists():
        dst.unlink()
    try:
        os.link(src, dst)
    except OSError:
        shutil.copy2(src, dst)


def prepare_workdir(work: Path, template_path: Path, spec: dict, slots: list, cover_abs: Path, fft_data: dict, scene_times: dict):
    if work.exists():
        shutil.rmtree(work)
    work.mkdir(parents=True)

    # Copy fonts (Inter from kit/fonts + InstrumentSerif from skill resources/fonts)
    fonts_dst = work / 'fonts'
    fonts_dst.mkdir(parents=True, exist_ok=True)
    if (KIT_DIR / 'fonts').exists():
        for f in (KIT_DIR / 'fonts').glob('inter-*.woff2'):
            copy_or_link(f, fonts_dst / f.name)
    for f in (SKILL_DIR / 'resources' / 'fonts').glob('*.ttf'):
        copy_or_link(f, fonts_dst / f.name)

    # Copy photos to deterministic relative paths
    img_dir = work / 'img'
    img_dir.mkdir(parents=True, exist_ok=True)
    web_photos = []
    copied_map = {}
    for idx, entry in enumerate(slots):
        src_abs = entry['abs']
        if str(src_abs) not in copied_map:
            ext = src_abs.suffix.lower() or '.jpg'
            rel = f'img/p{len(copied_map):02d}{ext}'
            copy_or_link(src_abs, work / rel)
            copied_map[str(src_abs)] = rel
        web_photos.append({
            'src': copied_map[str(src_abs)],
            'pos': entry.get('pos', '50% 22%'),
            'caption': entry.get('caption', ''),
        })

    # Cover art (falls back to photo 0 if not supplied)
    if cover_abs and cover_abs.exists():
        cover_ext = cover_abs.suffix.lower() or '.jpg'
        cover_rel = f'img/cover{cover_ext}'
        copy_or_link(cover_abs, work / cover_rel)
    else:
        cover_rel = web_photos[0]['src']

    # Avatar resolution (index or explicit file path)
    prof = dict(spec['profile'])
    av = prof.get('avatar', 2)
    if isinstance(av, int):
        prof['avatar_src'] = web_photos[av % len(web_photos)]['src']
        prof['avatar_pos'] = web_photos[av % len(web_photos)]['pos']
    elif isinstance(av, str) and av:
        av_abs = Path(av)
        if av_abs.exists():
            av_rel = f'img/avatar{av_abs.suffix.lower() or ".jpg"}'
            copy_or_link(av_abs, work / av_rel)
            prof['avatar_src'] = av_rel
            prof['avatar_pos'] = '50% 22%'
        else:
            prof['avatar_src'] = web_photos[2 % len(web_photos)]['src']
            prof['avatar_pos'] = web_photos[2 % len(web_photos)]['pos']

    payload = {
        'title': spec['title'],
        'artist': spec['artist'],
        'album': spec.get('album', ''),
        'duration': float(spec['duration']),
        'scenes': scene_times,
        'cover': cover_rel,
        'photos': web_photos,
        'profile': prof,
        'lyrics': spec['lyrics'],
        'theme': spec['theme'],
    }

    html = template_path.read_text(encoding='utf-8')
    spec_json = json.dumps(payload, ensure_ascii=False).replace('</', '<\\/')
    fft_json = json.dumps(fft_data, separators=(',', ':')).replace('</', '<\\/')
    html = html.replace('__SPEC__', spec_json).replace('__FFT__', fft_json)
    (work / 'index.html').write_text(html, encoding='utf-8')


def parse_res(res_str: str):
    key = res_str.lower()
    if key in RES_PRESETS:
        return RES_PRESETS[key]
    if 'x' in key:
        w, h = key.split('x', 1)
        return int(w), int(h)
    sys.exit(f'ERROR: invalid --res value: {res_str!r}. Use hd, 2k, 4k, preview, or WxH.')


def main():
    p = argparse.ArgumentParser(description='Build an Apple-UI / Social-OS Aesthetic PMV video.')
    p.add_argument('spec', help='Path to spec.json')
    p.add_argument('--snap', help='Comma-separated timestamps (seconds) to render PNG stills only')
    p.add_argument('--slice', help='Render a partial clip: START-END (e.g., 0-6.5)')
    p.add_argument('--fps', type=int, help='Override frame rate (30 or 60)')
    p.add_argument('--res', help='Override resolution: hd (1440x1080), 2k, 4k, preview, or WxH')
    p.add_argument('--allow-cycle', action='store_true', help='Allow cycling photos when fewer than 8 unique photos supplied')
    p.add_argument('--no-sfx', action='store_true', help='Disable ClearSFX synthesis')
    p.add_argument('--crf', type=int, help='H.264 CRF quality (default 16)')
    p.add_argument('--out', help='Override output MP4 path')
    args = p.parse_args()

    spec_path = Path(args.spec).resolve()
    if not spec_path.exists():
        sys.exit(f'ERROR: spec file not found: {spec_path}')

    user_spec = json.loads(spec_path.read_text(encoding='utf-8'))
    spec = deep_merge(DEFAULTS, user_spec)

    spec_dir = spec_path.parent
    allow_cycle = bool(args.allow_cycle or spec.get('allow_cycle', False))
    parsed_photos, slots = normalize_photos(spec, spec_dir, allow_cycle)

    # Resolve avatar string path relative to spec_dir if provided
    if isinstance(spec['profile'].get('avatar'), str) and spec['profile']['avatar']:
        spec['profile']['avatar'] = str(resolve_path(spec_dir, spec['profile']['avatar']))

    cover_abs = resolve_path(spec_dir, spec['cover']) if spec.get('cover') else None
    if cover_abs and not cover_abs.exists():
        sys.exit(f'ERROR: cover image not found: {cover_abs}')

    audio_abs = resolve_path(spec_dir, spec['audio']) if spec.get('audio') else None
    if audio_abs and not audio_abs.exists():
        sys.exit(f'ERROR: audio file not found: {audio_abs}')

    width = int(spec['output'].get('width', 1440))
    height = int(spec['output'].get('height', 1080))
    if args.res:
        width, height = parse_res(args.res)
    fps = int(args.fps or spec['output'].get('fps', 60))
    crf = int(args.crf if args.crf is not None else spec['output'].get('crf', 16))
    use_sfx = bool(spec['sfx'].get('enabled', True)) and not args.no_sfx

    duration = float(spec['duration'])
    scene_times = compute_scene_times(spec)

    # Output path
    if args.out:
        out_mp4 = Path(args.out).resolve()
    elif spec['output'].get('out'):
        out_mp4 = resolve_path(spec_dir, spec['output']['out'])
    else:
        base_stem = spec_path.stem[:-5] if spec_path.stem.endswith('.spec') else spec_path.stem
        suffix = f'_{width}x{height}_{fps}fps'
        if args.slice:
            suffix += f'_slice_{args.slice.replace("-", "_")}'
        out_mp4 = spec_path.with_name(base_stem + suffix + '.mp4')

    template_path = TEMPLATE_DEFAULT
    if spec.get('template'):
        template_path = resolve_path(spec_dir, spec['template'])

    work = spec_dir / '.work' / out_mp4.stem
    print(f'[apple-ui-pmv] photos={len(parsed_photos)} unique (10 slots), dur={duration:.2f}s, {width}x{height}@{fps}fps, sfx={use_sfx}')

    print('[apple-ui-pmv] extracting 16-bar real FFT spectrum...')
    fft_data = extract_16bar_fft(audio_abs, float(spec.get('audio_start', 0.0)), duration, fps)

    print(f'[apple-ui-pmv] preparing stage in {work}...')
    prepare_workdir(work, template_path, spec, slots, cover_abs, fft_data, scene_times)

    if args.snap:
        snap_dir = out_mp4.with_suffix('.snaps')
        run([
            'node', RENDER_MJS, 'stills', work, snap_dir,
            '--at', args.snap,
            '--width', width, '--height', height,
        ])
        print(f'done stills: {snap_dir}')
        return

    slice_start = 0.0
    slice_end = duration
    if args.slice:
        a, b = args.slice.split('-', 1)
        slice_start = max(0.0, float(a))
        slice_end = min(duration, float(b))
        if slice_end <= slice_start:
            sys.exit(f'ERROR: invalid --slice range {args.slice!r}')

    silent_mp4 = work / 'silent.mp4'
    render_cmd = [
        'node', RENDER_MJS, 'video', work, silent_mp4,
        '--fps', fps, '--width', width, '--height', height, '--crf', crf,
    ]
    if args.slice:
        render_cmd += ['--start', f'{slice_start:.3f}', '--end', f'{slice_end:.3f}']
    run(render_cmd)

    # Synthesize ClearSFX & mix audio
    sfx_wav = work / 'clearsfx.wav'
    if use_sfx:
        print('[apple-ui-pmv] synthesizing ClearSFX (6 whooshes + 7 Apple UI clicks)...')
        synthesize_clear_sfx(sfx_wav, duration, scene_times, spec['sfx'])

    mixed_m4a = work / 'mixed_audio.m4a'
    audio_out = mix_audio(
        audio_abs, sfx_wav, mixed_m4a,
        float(spec.get('audio_start', 0.0)), duration,
        slice_start, slice_end - slice_start,
        float(spec.get('audio_fade_in', 0.12)),
        float(spec.get('audio_fade_out', 1.10)),
        use_sfx,
    )

    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    if audio_out and audio_out.exists():
        run([
            'ffmpeg', '-y', '-v', 'error',
            '-i', str(silent_mp4),
            '-i', str(audio_out),
            '-c:v', 'copy', '-c:a', 'copy',
            '-shortest', '-movflags', '+faststart',
            str(out_mp4),
        ])
    else:
        shutil.copy2(silent_mp4, out_mp4)

    sheet_jpg = out_mp4.with_suffix('.sheet.jpg')
    make_contact_sheet(out_mp4, sheet_jpg, cols=4, rows=3)
    print(f'done video: {out_mp4}')
    print(f'done sheet: {sheet_jpg}')


if __name__ == '__main__':
    main()
