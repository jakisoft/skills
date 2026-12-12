#!/usr/bin/env python3
"""textures.py <public_dir> [--seed N]
Tekstur prosedural (tanpa unduhan): desk (arang), wood (kayu gelap), cork (gabus), paper, mapplate, grain0-3.
Ganti --seed tiap video supaya meja tidak pernah identik (anti-template)."""
import argparse, os
import numpy as np
from PIL import Image, ImageFilter

ap = argparse.ArgumentParser(); ap.add_argument('pub'); ap.add_argument('--seed', type=int, default=3)
a = ap.parse_args(); os.makedirs(a.pub, exist_ok=True); rng = np.random.default_rng(a.seed)

def fbm(w, h, octaves=6, base=4, gain=0.55):
    out = np.zeros((h, w), np.float32); amp = 1.0; tot = 0.0
    for o in range(octaves):
        n = base * 2 ** o; g = rng.random((n + 1, int(n * w / h) + 2)).astype(np.float32)
        out += amp * np.asarray(Image.fromarray((g * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255
        tot += amp; amp *= gain
    out /= tot; return (out - out.min()) / (out.max() - out.min() + 1e-9)

def tint(v, d, l):
    v = v[..., None]; return (np.array(d) * (1 - v) + np.array(l) * v).clip(0, 255).astype(np.uint8)

# meja arang berbintik
Image.fromarray(tint(fbm(2048, 2048) ** 1.3, (14, 11, 9), (52, 42, 33))).save(f'{a.pub}/desk.jpg', quality=90)
# kayu gelap: serat memanjang + noise
W, H = 2048, 2048
y = np.linspace(0, 1, H)[:, None]; x = np.linspace(0, 1, W)[None, :]
warp = fbm(W, H, base=3) * 6
grain = np.sin((y * 46 + warp + x * 2) * np.pi) * 0.5 + 0.5
wood = 0.55 * grain ** 3 + 0.45 * fbm(W, H, base=8)
planks = ((np.floor(x * 5 + 0.0 * y) % 2) * 0.08)
Image.fromarray(tint((wood * 0.85 + planks).clip(0, 1), (22, 13, 8), (78, 48, 28))).filter(ImageFilter.GaussianBlur(0.6)).save(f'{a.pub}/wood.jpg', quality=90)
# gabus: butiran
c = fbm(1600, 1600, base=40, octaves=4, gain=0.7)
speck = (rng.random((1600, 1600)) > 0.985).astype(np.float32)
Image.fromarray(tint((c * 0.8 + speck * 0.4).clip(0, 1), (98, 64, 34), (178, 128, 78))).save(f'{a.pub}/cork.jpg', quality=88)
# kertas
Image.fromarray(tint(fbm(1200, 1200, base=6), (196, 182, 152), (236, 226, 204))).save(f'{a.pub}/paper.jpg', quality=92)
# pelat peta
Image.fromarray(tint(fbm(3200, 3200, base=3), (120, 104, 78), (176, 158, 120))).save(f'{a.pub}/mapplate.jpg', quality=88)
# butir film
for i in range(4):
    Image.fromarray(rng.normal(128, 38, (720, 720)).clip(0, 255).astype(np.uint8)).resize((1440, 1440), Image.NEAREST).save(f'{a.pub}/grain{i}.png')
print('textures ok ->', a.pub, 'seed', a.seed)
