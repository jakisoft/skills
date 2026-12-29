const W = 1080, H = 1920;
const stage = document.getElementById('stage');
const ctx = stage.getContext('2d');
ctx.imageSmoothingQuality = 'low';

const DUR = 81.0;

const LYRICS = [
  { t0: 0.15, t1: 5.04, text: 'do you think i have forgotten?' },
  { t0: 5.04, t1: 10.11, text: 'do you think i have forgotten?' },
  { t0: 10.11, t1: 15.15, text: 'do you think i have forgotten' },
  { t0: 15.15, t1: 20.4, text: 'about you?' },
  { t0: 20.4, t1: 25.68, text: "there was something 'bout you that now i can't remember" },
  { t0: 25.68, t1: 30.46, text: "it's the same damn thing that made my heart surrender" },
  { t0: 30.46, t1: 35.58, text: 'and i miss you on a train, i miss you in the morning' },
  { t0: 35.58, t1: 39.54, text: 'i never know what to think about' },
  { t0: 39.54, t1: 45.18, text: "i think about you (so don't let go)" },
  { t0: 45.18, t1: 50.22, text: "about you (so don't let go)" },
  { t0: 50.22, t1: 55.15, text: 'do you think i have forgotten' },
  { t0: 55.15, t1: 60.26, text: "about you? (don't let go)" },
  { t0: 60.26, t1: 65.11, text: 'about you' },
  { t0: 65.11, t1: 70.15, text: 'about you' },
  { t0: 70.15, t1: 75.25, text: 'do you think i have forgotten' },
  { t0: 75.25, t1: 80.2, text: "about you? (don't let go)" },
];

const C = {
  fn: '#ffd166',
  fn2: '#ffb454',
  str: '#ff5fa2',
  str2: '#ff8f5e',
  punc: '#79d4ff',
  cmt: '#6f8a72',
  num: '#c792ea',
  dim: '#4d5561',
  cyan: '#00e5ff',
  magenta: '#ff2bd6',
  term: '#9fe8b0',
  warn: '#ffb454',
  err: '#ff4d5e',
  ok: '#58e07a',
};

const FONT = '"Cascadia", "DejaVu Sans Mono", monospace';
const FS = 76;
const LH = 168;
const X0 = 104;
const PAD = 28;
const SHARP_SCALE = 1.6;

async function loadFont(family, url) {
  const f = new FontFace(family, `url(${url})`);
  await f.load();
  document.fonts.add(f);
}

const measure = document.createElement('canvas').getContext('2d');

function mkTok(text, color) {
  return { text, color, width: 0, x: 0 };
}

const FILL_A = [
  [['const ', C.num], ['you', C.fn], [' = ', C.punc], ['memory', C.fn2], ['.', C.punc], ['leak', C.fn2], ['();', C.punc]],
  [['if ', C.num], ['(!', C.punc], ['i', C.fn], ['.', C.punc], ['canRemember', C.fn2], [') ', C.punc], ['{', C.punc]],
  [['return ', C.num], ['aboutYou', C.fn], [';', C.punc]],
  [['let ', C.num], ['go', C.fn], [' = ', C.punc], ['false', C.num], [';', C.punc]],
  [['train', C.fn2], ['.', C.punc], ['pass', C.fn2], ['(', C.punc], ['morning', C.fn], [');', C.punc]],
  [['while ', C.num], ['(', C.punc], ['still', C.fn], [') ', C.punc], ['{ ', C.punc], ['miss', C.fn], ['(); ', C.punc], ['}', C.punc]],
  [['surrender', C.fn], ['(', C.punc], ['heart', C.fn], [');', C.punc]],
  [['you', C.fn2], ['.', C.punc], ['give', C.fn2], ['(', C.punc], ['me', C.fn], [')', C.punc]],
];

const FILL_B = [
  '// same damn thing',
  '// never forgotten',
  "// so don't let go",
  '// in the morning',
  '// on a train',
  '// memory leak',
];

function lyricTokens(text, i) {
  if (i % 2 === 0) {
    const fn = ['about', 'remember', 'miss', 'aboutYou'][i % 4];
    return [
      [fn, C.fn],
      ['(', C.punc],
      [`"${text}"`, C.str],
      [');', C.punc],
    ];
  }
  return [['// ', C.dim], [text, C.cmt]];
}

function toks(spec) {
  return spec.map(([text, color]) => mkTok(text, color));
}

const rows = [];

function pushRow(spec, y, x, lyricIndex, kind) {
  rows.push({ id: rows.length, tokens: toks(spec), y, x, lyricIndex, kind });
}

LYRICS.forEach((L, i) => {
  const y = 460 + i * 3 * LH;
  pushRow(FILL_A[i % FILL_A.length], y, X0 + ((i * 37) % 3) * 84, -1, 'filler');
  pushRow(lyricTokens(L.text, i), y + LH, X0 + ((i * 53) % 2) * 64, i, 'lyric');
  const fb = FILL_B[i % FILL_B.length];
  pushRow([['// ', C.dim], [fb.slice(3), C.cmt]], y + 2 * LH, X0 + 36 + ((i * 29) % 3) * 58, -1, 'comment');
});

const TERM_Y = 460 + LYRICS.length * 3 * LH + 240;
const TERM_LINES = [
  { t: 76.6, spec: [['~/about-you', C.term], [' $ ', C.dim], ['bun run aboutYou.ts', C.punc]] },
  { t: 77.6, spec: [['warn  in 4: ', C.warn], ['same damn thing still referenced', C.term]] },
  { t: 78.4, spec: [['error in 13: ', C.err], ['memory leak - never forgotten', C.term]] },
  { t: 79.1, spec: [['✓ done - 0 errors', C.ok]] },
  { t: 79.7, spec: [['// wm: @jakisoft · built by jaky.dev', C.dim]] },
];

function layout() {
  measure.font = `${FS}px ${FONT}`;
  for (const row of rows) {
    let x = 0;
    for (const tk of row.tokens) {
      tk.width = measure.measureText(tk.text).width;
      tk.x = x;
      x += tk.width;
    }
    row.width = x;
    row.full = row.tokens.map((t) => t.text).join('');
    row.charX = new Array(row.full.length + 1);
    let prefixLen = 0;
    let prefixW = 0;
    for (let ti = 0; ti < row.tokens.length; ti++) {
      const tk = row.tokens[ti];
      const last = ti === row.tokens.length - 1;
      for (let k = 0; k <= tk.text.length; k++) {
        if (k === tk.text.length && !last) continue;
        row.charX[prefixLen + k] = prefixW + measure.measureText(tk.text.slice(0, k)).width;
      }
      prefixLen += tk.text.length;
      prefixW += tk.width;
    }
    row.charX[row.full.length] = row.width;
  }
}

function tokenAt(row, ci) {
  let start = 0;
  for (let i = 0; i < row.tokens.length; i++) {
    const len = row.tokens[i].text.length;
    if (ci <= start + len) return i;
    start += len;
  }
  return row.tokens.length - 1;
}

// ---------------------------------------------------------------- row cache

const cache = new Map();
const CACHE_MAX = 14;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

function tintFrom(src, color) {
  const c = makeCanvas(src.width, src.height);
  const g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

function blurFrom(src, px) {
  const c = makeCanvas(src.width, src.height);
  const g = c.getContext('2d');
  g.filter = `blur(${px}px)`;
  g.drawImage(src, 0, 0);
  return c;
}

function buildRow(row) {
  const w = Math.ceil(row.width + PAD * 2);
  const h = Math.ceil(FS * 1.9);

  const sharp = makeCanvas(w * SHARP_SCALE, h * SHARP_SCALE);
  const g = sharp.getContext('2d');
  g.scale(SHARP_SCALE, SHARP_SCALE);
  g.font = `${FS}px ${FONT}`;
  g.textBaseline = 'alphabetic';
  for (const tk of row.tokens) {
    g.fillStyle = tk.color;
    g.fillText(tk.text, PAD + tk.x, FS * 1.3);
  }

  const base = makeCanvas(w, h);
  base.getContext('2d').drawImage(sharp, 0, 0, w, h);

  return { sharp, base, w, h, variants: {} };
}

function variant(v, name) {
  let img = v.variants[name];
  if (img) return img;
  if (name === 'base') return (v.variants[name] = v.base);
  if (name === 'b4') img = blurFrom(v.base, 4);
  else if (name === 'b10') img = blurFrom(v.base, 10);
  else if (name === 'b22') img = blurFrom(v.base, 22);
  else if (name === 'glow') img = blurFrom(v.base, 7);
  else if (name === 'cyan') img = tintFrom(v.base, C.cyan);
  else if (name === 'magenta') img = tintFrom(v.base, C.magenta);
  v.variants[name] = img;
  return img;
}

function getRow(row) {
  let v = cache.get(row.id);
  if (v) {
    cache.delete(row.id);
    cache.set(row.id, v);
    return v;
  }
  v = buildRow(row);
  cache.set(row.id, v);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
  return v;
}

// ---------------------------------------------------------------- camera

const lyricRows = LYRICS.map((_, i) => rows.find((r) => r.lyricIndex === i));

const smooth = (u) => {
  u = Math.max(0, Math.min(1, u));
  return u * u * (3 - 2 * u);
};

function typedChars(row, t, t0, t1) {
  const dur = Math.max(0.4, t1 - t0);
  const rate = row.full.length / (dur * 0.72);
  return Math.max(0, Math.min(row.full.length, Math.floor((t - t0 - 0.12) * rate)));
}

const camKeys = [];
function addKey(t, x, y, z) {
  camKeys.push({ t, x, y, z });
}

function buildCam() {
  camKeys.length = 0;
  for (let i = 0; i < LYRICS.length; i++) {
    const L = LYRICS[i];
    const row = lyricRows[i];
    const dur = Math.max(0.6, L.t1 - L.t0);
    const span = (row.charX[row.full.length] || row.width) + 30;
    if (span < 720) {
      const z0 = Math.min(1.95, Math.max(1.15, 1080 / (span + 260)));
      addKey(L.t0, row.x + span * 0.1, row.y + 72, z0);
      addKey(L.t0 + dur * 0.5, row.x + span * 0.5, row.y + 68, z0 * 0.88);
      addKey(L.t0 + dur * 0.85, row.x + span * 0.85, row.y + 76, z0 * 0.78);
    } else {
      addKey(L.t0, row.x + 60, row.y + 72, 1.95);
      addKey(L.t0 + dur * 0.45, row.x + row.width * 0.42, row.y + 68, 1.5);
      addKey(L.t0 + dur * 0.8, row.x + row.width * 0.92, row.y + 76, 1.22);
    }
    if (L.t0 >= 74) break;
  }
  const termCx = 60 + BOX_W / 2;
  const termCy = TERM_Y - 40 + BOX_H / 2;
  addKey(77.3, termCx, termCy - 30, 1.02);
  addKey(79.4, termCx, termCy, 0.96);
  addKey(DUR, termCx, termCy - 20, 0.88);
  camKeys.sort((a, b) => a.t - b.t);
}

function camAt(t) {
  if (t <= camKeys[0].t) return { x: camKeys[0].x, y: camKeys[0].y, z: camKeys[0].z };
  for (let i = 0; i < camKeys.length - 1; i++) {
    const a = camKeys[i], b = camKeys[i + 1];
    if (t >= a.t && t <= b.t) {
      const u = smooth((t - a.t) / Math.max(0.001, b.t - a.t));
      return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u };
    }
  }
  const last = camKeys[camKeys.length - 1];
  return { x: last.x, y: last.y, z: last.z };
}

// ---------------------------------------------------------------- overlays

const vignette = makeCanvas(W, H);
{
  const g = vignette.getContext('2d');
  const grd = g.createRadialGradient(W / 2, H / 2, H * 0.18, W / 2, H / 2, H * 0.78);
  grd.addColorStop(0, 'rgba(0,0,0,0)');
  grd.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  grd.addColorStop(1, 'rgba(0,0,0,0.92)');
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
}

const grains = [];
for (let k = 0; k < 3; k++) {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const img = g.createImageData(W, H);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = (Math.random() * 255) | 0;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 12;
  }
  g.putImageData(img, 0, 0);
  grains.push(c);
}

const banding = makeCanvas(W, H);
{
  const g = banding.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0.07)';
  for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
}

// ---------------------------------------------------------------- draw

function drawRow(row, cam, t, opts) {
  const wApprox = row.width + PAD * 2;
  const hApprox = FS * 1.9;
  const dyA = (row.y + hApprox / 2 - cam.y) * cam.z + H / 2;
  const dxA = (row.x + wApprox / 2 - cam.x) * cam.z + W / 2;
  if (dyA + (hApprox * cam.z) / 2 < -160 || dyA - (hApprox * cam.z) / 2 > H + 160) return;
  if (dxA + (wApprox * cam.z) / 2 < -160 || dxA - (wApprox * cam.z) / 2 > W + 160) return;

  const v = getRow(row);
  const dy = (row.y + v.h / 2 - cam.y) * cam.z + H / 2;
  const dx = (row.x + v.w / 2 - cam.x) * cam.z + W / 2;
  const w = v.w * cam.z;
  const h = v.h * cam.z;

  const left = dx - w / 2;
  const top = dy - h / 2;
  const focus = Math.abs(dy - H / 2);
  const alpha = Math.max(0.12, 1 - focus / 1500);
  const ca = Math.min(6, (focus / 500) * 6) * cam.z * 0.6;

  if (!opts) {
    const name = focus < 150 ? 'base' : focus < 260 ? 'b10' : 'b22';
    ctx.globalAlpha = alpha;
    ctx.drawImage(variant(v, name), left, top, w, h);
    if (name !== 'b22') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha * 0.26;
      ctx.drawImage(variant(v, 'glow'), left, top, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (ca > 0.6) {
      ctx.globalAlpha = alpha * 0.3;
      ctx.drawImage(variant(v, 'cyan'), left - ca, top, w, h);
      ctx.drawImage(variant(v, 'magenta'), left + ca, top, w, h);
    }
    ctx.globalAlpha = 1;
    return;
  }

  const { clipChars } = opts;

  if (focus >= 260) {
    ctx.globalAlpha = alpha;
    ctx.drawImage(variant(v, 'b22'), left, top, w, h);
    ctx.globalAlpha = 1;
    return;
  }

  const clipW = Math.min(w, (PAD + row.charX[clipChars] + 8) * cam.z);

  if (opts.pillTok >= 0 && clipChars < row.full.length) {
    const tk = row.tokens[opts.pillTok];
    ctx.globalAlpha = alpha * 0.12;
    ctx.fillStyle = tk.color;
    ctx.fillRect(left + (PAD + tk.x - 6) * cam.z, top + FS * 0.35 * cam.z, (tk.width + 12) * cam.z, FS * 1.15 * cam.z);
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, clipW, h);
  ctx.clip();

  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha * 0.26;
  ctx.drawImage(variant(v, 'glow'), left, top, w, h);
  ctx.globalCompositeOperation = 'source-over';

  if (ca > 0.6) {
    ctx.globalAlpha = alpha * 0.3;
    ctx.drawImage(variant(v, 'cyan'), left - ca, top, w, h);
    ctx.drawImage(variant(v, 'magenta'), left + ca, top, w, h);
  }

  ctx.globalAlpha = alpha;
  ctx.drawImage(v.sharp, left, top, w, h);
  ctx.restore();

  const cx = left + (PAD + row.charX[clipChars]) * cam.z;
  const blink = 0.55 + 0.45 * Math.sin(t * 14);
  ctx.globalAlpha = alpha * blink;
  ctx.fillStyle = '#9ff0ff';
  ctx.fillRect(cx, top + FS * 0.42 * cam.z, Math.max(3, 3 * cam.z), FS * 1.03 * cam.z);

  ctx.globalAlpha = 1;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

const BOX_W = 980;
const BOX_H = 120 + TERM_LINES.length * 96;

function drawTerminal(t, cam) {
  if (t < TERM_LINES[0].t - 0.2) return;
  const dx = (60 - cam.x) * cam.z + W / 2;
  const dy = (TERM_Y - 40 - cam.y) * cam.z + H / 2;

  ctx.save();
  ctx.translate(dx, dy);
  ctx.scale(cam.z, cam.z);

  ctx.fillStyle = 'rgba(8,10,14,0.85)';
  ctx.strokeStyle = 'rgba(120,140,160,0.25)';
  ctx.lineWidth = 2;
  roundRect(ctx, 0, 0, BOX_W, BOX_H, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1d222b';
  ctx.fillRect(4, 4, BOX_W - 8, 44);

  ctx.font = `30px ${FONT}`;
  ctx.textBaseline = 'alphabetic';
  let y = 96;
  for (const line of TERM_LINES) {
    if (t < line.t) break;
    const u = smooth((t - line.t) / 0.28);
    const totalChars = line.spec.reduce((s, [x]) => s + x.length, 0);
    const n = Math.max(1, Math.floor(u * totalChars));
    let used = 0;
    let x = 34;
    ctx.globalAlpha = Math.min(1, 0.25 + u);
    for (const [text, color] of line.spec) {
      if (used >= n) break;
      const part = text.slice(0, n - used);
      ctx.fillStyle = color;
      ctx.fillText(part, x, y);
      x += ctx.measureText(part).width;
      used += part.length;
    }
    y += 96;
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

// ---------------------------------------------------------------- frame

function seek(t) {
  t = Math.max(0, Math.min(DUR, t));
  const cam = camAt(t);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, W, H);

  const order = rows
    .map((row) => ({ row, d: Math.abs((row.y - cam.y) * cam.z) }))
    .sort((a, b) => b.d - a.d);

  for (const { row } of order) {
    if (row.lyricIndex >= 0) {
      const L = LYRICS[row.lyricIndex];
      const n = typedChars(row, t, L.t0, L.t1);
      drawRow(row, cam, t, { clipChars: n, pillTok: tokenAt(row, n) });
    } else {
      drawRow(row, cam, t, null);
    }
  }

  drawTerminal(t, cam);

  ctx.drawImage(vignette, 0, 0);
  ctx.drawImage(banding, 0, 0);

  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.45;
  ctx.drawImage(grains[Math.floor(t * 30) % grains.length], 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  let fade = 1;
  if (t < 0.7) fade = smooth(t / 0.7);
  if (t > 79.6) fade = 1 - smooth((t - 79.6) / 1.4);
  if (fade < 1) {
    ctx.fillStyle = `rgba(0,0,0,${1 - fade})`;
    ctx.fillRect(0, 0, W, H);
  }
}

window.__seek = seek;
window.__motion = { duration: DUR, fps: 30, width: W, height: H };
window.__dbg = { rows, getRow, camAt, cache, camKeys };

loadFont('Cascadia', '/assets/CascadiaCode.ttf')
  .then(() => {
    layout();
    buildCam();
    seek(0);
    window.__ready = true;
  })
  .catch((e) => {
    window.__error = String(e);
  });
