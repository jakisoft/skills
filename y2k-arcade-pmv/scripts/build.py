#!/usr/bin/env python3
"""
y2k-arcade-pmv builder CLI — Zero external Python dependencies (stdlib + ffmpeg + node/Playwright).

Turns a spec.json + curated photos + song audio into a 4:5 (1080x1350 HD / 2K / 4K) 60fps
seamlessly looping Y2K Retro-OS & Arcade Pop-Art Kinetic Typography PMV with procedural PopSFX
(whip-pan whooshes, mouse clicks, UI pops, arcade blips) and a 4x3 QA contact sheet.

Usage:
    python3 build.py <spec.json> [options]

Options:
    --snap 0.55,1.10,2.45,...   Render PNG stills only (fast visual check across scenes)
    --slice 3.5-9.6             Render a short video slice (with synced audio)
    --fps 30|60                 Override FPS (default from spec or 60)
    --res preview|tiktok|hd|2k|4k|WxH  Override resolution (hd=1080x1350)
    --allow-cycle               Allow cycling photos if fewer than 6 unique photos supplied
    --no-sfx                    Disable procedural PopSFX layer
    --crf 16                    H.264 CRF quality (lower = higher quality, default 16)
    --out <path.mp4>            Override output MP4 path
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
    'preview': (544, 680),
    'tiktok': (720, 900),
    'hd': (1080, 1350),
    '2k': (1440, 1800),
    '4k': (2160, 2700),
}

# Canonical 19.60s 10-scene boundary ratios (scale smoothly for any duration)
DEFAULT_SCENE_RATIOS = {
    's1_end':  0.78 / 19.60,   # Floating iOS Orbit Card -> Win95 snap
    's2_end':  2.88 / 19.60,   # Win95 Instagram.exe -> whip-pan right
    's3_end':  3.88 / 19.60,   # 3-Photo Collage + Hand-Drawn Heart -> white flash
    's4_end':  5.08 / 19.60,   # Graphic Poster + Pixel START Button -> vertical whip-pan up
    's5_end':  5.98 / 19.60,   # Tilted Eye-Strip Crop -> zoom morph
    's6_end':  7.22 / 19.60,   # Classic iOS 6 SMS Chat -> whip-pan right
    's7_end':  9.48 / 19.60,   # Retro Arcade Cabinet CRT -> vertical whip-pan
    's8a_end': 11.58 / 19.60,  # Pop-Art Sunburst A (Teal/Red + Gold Sash)
    's8b_end': 13.88 / 19.60,  # Pop-Art Sunburst B (Gold/Crimson) -> vertical whip-pan up
    's9_end':  15.92 / 19.60,  # Dreamcore Frutiger Aero Sky Polaroid -> zoom cut
}

DEFAULTS = {
    'title': 'Let The Games Begin',
    'duration': 19.60,
    'bpm': 108,
    'audio': '',
    'audio_start': 0.0,
    'audio_fade_in': 0.04,
    'audio_fade_out': 0.06,
    'photos': [],
    'eye_photo': 2,
    'eye_pos': '50% 36%',
    'allow_cycle': False,
    'ui': {
        'win95_title': 'Instagram.exe',
        'win95_filters': ['Original', "Mac '86", 'Apple II', 'CGA 4'],
        'sms_carrier': 'AT&T',
        'sms_time': '9:41 AM',
        'sms_contact': 'sweetie',
        'sms_top_bubble': 'lihat mata kamu 👀',
        'sms_bottom_bubble': "I'm feelin' the heat 🔥",
        'arcade_stage': 'STAGE 01 · 108 BPM',
        'crt_brand': 'Heldoch',
    },
    'lyrics': {
        's1': ['i', 'see', 'you'],
        's2_top': 'looking',
        's2_line1': ['got', 'that'],
        's2_line2': ['little', 'cute', 'thing'],
        's3': ['cuz', 'in', 'my', 'HEART'],
        's4': ['LET', 'THE', 'GA-', 'MES', 'BEGIN', 'START'],
        's5': ['lihat', 'mata', 'kamu'],
        's6': ["I'm", "feelin'", 'the', 'HEAT'],
        's7_a': ["you're", 'a', 'NERD'],
        's7_b': ['but', 'I', "can't"],
        's7_c': ['def-', 'eat'],
        's8a': ['cuz', 'I', 'CHOOSE', 'YOU', 'FIRST', 'BABY'],
        's8b': ['gonna', 'LOVE', 'YOU', 'BACK', 'BABY'],
        's9': ['asal-', 'kan', 'bisa', 'jaga', 'HATI'],
        's10_intro': ['ni', 'xian', 'SHUO', 'ai', 'WO'],
        's10_top': ['wo', 'ken ding'],
        's10_bot1': ['yong', 'yuan'],
        's10_bot2': ['ai', 'NI'],
    },
    'sfx': {
        'enabled': True,
        'whoosh_gain': 0.26,
        'pop_gain': 0.30,
        'click_gain': 0.34,
    },
    'output': {
        'width': 1080,
        'height': 1350,
        'fps': 60,
        'crf': 20,
        'audio_bitrate': '192k',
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
        sys.exit('ERROR: spec.photos is empty. Provide 6-8 photo paths (8 recommended for zero duplicates across all scenes).')

    parsed = []
    for idx, item in enumerate(raw_photos):
        if isinstance(item, str):
            entry = {'src': item, 'pos': '50% 22%'}
        elif isinstance(item, dict) and item.get('src'):
            entry = {'src': item['src'], 'pos': item.get('pos', '50% 22%')}
        else:
            sys.exit(f'ERROR: invalid photo entry at index {idx}: {item!r}')
        full = resolve_path(spec_dir, entry['src'])
        if not full.exists():
            sys.exit(f'ERROR: photo file not found: {full}')
        entry['abs'] = full
        parsed.append(entry)

    min_unique = 6
    if len(parsed) < min_unique and not allow_cycle:
        sys.exit(
            f'ERROR: only {len(parsed)} photos provided (minimum {min_unique} unique photos required to avoid visible repetition across 10 scenes).\n'
            f'Add more photos or pass --allow-cycle (or set "allow_cycle": true in spec.json).'
        )

    slots = [dict(parsed[i % len(parsed)]) for i in range(8)]
    return parsed, slots


def extract_rms_envelope(audio_path: Path, audio_start: float, duration: float, fps: int):
    """Extract per-frame normalized RMS energy (0..99) using ffmpeg -> pure Python stdlib."""
    sr = 16000
    n_frames = max(1, int(round(duration * fps)))
    if not audio_path or not audio_path.exists():
        rms = [int(40 + 45 * (math.sin(2 * math.pi * 1.8 * (f / fps)) ** 2)) for f in range(n_frames)]
        return {'fps': fps, 'rms': rms}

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
        return extract_rms_envelope(None, 0.0, duration, fps)
    samples = struct.unpack(f'<{n_samples}h', raw)

    win = max(64, sr // fps)
    vals = []
    for f_idx in range(n_frames):
        s0 = min(max(0, n_samples - win), int(f_idx * sr / fps))
        s1 = min(n_samples, s0 + win)
        cnt = max(1, s1 - s0)
        sq = 0.0
        for i in range(s0, s1):
            v = samples[i] / 32768.0
            sq += v * v
        vals.append(math.sqrt(sq / cnt))

    sorted_v = sorted(vals)
    peak = max(sorted_v[int(len(sorted_v) * 0.94)] if sorted_v else 1.0, 1e-4)
    smooth = 0.0
    out = []
    for v in vals:
        tgt = min(1.0, v / peak)
        smooth += (tgt - smooth) * (0.48 if tgt > smooth else 0.16)
        out.append(int(round(max(0.0, min(0.99, smooth)) * 100)))
    return {'fps': fps, 'rms': out}


def synthesize_pop_sfx(out_wav: Path, duration: float, scene_times: dict, sfx_cfg: dict):
    """
    Synthesize crisp studio PopSFX WAV (44.1kHz stereo):
      - High-velocity bandpass-swept whip-pan whooshes on scene whip transitions (including seamless loop!)
      - Crisp tactile pops, pixel mouse clicks, iOS SMS pop, and 8-bit arcade blips
    Pure Python stdlib (zero external packages).
    """
    sr = 44100
    n_total = int(round(duration * sr))
    buf_l = [0.0] * n_total
    buf_r = [0.0] * n_total
    rng = random.Random(108)

    whoosh_gain = float(sfx_cfg.get('whoosh_gain', 0.26))
    pop_gain = float(sfx_cfg.get('pop_gain', 0.30))
    click_gain = float(sfx_cfg.get('click_gain', 0.34))

    def add_whoosh(t_center: float, length: float = 0.30, gain: float = whoosh_gain, pan: float = 0.0, bright: float = 1.15):
        n_w = int(length * sr)
        start_i = int((t_center - length * 0.5) * sr)
        lp = 0.0
        hp_x = 0.0
        hp_y = 0.0
        pan_l = math.cos((pan + 1.0) * math.pi * 0.25)
        pan_r = math.sin((pan + 1.0) * math.pi * 0.25)
        for i in range(n_w):
            idx = start_i + i
            if idx < 0 or idx >= n_total:
                continue
            u = i / max(1, n_w - 1)
            env = math.sin(math.pi * (u ** 0.85)) ** 2.0
            x = rng.uniform(-1.0, 1.0)
            fc = 380.0 + (2300.0 * bright) * (math.sin(math.pi * u) ** 1.4)
            dt = 1.0 / sr
            rc = 1.0 / (2.0 * math.pi * fc)
            alpha = dt / (rc + dt)
            lp = lp + alpha * (x - lp)
            hp = 0.975 * (hp_y + lp - hp_x)
            hp_x = lp
            hp_y = hp
            val = hp * 1.95 * env * gain
            buf_l[idx] += val * pan_l
            buf_r[idx] += val * pan_r

    def add_pop(t_hit: float, f0: float = 520.0, f1: float = 1320.0, dur: float = 0.045, gain: float = pop_gain, pan: float = 0.0):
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
            env = math.sin(min(1.0, u * 7.0) * math.pi * 0.5) * math.exp(-7.5 * u)
            freq = f0 + (f1 - f0) * (1.0 - math.exp(-9.0 * u))
            phase += 2.0 * math.pi * freq / sr
            val = (math.sin(phase) * 0.82 + math.sin(phase * 2.0) * 0.14) * env * gain
            buf_l[idx] += val * pan_l
            buf_r[idx] += val * pan_r

    def add_mouse_click(t_hit: float, gain: float = click_gain):
        # Sharp tactile mouse-click double-transient
        for off, amp, f in [(0.0, 1.0, 2400.0), (0.018, 0.55, 3100.0)]:
            n_c = int(0.014 * sr)
            s_i = int((t_hit + off) * sr)
            for i in range(n_c):
                idx = s_i + i
                if idx < 0 or idx >= n_total:
                    continue
                u = i / max(1, n_c - 1)
                env = math.exp(-16.0 * u)
                noise = rng.uniform(-1.0, 1.0) * 0.55
                tone = math.sin(2.0 * math.pi * f * (i / sr)) * 0.45
                val = (noise + tone) * env * gain * amp
                buf_l[idx] += val
                buf_r[idx] += val

    def add_arcade_blip(t_hit: float, f1: float = 880.0, f2: float = 1320.0, dur: float = 0.09, gain: float = pop_gain * 0.8):
        n_c = int(dur * sr)
        s_i = int(t_hit * sr)
        phase = 0.0
        for i in range(n_c):
            idx = s_i + i
            if idx < 0 or idx >= n_total:
                continue
            u = i / max(1, n_c - 1)
            freq = f1 if u < 0.45 else f2
            phase += 2.0 * math.pi * freq / sr
            sq = 1.0 if math.sin(phase) >= 0 else -1.0
            env = math.exp(-3.8 * u)
            val = (sq * 0.35 + math.sin(phase) * 0.45) * env * gain
            buf_l[idx] += val
            buf_r[idx] += val

    s1 = scene_times['s1_end']
    s2 = scene_times['s2_end']
    s3 = scene_times['s3_end']
    s4 = scene_times['s4_end']
    s5 = scene_times['s5_end']
    s6 = scene_times['s6_end']
    s7 = scene_times['s7_end']
    s8a = scene_times['s8a_end']
    s8b = scene_times['s8b_end']
    s9 = scene_times['s9_end']

    # Whip-pan transition whooshes (synced to all 8 directional whip-pans!)
    add_whoosh(s2 - 0.06, length=0.28, pan=0.35, bright=1.25)        # S2 -> S3 whip right
    add_whoosh(s4 - 0.05, length=0.26, pan=0.00, bright=1.30)        # S4 -> S5 vertical whip up
    add_whoosh(s6 - 0.06, length=0.28, pan=0.35, bright=1.25)        # S6 -> S7 whip right into Arcade
    add_whoosh(s7 - 0.05, length=0.28, pan=-0.15, bright=1.15)       # S7 -> S8A vertical whip up
    add_whoosh(s8a - 0.06, length=0.28, pan=0.35, bright=1.22)       # S8A -> S8B whip right
    add_whoosh(s8b - 0.06, length=0.28, pan=0.00, bright=1.20)       # S8B -> S9 vertical whip down
    add_whoosh(s9 - 0.06, length=0.28, pan=0.00, bright=1.18)        # S9 -> S10 vertical whip down
    add_whoosh(duration - 0.23, length=0.36, pan=0.40, bright=1.30)  # S10 -> S1 seamless loop whip

    # Tactile pops, clicks & arcade blips
    add_pop(s1 - 0.02, 540, 1180, 0.045, pop_gain * 0.9, 0.0)                           # Win95 window snap
    add_pop(s2 + (s3 - s2) * 0.56, 620, 1480, 0.052, pop_gain * 1.0, 0.0)               # Pixel heart pop
    add_mouse_click(s3 + (s4 - s3) * 0.78, click_gain * 1.15)                           # Pixel START button click!
    add_pop(s5 + (s6 - s5) * 0.42, 740, 1520, 0.045, pop_gain * 0.95, 0.22)             # iOS 6 green bubble send pop
    add_arcade_blip(s6 + 0.06, 784.0, 1174.7, 0.095, pop_gain * 0.65)                   # Arcade Stage 01 start blip
    add_pop(s7 + (s8a - s7) * 0.72, 480, 1080, 0.055, pop_gain * 0.95, 0.0)             # Gold BABY sash snap
    add_pop(s8b + (s9 - s8b) * 0.68, 720, 1560, 0.048, pop_gain * 0.95, 0.12)           # HATI + pixel heart pop
    add_pop(s9 + (duration - s9) * 0.12, 820, 1620, 0.042, pop_gain * 0.85, 0.18)       # Pink daisy sticker pop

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
              slice_start: float, slice_dur: float, fade_in: float, fade_out: float, use_sfx: bool,
              audio_bitrate: str = '192k'):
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
            f'[1:a]volume=0.82[s];'
            f'[m][s]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.95[out]',
            '-map', '[out]',
            '-c:a', 'aac', '-b:a', audio_bitrate, '-ar', '44100', '-ac', '2',
            str(out_m4a),
        ]
    elif has_song:
        cmd = [
            'ffmpeg', '-y', '-v', 'error',
            '-ss', f'{song_start + slice_start:.3f}', '-t', f'{slice_dur:.3f}', '-i', str(song_path),
            '-af', f'{fi_filter},{fo_filter},alimiter=limit=0.95',
            '-c:a', 'aac', '-b:a', audio_bitrate, '-ar', '44100', '-ac', '2',
            str(out_m4a),
        ]
    else:
        cmd = [
            'ffmpeg', '-y', '-v', 'error',
            '-ss', f'{slice_start:.3f}', '-t', f'{slice_dur:.3f}', '-i', str(sfx_wav),
            '-c:a', 'aac', '-b:a', audio_bitrate, '-ar', '44100', '-ac', '2',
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
        '-vf', f'fps={rate:.5f},scale=270:338,tile={cols}x{rows}',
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


def prepare_workdir(work: Path, template_path: Path, spec: dict, slots: list, eye_abs: Path, env_data: dict, scene_times: dict):
    if work.exists():
        shutil.rmtree(work)
    work.mkdir(parents=True)

    # Bundle offline fonts (shared kit/fonts + skill-local Poppins)
    fonts_dst = work / 'fonts'
    fonts_dst.mkdir(parents=True, exist_ok=True)
    if (KIT_DIR / 'fonts').exists():
        for name in ('PixelifySans-700-normal.woff2', 'inter-600-normal.woff2', 'inter-700-normal.woff2', 'jetbrains-mono-latin-500-normal.woff2'):
            src_f = KIT_DIR / 'fonts' / name
            if src_f.exists():
                copy_or_link(src_f, fonts_dst / name)
    for f in (SKILL_DIR / 'resources' / 'fonts').iterdir():
        if f.is_file():
            copy_or_link(f, fonts_dst / f.name)

    # Copy photos
    img_dir = work / 'img'
    img_dir.mkdir(parents=True, exist_ok=True)
    web_photos = []
    copied_map = {}
    for entry in slots:
        src_abs = entry['abs']
        if str(src_abs) not in copied_map:
            ext = src_abs.suffix.lower() or '.jpg'
            rel = f'img/p{len(copied_map):02d}{ext}'
            copy_or_link(src_abs, work / rel)
            copied_map[str(src_abs)] = rel
        web_photos.append({
            'src': copied_map[str(src_abs)],
            'pos': entry.get('pos', '50% 22%'),
        })

    # Optional dedicated eye strip photo
    if eye_abs and eye_abs.exists():
        if str(eye_abs) in copied_map:
            eye_rel = copied_map[str(eye_abs)]
        else:
            eye_rel = f'img/eye{eye_abs.suffix.lower() or ".jpg"}'
            copy_or_link(eye_abs, work / eye_rel)
    else:
        eye_rel = web_photos[2 % len(web_photos)]['src']

    payload = {
        'title': spec['title'],
        'duration': float(spec['duration']),
        'bpm': spec.get('bpm', 108),
        'scenes': scene_times,
        'photos': web_photos,
        'eye_src': eye_rel,
        'eye_pos': spec.get('eye_pos', '50% 36%'),
        'ui': spec['ui'],
        'lyrics': spec['lyrics'],
    }

    html = template_path.read_text(encoding='utf-8')
    spec_json = json.dumps(payload, ensure_ascii=False).replace('</', '<\\/')
    env_json = json.dumps(env_data, separators=(',', ':')).replace('</', '<\\/')
    html = html.replace('__SPEC__', spec_json).replace('__ENV__', env_json)
    (work / 'index.html').write_text(html, encoding='utf-8')


def parse_res(res_str: str):
    key = res_str.lower()
    if key in RES_PRESETS:
        return RES_PRESETS[key]
    if 'x' in key:
        w, h = key.split('x', 1)
        return int(w), int(h)
    sys.exit(f'ERROR: invalid --res value: {res_str!r}. Use preview, tiktok, hd, 2k, 4k, or WxH.')


def main():
    p = argparse.ArgumentParser(description='Build a 4:5 Y2K Retro-OS & Arcade Pop-Art Kinetic PMV.')
    p.add_argument('spec', help='Path to spec.json')
    p.add_argument('--snap', help='Comma-separated timestamps (seconds) to render PNG stills only')
    p.add_argument('--slice', help='Render a partial clip: START-END (e.g., 3.5-9.6)')
    p.add_argument('--fps', type=int, help='Override frame rate (30 or 60)')
    p.add_argument('--res', help='Override resolution: preview, tiktok, hd (1080x1350), 2k, 4k, or WxH')
    p.add_argument('--allow-cycle', action='store_true', help='Allow cycling photos when fewer than 6 unique photos supplied')
    p.add_argument('--no-sfx', action='store_true', help='Disable procedural PopSFX synthesis')
    p.add_argument('--compact', action='store_true', help='Shrink output MP4 size (720x900, CRF 26, AAC 112k)')
    p.add_argument('--crf', type=int, help='H.264 CRF quality (lower = higher quality, default 20)')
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

    # Resolve eye_photo (index or explicit file path)
    ep = spec.get('eye_photo', 2)
    if isinstance(ep, int):
        eye_abs = slots[ep % len(slots)]['abs']
    elif isinstance(ep, str) and ep:
        eye_abs = resolve_path(spec_dir, ep)
        if not eye_abs.exists():
            sys.exit(f'ERROR: eye_photo not found: {eye_abs}')
    else:
        eye_abs = slots[2]['abs']

    audio_abs = resolve_path(spec_dir, spec['audio']) if spec.get('audio') else None
    if audio_abs and not audio_abs.exists():
        sys.exit(f'ERROR: audio file not found: {audio_abs}')

    width = int(spec['output'].get('width', 1080))
    height = int(spec['output'].get('height', 1350))
    if args.compact and not args.res:
        width, height = RES_PRESETS['tiktok']
    if args.res:
        width, height = parse_res(args.res)
    fps = int(args.fps or spec['output'].get('fps', 60))
    default_crf = 26 if args.compact else int(spec['output'].get('crf', 20))
    crf = int(args.crf if args.crf is not None else default_crf)
    audio_bitrate = '112k' if args.compact else str(spec['output'].get('audio_bitrate', '192k'))
    use_sfx = bool(spec['sfx'].get('enabled', True)) and not args.no_sfx

    duration = float(spec['duration'])
    scene_times = compute_scene_times(spec)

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
    print(f'[y2k-arcade-pmv] photos={len(parsed_photos)} unique (8 slots), dur={duration:.2f}s, {width}x{height}@{fps}fps, sfx={use_sfx}')

    print('[y2k-arcade-pmv] extracting audio RMS rhythm envelope...')
    env_data = extract_rms_envelope(audio_abs, float(spec.get('audio_start', 0.0)), duration, fps)

    print(f'[y2k-arcade-pmv] preparing 10-scene stage in {work}...')
    prepare_workdir(work, template_path, spec, slots, eye_abs, env_data, scene_times)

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

    sfx_wav = work / 'popsfx.wav'
    if use_sfx:
        print('[y2k-arcade-pmv] synthesizing PopSFX (6 whip whooshes + 8 UI/arcade pops)...')
        synthesize_pop_sfx(sfx_wav, duration, scene_times, spec['sfx'])

    mixed_m4a = work / 'mixed_audio.m4a'
    audio_out = mix_audio(
        audio_abs, sfx_wav, mixed_m4a,
        float(spec.get('audio_start', 0.0)), duration,
        slice_start, slice_end - slice_start,
        float(spec.get('audio_fade_in', 0.04)),
        float(spec.get('audio_fade_out', 0.06)),
        use_sfx,
        audio_bitrate=audio_bitrate,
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
