#!/usr/bin/env python3
"""map.py <basemap.geojson> <out.json> --lon0 94 --lon1 142 --lat-top 8 [--aspect 0.5625|1.0|1.78] [--w 3600] [--tol 2.5] [--only A,B]
Memproyeksikan batas wilayah (equirectangular berskala lintang) ke pelat W x H lalu menulis
{w,h,proj:{lon0,latTop,c,k},shapes:{NAMA:svgPath},labels:{NAMA:[x,y]}} untuk MapBase / mapXY() di kit.
- aspect = tinggi/lebar pelat (default 0.5625 = 16:9; pakai 1.0-1.3 untuk video 9:16 supaya peta mengisi layar tegak)
- tol = penyederhanaan garis dalam px pelat (lebih besar = file lebih kecil)
- only = simpan hanya wilayah ini (nama persis seperti dicetak); lainnya tetap digambar sebagai daratan polos 'LAND'
Pilih lon0/lon1/lat-top supaya wilayah cerita di tengah dengan margin (kamera butuh ruang meluncur)."""
import argparse, json, math

ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('out')
ap.add_argument('--lon0', type=float, required=True); ap.add_argument('--lon1', type=float, required=True); ap.add_argument('--lat-top', type=float, required=True)
ap.add_argument('--lat-c', type=float, default=None); ap.add_argument('--w', type=int, default=3600); ap.add_argument('--aspect', type=float, default=0.5625)
ap.add_argument('--tol', type=float, default=2.5); ap.add_argument('--only', default=None); ap.add_argument('--min-area', type=float, default=60.0)
a = ap.parse_args(); W = a.w; H = round(W * a.aspect)
latc = a.lat_c if a.lat_c is not None else a.lat_top - (a.lon1 - a.lon0) * a.aspect * 0.5
c = math.cos(math.radians(latc)); k = W / ((a.lon1 - a.lon0) * c); latBot = a.lat_top - H / k
P = lambda lon, lat: ((lon - a.lon0) * c * k, (a.lat_top - lat) * k)

def dp(pts, tol):
    if len(pts) < 4: return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True; st = [(0, len(pts) - 1)]
    while st:
        i, j = st.pop(); (x1, y1), (x2, y2) = pts[i], pts[j]; dx, dy = x2 - x1, y2 - y1; L = math.hypot(dx, dy) or 1e-9
        best, bi = -1, -1
        for m in range(i + 1, j):
            x0, y0 = pts[m]; d = abs(dy * x0 - dx * y0 + x2 * y1 - y2 * x1) / L if L > 1e-6 else math.hypot(x0 - x1, y0 - y1)
            if d > best: best, bi = d, m
        if best > tol: keep[bi] = True; st += [(i, bi), (bi, j)]
    return [p for p, kk in zip(pts, keep) if kk]

def area(pts): return abs(sum(pts[i][0] * pts[i - 1][1] - pts[i - 1][0] * pts[i][1] for i in range(len(pts)))) / 2

def rings(geom):
    if geom is None: return []
    return geom['coordinates'] if geom['type'] == 'Polygon' else [r for poly in geom['coordinates'] for r in poly]

only = set(x.strip() for x in a.only.split(',')) if a.only else None
g = json.load(open(a.src, encoding='utf8')); shapes = {}; big = {}
for f in g['features']:
    props = f.get('properties') or {}
    name = props.get('NAME') or props.get('name') or 'unnamed'
    if only is not None and name not in only: name = 'LAND'
    for r in rings(f.get('geometry')):
        xs = [p[0] for p in r]; ys = [p[1] for p in r]
        if max(xs) < a.lon0 - 3 or min(xs) > a.lon1 + 3 or max(ys) < latBot - 3 or min(ys) > a.lat_top + 3 or len(r) < 4: continue
        pts = dp([P(*p[:2]) for p in r], a.tol)
        ar = area(pts)
        if len(pts) < 3 or ar < a.min_area: continue
        shapes.setdefault(name, []).append('M' + 'L'.join(f'{x:.0f},{y:.0f}' for x, y in pts) + 'Z')
        if name not in big or ar > big[name][0]:
            cx = sum(p[0] for p in pts) / len(pts); cy = sum(p[1] for p in pts) / len(pts); big[name] = (ar, [round(cx), round(cy)])
labels = {n: v[1] for n, v in big.items() if n != 'LAND' and 0 < v[1][0] < W and 0 < v[1][1] < H and v[0] > W * H * 0.0015}
out = {'w': W, 'h': H, 'proj': {'lon0': a.lon0, 'latTop': a.lat_top, 'c': c, 'k': k}, 'shapes': {n: ' '.join(v) for n, v in shapes.items()}, 'labels': labels}
json.dump(out, open(a.out, 'w', encoding='utf8'), separators=(',', ':'))
import os
print(f'peta {W}x{H}, lintang {latBot:.1f}..{a.lat_top}, {len(shapes)} wilayah, {os.path.getsize(a.out) // 1024} KB')
print('nama wilayah:', ', '.join(sorted(shapes))[:1500])
