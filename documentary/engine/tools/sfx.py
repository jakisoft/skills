#!/usr/bin/env python3
"""sfx.py <outdir> : sintesis seluruh SFX gaya dokumenter (tanpa unduhan, orisinal). 48 kHz mono, puncak -3 dBFS.
Komponen kit memanggil nama-nama ini secara otomatis (Sfx name=...)."""
import os, sys, wave
import numpy as np

SR = 48000
out = sys.argv[1] if len(sys.argv) > 1 else 'public/sfx'
os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(11)
t = lambda d: np.arange(int(SR * d)) / SR

def bp(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X[(f < lo) | (f > hi)] = 0
    return np.fft.irfft(X, len(x))

def lp1(x, a=0.2):
    y = np.zeros_like(x); acc = 0.0
    for i, v in enumerate(x):
        acc += a * (v - acc); y[i] = acc
    return y

def save(name, x, peak=0.708):
    x = np.asarray(x, np.float64)
    x = x / (np.max(np.abs(x)) + 1e-9) * peak
    n = int(0.003 * SR); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    w = wave.open(f'{out}/{name}.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((x * 32767).astype(np.int16).tobytes()); w.close()

def noise(d): return rng.standard_normal(int(SR * d))
def place(buf, x, at):
    a = int(at * SR); b = min(len(buf), a + len(x)); buf[a:b] += x[:b - a]

# ---------- mesin tik ----------
def key(var=0.0):
    x = t(0.085); body = 900 + 320 * var
    clack = bp(noise(0.085), 1500, 7000) * np.exp(-x * 120)
    thud = np.sin(2 * np.pi * body * x) * np.exp(-x * 90) * 0.5 + np.sin(2 * np.pi * 170 * x) * np.exp(-x * 60) * 0.6
    return clack + thud
keys = [key(i / 3) for i in range(4)]
buf = np.zeros(int(SR * 8.2)); tt = 0.0
while tt < 8.0:
    k = keys[rng.integers(4)] * rng.uniform(0.7, 1.0)
    if rng.random() < 0.12: k = k * 0.6 + np.r_[np.sin(2 * np.pi * 120 * t(0.085)) * np.exp(-t(0.085) * 40), np.zeros(0)] * 0.8
    place(buf, k, tt); tt += 1 / 18 + rng.uniform(-0.012, 0.012)
save('type', buf)
x = t(0.9); save('ding', (np.sin(2 * np.pi * 2093 * x) + 0.45 * np.sin(2 * np.pi * 4186 * x) + 0.2 * np.sin(2 * np.pi * 3136 * x)) * np.exp(-x * 5.5))
# teletype: ketukan mekanis cepat
buf = np.zeros(int(SR * 2.2)); tt = 0.0
while tt < 2.1:
    place(buf, bp(noise(0.03), 900, 6000) * np.exp(-t(0.03) * 140) * rng.uniform(0.5, 1), tt); tt += 1 / 32
hum = 0.12 * np.sign(np.sin(2 * np.pi * 50 * t(2.2)))
save('teletype', buf + bp(hum, 40, 400))

# ---------- kertas ----------
def rustle(d, lo=1200, hi=9000, mod=23):
    x = t(d); n = bp(noise(d), lo, hi)
    env = np.sin(np.pi * np.clip(x / d, 0, 1)) ** 2 * (1 + 0.35 * np.sin(2 * np.pi * mod * x + rng.uniform(0, 6)))
    return n * env
save('paper', rustle(0.45))
x = t(0.55); save('paper2', rustle(0.55, 900, 7000, 17) + 0.5 * np.sin(2 * np.pi * 95 * x) * np.exp(-x * 25) * (x > 0.38))
save('newspaper', np.r_[rustle(0.35, 700, 8000, 31), rustle(0.5, 500, 6000, 13)] + 0.0)
save('mapopen', np.r_[rustle(0.3, 600, 7000, 11) * 0.7, rustle(0.6, 500, 6000, 9)])
x = t(0.6); save('folder', rustle(0.6, 500, 5000, 7) * 0.7 + np.sin(2 * np.pi * 80 * x) * np.exp(-x * 18) * (x > 0.2))
x = t(0.42); crack = np.zeros_like(x)
for i in range(0, len(x) - 300, 180): crack[i:i + 300] += bp(noise(300 / SR), 2000, 9000) * np.exp(-np.arange(300) / 40) * rng.uniform(0.3, 1)
save('tear', crack * np.linspace(1, 0.4, len(x)))
x = t(0.12); save('pin', np.sin(2 * np.pi * 3100 * x) * np.exp(-x * 70) + bp(noise(0.12), 2000, 8000) * np.exp(-x * 200))
x = t(0.35); save('shutter', bp(noise(0.35), 1000, 8000) * (np.exp(-x * 60) + 0.7 * np.exp(-np.abs(x - 0.12) * 80)) + 0.4 * np.sin(2 * np.pi * 600 * x) * np.exp(-x * 50))

# ---------- pena, benang, stabilo ----------
x = t(1.6); m = 0.55 + 0.45 * np.abs(np.sin(2 * np.pi * 6.5 * x)); save('pen', bp(noise(1.6), 2500, 8000) * m)
x = t(1.6); m = 0.6 + 0.4 * np.abs(np.sin(2 * np.pi * 3.2 * x)); save('marker', bp(noise(1.6), 1200, 5000) * m)
x = t(0.45); f = 600 + 900 * x / 0.45; ph = 2 * np.pi * np.cumsum(f) / SR
save('string', 0.25 * np.sin(ph) * np.sin(np.pi * x / 0.45) + bp(noise(0.45), 3000, 9000) * np.sin(np.pi * x / 0.45) * 0.6)

# ---------- stempel, dentum, angka ----------
x = t(0.5); f = 70 + 160 * np.exp(-x * 40); ph = 2 * np.pi * np.cumsum(f) / SR
save('stamp', np.sin(ph) * np.exp(-x * 13) + 0.7 * bp(noise(0.5), 300, 3000) * np.exp(-x * 60))
x = t(0.9); f = 48 + 60 * np.exp(-x * 20); ph = 2 * np.pi * np.cumsum(f) / SR
save('thump', np.sin(ph) * np.exp(-x * 6) + 0.25 * bp(noise(0.9), 60, 900) * np.exp(-x * 12))
buf = np.zeros(int(SR * 3.0)); tt = 0.0; step = 1 / 26
while tt < 2.95:
    x = t(0.03); place(buf, np.sign(np.sin(2 * np.pi * 1700 * x)) * np.exp(-x * 110) * 0.6 + bp(noise(0.03), 2000, 7000) * np.exp(-x * 160) * 0.5, tt); tt += step
save('roll', buf)
x = t(0.14); save('blip', np.sin(2 * np.pi * 880 * x) * np.exp(-x * 30) + 0.4 * np.sin(2 * np.pi * 1320 * x) * np.exp(-x * 40))
x = t(1.2); save('glow', (bp(noise(1.2), 2500, 9000) * 0.35 + np.sin(2 * np.pi * 440 * x) * 0.25 + np.sin(2 * np.pi * 660 * x) * 0.15) * np.sin(np.pi * x / 1.2) ** 2)
x = t(0.5); save('glass', np.sin(2 * np.pi * 2600 * x) * np.exp(-x * 14) * 0.4 + rustle(0.5, 800, 5000, 4) * 0.6)

# ---------- kamera ----------
def whoosh(d, lo, hi, seed=0):
    x = t(d); n = noise(d); segs = np.array_split(n, 8)
    y = np.concatenate([bp(sg, lo + (hi - lo) * i / 16, lo + (hi - lo) * (i + 2) / 10) for i, sg in enumerate(segs)])
    return y * np.sin(np.pi * np.clip(x / d, 0, 1)) ** 2.2
save('whoosh', whoosh(0.7, 200, 3500))
save('whoosh2', whoosh(0.85, 150, 2600)[::-1].copy() * 0.6 + whoosh(0.85, 150, 2600) * 0.6)
save('whip', whoosh(0.35, 400, 6000))
x = t(0.7); save('flash', bp(noise(0.7), 500, 8000) * (x / 0.7) ** 2.5 + 0.4 * np.sin(2 * np.pi * (200 + 900 * x) * x) * (x / 0.7) ** 3)

# ---------- perang / peristiwa ----------
x = t(2.4); f = 36 + 70 * np.exp(-x * 14); ph = 2 * np.pi * np.cumsum(f) / SR
save('boom', np.sin(ph) * np.exp(-x * 2.0) + 0.8 * bp(noise(2.4), 40, 900) * np.exp(-x * 2.6) + 0.6 * bp(noise(2.4), 900, 5000) * np.exp(-x * 25))
x = t(0.8); f = 60 + 140 * np.exp(-x * 25); ph = 2 * np.pi * np.cumsum(f) / SR
save('burst', np.sin(ph) * np.exp(-x * 6) + 0.6 * bp(noise(0.8), 300, 6000) * np.exp(-x * 9))
x = t(2.6); f0 = 95 * (1 + 0.05 * np.tanh((1.3 - x) * 3)); ph = 2 * np.pi * np.cumsum(f0) / SR
eng = np.sign(np.sin(ph)) * 0.4 + np.sin(2 * ph) * 0.3 + 0.3 * bp(noise(2.6), 200, 1500)
save('plane', bp(eng, 60, 3000) * np.sin(np.pi * x / 2.6) ** 1.5)
x = t(2.5); rum = bp(noise(2.5), 30, 180) * 1.5; cl = np.zeros_like(x)
for i in range(0, len(x) - 600, int(SR / 9)): cl[i:i + 600] += bp(noise(600 / SR), 1500, 5000) * np.exp(-np.arange(600) / 90) * 0.5
save('tank', rum + cl)
x = t(1.6); f = 108 + 2 * np.sin(2 * np.pi * 5 * x); ph = 2 * np.pi * np.cumsum(f) / SR
horn = sum(np.sin(k * ph) / k for k in range(1, 9)); env = np.clip(x / 0.15, 0, 1) * np.clip((1.6 - x) / 0.4, 0, 1)
save('horn', bp(horn, 60, 1600) * env)
buf = bp(noise(3.0), 200, 3000) * 0.25
for i in range(140):
    place(buf, bp(noise(0.02), 1500, 8000) * np.exp(-t(0.02) * 200) * rng.uniform(0.3, 1.2), rng.uniform(0, 2.95))
save('fire', buf)
buf = np.zeros(int(SR * 2.6))
for i in range(10):
    tt = i * 0.26; x = t(0.12); place(buf, (bp(noise(0.12), 100, 2500) * np.exp(-x * 45) + 0.6 * np.sin(2 * np.pi * 90 * x) * np.exp(-x * 40)) * (1 if i % 2 else 0.8), tt)
save('march', buf)

# ---------- lapisan suasana (loop) ----------
x = t(4.0); clat = np.zeros_like(x); step = int(SR / 18)
for i in range(0, len(x) - 400, step): clat[i:i + 400] += bp(noise(400 / SR), 1500, 6000) * np.exp(-np.arange(400) / 60) * (0.7 + 0.3 * rng.random())
save('projector', clat + 0.15 * np.sin(2 * np.pi * 50 * x) + 0.06 * bp(noise(4.0), 100, 2000))
buf = np.zeros(int(SR * 2.0))
for i, f0 in enumerate([2400, 1900]):
    x = t(0.05); place(buf, np.sin(2 * np.pi * f0 * x) * np.exp(-x * 120) + bp(noise(0.05), 3000, 8000) * np.exp(-x * 200) * 0.5, i * 1.0)
save('clock', buf)
print('sfx ok ->', out, len([f for f in os.listdir(out) if f.endswith('.wav')]), 'files')
