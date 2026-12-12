#!/usr/bin/env python3
"""prints.py <gambar...> [--color] [--long 1500] [--out public/prints]
Perlakuan "cetakan arsip" untuk foto user / Wikimedia: monokrom hangat (menyatukan sumber campuran), autokontras,
upscale LANCZOS, unsharp lembut. --color = pertahankan warna (foto berwarna/kolorisasi 70-90an) tapi dihangatkan.
Mencetak aspect (lebar/tinggi) untuk prop `aspect` di <Print>. Peringatan bila sumber < 800 px."""
import argparse, json, os
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter, ImageOps

ap = argparse.ArgumentParser(); ap.add_argument('src', nargs='+'); ap.add_argument('--long', type=int, default=1500)
ap.add_argument('--color', action='store_true'); ap.add_argument('--out', default='public/prints')
a = ap.parse_args(); os.makedirs(a.out, exist_ok=True); info = {}
mf = os.path.join(a.out, 'prints.json')
if os.path.exists(mf): info = json.load(open(mf, encoding='utf8'))
for src in a.src:
    im = ImageOps.exif_transpose(Image.open(src)); small = max(im.size) < 800
    im = im.convert('RGB') if a.color else im.convert('L'); im = ImageOps.autocontrast(im, cutoff=1)
    s = a.long / max(im.size); im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=2, percent=70, threshold=2))
    if a.color:
        arr = np.asarray(ImageEnhance.Color(im).enhance(0.75), np.float32) * np.array([1.04, 1.0, 0.9]); out = Image.fromarray(arr.clip(0, 255).astype(np.uint8))
    else:
        v = np.asarray(im, np.float32)[..., None] / 255; out = Image.fromarray((np.array((24, 19, 14)) * (1 - v) + np.array((238, 228, 208)) * v).clip(0, 255).astype(np.uint8))
    name = os.path.splitext(os.path.basename(src))[0].lower().replace(' ', '_') + '.jpg'
    dst = os.path.join(a.out, name); out.save(dst, quality=92)
    asp = round(out.width / out.height, 4); rel = os.path.relpath(dst, 'public').replace('\\', '/')
    info[rel] = {'aspect': asp, 'w': out.width, 'h': out.height, 'color': a.color, 'soft': small}
    print(f'{rel}  aspect={asp}' + ('  PERINGATAN: sumber < 800 px, akan terlihat lembut' if small else ''))
json.dump(info, open(mf, 'w', encoding='utf8'), indent=1)
