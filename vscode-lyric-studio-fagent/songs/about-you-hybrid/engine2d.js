import { META, LYRICS, PHOTO_BEATS, TERMINAL_AT } from './choreography.js';

const W = META.width;
const H = META.height;

const C = {
  bg: '#1e1e1e',
  title: '#3c3c3c',
  tabBg: '#252526',
  tabActive: '#1e1e1e',
  border: '#2b2b2b',
  accent: '#007acc',
  fg: '#d4d4d4',
  dim: '#858585',
  gutter: '#6e7681',
  blue: '#9cdcfe',
  pink: '#c586c0',
  yellow: '#dcdcaa',
  teal: '#4ec9b0',
  orange: '#ce9178',
  gold: '#ffd866',
  green: '#6a9955',
  white: '#ffffff',
};

const ED = {
  titleH: 64,
  tabH: 54,
  crumbH: 42,
  statusH: 46,
  gutterW: 96,
  miniW: 54,
  font: 44,
  lineH: 72,
  top: 74,
};

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const easeOut = (t) => { t = clamp(t); return 1 - Math.pow(1 - t, 3); };
const easeInOut = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const mmss = (s) => {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
};

function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function loadFont(family, url) {
  const f = new FontFace(family, `url(${url})`);
  await f.load();
  document.fonts.add(f);
}

const IMG = {};
function loadImage(key, url) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => { IMG[key] = im; res(im); };
    im.onerror = () => rej(new Error(`image failed: ${url}`));
    im.src = url;
  });
}

// ---------------------------------------------------------------- words

function tokenize(text) {
  return text.split(/\s+/).filter(Boolean);
}

const norm = (w) => w.toLowerCase().replace(/[^a-z']/g, '');

function buildWordTimings(rawWords) {
  const out = [];
  let wi = 0;
  for (const line of LYRICS) {
    const toks = tokenize(line.text);
    const times = [];
    for (let k = 0; k < toks.length; k++) {
      const want = norm(toks[k]);
      let found = -1;
      for (let j = wi; j < Math.min(rawWords.length, wi + 10); j++) {
        if (norm(rawWords[j].word) === want) { found = j; break; }
      }
      if (found >= 0) {
        times.push({ t0: rawWords[found].t0, t1: rawWords[found].t1 });
        wi = found + 1;
      } else {
        times.push(null);
      }
    }
    const span = line.t1 - line.t0;
    const per = span / Math.max(1, toks.length);
    const matched = times.filter(Boolean);
    if (matched.length >= 2) {
      const a = matched[0].t0;
      const b = matched[matched.length - 1].t1;
      const scale = b - a > 0.4 ? span / (b - a) : 1;
      for (const tm of matched) { tm.t0 = line.t0 + (tm.t0 - a) * scale; tm.t1 = line.t0 + (tm.t1 - a) * scale; }
    }
    for (let k = 0; k < toks.length; k++) {
      if (!times[k]) times[k] = { t0: line.t0 + per * k, t1: line.t0 + per * (k + 1) };
      times[k].t0 = clamp(times[k].t0, line.t0, line.t1);
      times[k].t1 = clamp(times[k].t1, times[k].t0 + 0.05, line.t1);
    }
    out.push({ ...line, tokens: toks, times });
  }
  return out;
}

// ---------------------------------------------------------------- state

let ctx;
let canvas;
let LINES = [];
let grainTile = null;
const treated = {};
let wordCloud = [];
let codeLines = [];
let codeScroll = 0;

const PHOTO = {};
const PHOTO_FILES = ['band_00.jpg', 'band_03.jpg', 'band_04.jpg', 'band_06.jpg', 'band_07.jpg', 'bfiafl_cover.jpg', 'live_cover.jpg'];

function makeGrain() {
  const c = document.createElement('canvas');
  c.width = c.height = 220;
  const g = c.getContext('2d');
  const d = g.createImageData(220, 220);
  const rnd = mulberry32(7);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = 128 + (rnd() - 0.5) * 255;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  grainTile = c;
}

function treatPhoto(name) {
  if (treated[name]) return treated[name];
  const im = PHOTO[name];
  const c = document.createElement('canvas');
  const scale = Math.min(1, 1600 / Math.max(im.width, im.height));
  c.width = Math.round(im.width * scale);
  c.height = Math.round(im.height * scale);
  const g = c.getContext('2d');
  g.filter = 'grayscale(1) contrast(1.03) brightness(1.34)';
  g.drawImage(im, 0, 0, c.width, c.height);
  g.filter = 'none';
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = 0.6;
  const grd = g.createLinearGradient(0, 0, 0, c.height);
  grd.addColorStop(0, '#3a4353');
  grd.addColorStop(0.55, '#262c37');
  grd.addColorStop(1, '#12151b');
  g.fillStyle = grd;
  g.fillRect(0, 0, c.width, c.height);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'screen';
  const warm = g.createRadialGradient(c.width * 0.5, c.height * 0.42, 0, c.width * 0.5, c.height * 0.42, Math.max(c.width, c.height) * 0.7);
  warm.addColorStop(0, 'rgba(255,170,110,0.16)');
  warm.addColorStop(1, 'rgba(255,170,110,0)');
  g.fillStyle = warm;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-over';
  treated[name] = c;
  return c;
}

async function init({ wordsUrl = '/assets/words_window.json' } = {}) {
  canvas = document.getElementById('stage');
  canvas.width = W;
  canvas.height = H;
  ctx = canvas.getContext('2d', { alpha: false });

  await Promise.all([
    loadFont('Cascadia Code', '/assets/CascadiaCode.ttf'),
    loadFont('Instrument Serif', '/assets/InstrumentSerif-Regular.ttf'),
    loadFont('Instrument Serif Italic', '/assets/InstrumentSerif-Italic.ttf'),
    loadFont('Inter', '/assets/Inter.ttf'),
  ]);

  await Promise.all(PHOTO_FILES.map((f) => loadImage(f, `/photos/${f}`)));
  Object.assign(PHOTO, IMG);

  const raw = await (await fetch(wordsUrl)).json();
  wordCloud = raw;
  LINES = buildWordTimings(raw);
  makeGrain();
  for (const n of Object.keys(PHOTO)) treatPhoto(n);
}

// ---------------------------------------------------------------- code scene

const KEYWORDS = new Set(['do', 'have', 'never', 'what', 'that', 'was', 'and', 'the', 'in', 'it']);
const FUNCS = new Set(['think', 'forgotten', 'remember', 'surrender', 'miss', 'know']);
const STRINGS = new Set(["it's", "can't", "don't", "i'm"]);

function wordColor(w) {
  const n = norm(w);
  if (n === 'you') return C.blue;
  if (n === 'about') return C.teal;
  if (w.includes('?')) return C.gold;
  if (w.startsWith('(')) return C.orange;
  if (STRINGS.has(n)) return C.orange;
  return C.fg;
}

function mono(size, weight = '400') {
  return `${weight} ${size}px "Cascadia Code", monospace`;
}

function ui(size, weight = '400') {
  return `${weight} ${size}px "Inter", sans-serif`;
}

function drawTitleBar() {
  ctx.fillStyle = C.title;
  ctx.fillRect(0, 0, W, ED.titleH);
  ctx.font = ui(20);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e6e6e6';
  ctx.fillText('about-you.ts  —  about-you-hybrid', W / 2, ED.titleH / 2);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9b9b9b';
  ctx.fillText('Visual Studio Code', W - 26, ED.titleH / 2);
  ctx.textAlign = 'left';
}

function drawTabs(active = 0) {
  const y = ED.titleH;
  ctx.fillStyle = C.tabBg;
  ctx.fillRect(0, y, W, ED.tabH);
  const tabs = ['about-you.ts', 'you.png', 'bridge.md'];
  let x = 0;
  ctx.textBaseline = 'middle';
  ctx.font = ui(21);
  tabs.forEach((name, i) => {
    const on = i === active;
    const w = ctx.measureText(name).width + 74;
    if (on) {
      ctx.fillStyle = C.tabActive;
      ctx.fillRect(x, y, w, ED.tabH);
      ctx.fillStyle = C.accent;
      ctx.fillRect(x, y, w, 3);
    }
    ctx.fillStyle = on ? '#ffffff' : '#9a9a9a';
    const icon = name.endsWith('.ts') ? 'TS' : name.endsWith('.png') ? '▨' : '#';
    ctx.fillStyle = name.endsWith('.ts') ? '#3b8eea' : on ? '#d0d0d0' : '#7d7d7d';
    ctx.font = mono(16);
    ctx.fillText(icon, x + 20, y + ED.tabH / 2 + 1);
    ctx.fillStyle = on ? '#ffffff' : '#9a9a9a';
    ctx.font = ui(21);
    ctx.fillText(name, x + 46, y + ED.tabH / 2 + 1);
    x += w;
  });
}

function drawBreadcrumb(text) {
  const y = ED.titleH + ED.tabH;
  ctx.fillStyle = C.tabActive;
  ctx.fillRect(0, y, W, ED.crumbH);
  ctx.font = ui(20);
  ctx.fillStyle = '#a8a8a8';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, ED.gutterW + 8, y + ED.crumbH / 2);
}

function drawEditorChrome() {
  const top = ED.titleH + ED.tabH + ED.crumbH;
  // activity bar strip on the left is skipped: gutter only
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, top, W, H - top - ED.statusH);
  // minimap
  ctx.fillStyle = '#20212a';
  ctx.fillRect(W - ED.miniW, top, ED.miniW, H - top - ED.statusH);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(W - ED.miniW + 3, top + 40, ED.miniW - 6, 200);
}

function drawStatusBar(extra = '') {
  const y = H - ED.statusH;
  ctx.fillStyle = C.accent;
  ctx.fillRect(0, y, W, ED.statusH);
  ctx.font = ui(18);
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('⑂ main*', 18, y + ED.statusH / 2);
  ctx.fillText(extra || '0  ⚠ 0', 150, y + ED.statusH / 2);
  ctx.textAlign = 'right';
  ctx.fillText('Ln 44, Col 30   UTF-8   TypeScript   ✓', W - 18, y + ED.statusH / 2);
  ctx.textAlign = 'left';
}

function drawMinimapMarks(lines) {
  const top = ED.titleH + ED.tabH + ED.crumbH + 20;
  const rnd = mulberry32(3);
  ctx.save();
  lines.forEach((ln, i) => {
    const y = top + i * 16;
    let x = W - ED.miniW + 10;
    const toks = ln.tokens || tokenize(ln.text);
    toks.slice(0, 7).forEach((tk) => {
      const w = 3 + Math.min(26, tk.length * 2.8);
      ctx.fillStyle = wordColor(tk).replace(')', '');
      ctx.globalAlpha = 0.35;
      ctx.fillRect(x, y, w, 6);
      x += w + 3;
    });
  });
  ctx.restore();
}

function wrappedRows(tokens, maxW) {
  const rows = [];
  let cur = [];
  let curW = 0;
  const sp = ctx.measureText(' ').width;
  for (const tk of tokens) {
    const tw = ctx.measureText(tk).width;
    if (cur.length && curW + sp + tw > maxW) { rows.push(cur); cur = [tk]; curW = tw; }
    else { curW += (cur.length ? sp : 0) + tw; cur.push(tk); }
  }
  if (cur.length) rows.push(cur);
  return rows;
}

const CODE_TOP = ED.titleH + ED.tabH + ED.crumbH + ED.top;

function drawCodeScene(t, act) {
  drawEditorChrome();
  drawMinimapMarks(codeLines.filter((l) => l.shown));

  ctx.textBaseline = 'alphabetic';
  ctx.font = mono(ED.font);
  const maxW = W - ED.miniW - ED.gutterW - 40;

  let y = CODE_TOP + codeScroll;
  const firstLineNo = 41;
  codeLines.forEach((ln, i) => {
    const lineNo = firstLineNo + i;
    if (!ln.shown) return;
    const reveal = (k) => ln.reveal(k, t);
    const rows = wrappedRows(ln.tokens, maxW);

    // current line highlight
    if (ln.isCurrent(t)) {
      ctx.fillStyle = 'rgba(255,255,255,0.045)';
      ctx.fillRect(ED.gutterW - 8, y - 46, W - ED.miniW - ED.gutterW + 8, rows.length * ED.lineH + 14);
    }

    // gutter number
    ctx.font = mono(26);
    ctx.textAlign = 'right';
    ctx.fillStyle = ln.isCurrent(t) ? '#c6c6c6' : '#5c5f66';
    ctx.fillText(String(lineNo), ED.gutterW - 18, y);
    ctx.textAlign = 'left';

    // tokens
    ctx.font = mono(ED.font);
    let tx = ED.gutterW + 14;
    let ty = y;
    let idx = 0;
    const sp = ctx.measureText(' ').width;
    for (const row of rows) {
      tx = ED.gutterW + 14;
      for (const tk of row) {
        const k = idx++;
        const p = reveal(k);
        if (p <= 0) return;
        const chars = Math.max(1, Math.round(tk.length * p));
        const shown = tk.slice(0, chars);
        ctx.fillStyle = wordColor(tk);
        ctx.globalAlpha = p < 1 ? 0.9 : 1;
        ctx.fillText(shown, tx, ty);
        ctx.globalAlpha = 1;
        // squiggle under a specific word once typed
        if (k === 4 && ln.squiggle && p >= 1) {
          ctx.strokeStyle = '#f14c4c';
          ctx.lineWidth = 2;
          ctx.beginPath();
          const ww = ctx.measureText(tk).width;
          for (let sx = 0; sx < ww; sx += 6) {
            ctx.moveTo(tx + sx, ty + 8 + Math.sin(sx) * 2);
            ctx.lineTo(tx + sx + 3, ty + 8 - Math.sin(sx) * 2);
          }
          ctx.stroke();
        }
        tx += ctx.measureText(tk).width + sp;
      }
      ty += ED.lineH;
    }

    // caret at end of the currently typing line
    if (ln.caretRow(t)) {
      const visible = Math.floor(t * 2) % 2 === 0;
      if (visible) {
        ctx.fillStyle = '#aeafad';
        const lastY = y + (rows.length - 1) * ED.lineH;
        let lastW = 0;
        const lastRow = rows[rows.length - 1];
        lastRow.forEach((tk, j) => {
          const p = reveal(idx - lastRow.length + j);
          lastW += ctx.measureText(tk.slice(0, Math.round(tk.length * p))).width + sp;
        });
        ctx.fillRect(ED.gutterW + 14 + lastW, lastY - 36, 3, 46);
      }
    }

    y += rows.length * ED.lineH + 12;
  });

  drawStatusBar(act === 3 ? '1  ⚠ 0' : '0  ⚠ 0');
}

function makeCodeLine(line, opts = {}) {
  const toks = tokenize(line.text);
  const first = line.times[0]?.t0 ?? line.t0;
  const last = line.times[line.times.length - 1]?.t1 ?? line.t1;
  return {
    text: line.text,
    tokens: toks,
    t0: line.t0,
    t1: line.t1,
    shown: opts.shown ?? true,
    squiggle: opts.squiggle ?? false,
    reveal: opts.reveal ?? ((k, t) => {
      const tm = line.times[k];
      if (!tm) return 0;
      return clamp((t - (tm.t0 - 0.1)) / 0.16);
    }),
    caretRow: opts.caretRow ?? ((t) => t >= first - 0.2 && t <= line.t1 + 0.6),
    isCurrent: opts.isCurrent ?? ((t) => t >= line.t0 - 0.3 && t <= line.t1 + 0.5),
  };
}

// ---------------------------------------------------------------- photo scene

function drawPhoto(name, p, beat) {
  const src = treated[name] || treatPhoto(name);
  const scale = lerp(beat.zoom[0], beat.zoom[1], p);
  const sw = W / scale;
  const sh = H / scale;
  const cx = clamp(beat.fx, 0, 1) * src.width;
  const cy = clamp(beat.fy, 0, 1) * src.height;
  let sx = cx - sw / 2;
  let sy = cy - sh / 2;
  sx = clamp(sx, 0, Math.max(0, src.width - sw));
  sy = clamp(sy, 0, Math.max(0, src.height - sh));
  // cover the whole frame even if source aspect differs
  const drawScale = Math.max(W / sw, H / sh);
  const dw = sw * drawScale;
  const dh = sh * drawScale;
  ctx.drawImage(src, sx, sy, sw, sh, (W - dw) / 2, (H - dh) / 2, dw, dh);
}

function drawPhotoOverlay(t, beat) {
  // cinematic grade on top of the photo
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(6,8,12,0.45)');
  g.addColorStop(0.35, 'rgba(6,8,12,0.08)');
  g.addColorStop(0.62, 'rgba(6,8,12,0.0)');
  g.addColorStop(1, 'rgba(4,5,8,0.72)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const warm = ctx.createRadialGradient(W * 0.5, H * 0.35, 40, W * 0.5, H * 0.35, W * 0.85);
  warm.addColorStop(0, 'rgba(255,160,90,0.10)');
  warm.addColorStop(1, 'rgba(255,160,90,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, W, H);

  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, H * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.6)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // grain
  const f = Math.round(t * META.fps);
  const rnd = mulberry32(1000 + f);
  ctx.save();
  ctx.globalAlpha = 0.055;
  ctx.globalCompositeOperation = 'overlay';
  const ox = Math.floor(rnd() * 200);
  const oy = Math.floor(rnd() * 200);
  for (let y = -oy; y < H; y += 220) {
    for (let x = -ox; x < W; x += 220) ctx.drawImage(grainTile, x, y);
  }
  ctx.restore();
}

function drawPhotoLine(line, t, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const maxW = W - 200;
  const size = line.tokens.length > 7 ? 86 : line.tokens.length > 5 ? 96 : 108;
  ctx.font = `${size}px "Instrument Serif", serif`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1px';
  const sp = ctx.measureText(' ').width;
  const rows = wrappedRows(line.tokens, maxW);
  const lineH = size * 1.12;
  const totalH = rows.length * lineH;
  const baseY = 1380 - totalH / 2 + size * 0.82;

  // mono caption above
  ctx.font = mono(22);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.textBaseline = 'middle';
  const capY = baseY - totalH / 2 - 64;
  ctx.fillStyle = '#e093d6';
  ctx.fillRect(96, capY - 6, 12, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.fillText(`you.png  ·  ${mmss(META.songStart + t)}`, 122, capY);

  // words
  ctx.textBaseline = 'alphabetic';
  ctx.font = `${size}px "Instrument Serif", serif`;
  let idx = 0;
  let y = baseY;
  for (const row of rows) {
    const rowW = row.reduce((a, tk) => a + ctx.measureText(tk).width, 0) + sp * (row.length - 1);
    let x = (W - rowW) / 2;
    for (const tk of row) {
      const tm = line.times[idx] || { t0: line.t0, t1: line.t0 + 0.3 };
      const p = easeOut((t - (tm.t0 - 0.18)) / 0.42);
      const w = ctx.measureText(tk).width;
      if (p > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x - 12, y - size * 1.05, (w + 24) * p, size * 1.5);
        ctx.clip();
        ctx.globalAlpha = alpha * clamp(p * 1.6);
        ctx.fillStyle = p >= 1 ? '#ffffff' : '#ffe9d6';
        ctx.shadowColor = 'rgba(0,0,0,0.55)';
        ctx.shadowBlur = 24;
        ctx.fillText(tk, x, y + (1 - p) * 22);
        ctx.restore();
      }
      x += w + sp;
      idx++;
    }
    y += lineH;
  }
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.restore();
}

function drawPhotoProgress(t) {
  const y = 1836;
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(96, y, W - 192, 3);
  const p = clamp(t / META.duration);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(96, y, (W - 192) * p, 3);
  ctx.save();
  ctx.shadowColor = 'rgba(255,255,255,0.8)';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(96 + (W - 192) * p, y + 1.5, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
  ctx.font = mono(20);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.textAlign = 'left';
  ctx.fillText(mmss(META.songStart + t), 96, y + 34);
  ctx.textAlign = 'right';
  ctx.fillText(mmss(META.songEnd), W - 96, y + 34);
  ctx.textAlign = 'left';
}

function drawPhotoScene(t) {
  for (let i = 0; i < PHOTO_BEATS.length; i++) {
    const b = PHOTO_BEATS[i];
    if (t < b.t0 - 0.01 || t > b.t1 + 0.8) continue;
    const prev = PHOTO_BEATS[i - 1];
    const local = clamp((t - b.t0) / (b.t1 - b.t0));
    const fadeIn = i === 0 ? 1 : smooth((t - b.t0) / 0.75);
    const fadeOut = i === PHOTO_BEATS.length - 1 ? 1 : 1 - smooth((t - (b.t1 - 0.15)) / 0.75);
    const a = clamp(Math.min(fadeIn, fadeOut));
    if (a <= 0.001) continue;
    ctx.save();
    ctx.globalAlpha = a;
    drawPhoto(b.photo, local, b);
    drawPhotoOverlay(t, b);
    ctx.restore();
    if (prev && fadeIn < 1) {
      // keep the previous beat solid underneath the incoming one
    }
  }
  drawPhotoProgress(t);
  for (const line of LINES) {
    if (line.t0 < 20 || line.t0 > 60.3) continue;
    const a = smooth((t - line.t0 + 0.1) / 0.3) * (1 - smooth((t - line.t1 + 0.25) / 0.4));
    if (a <= 0.001) continue;
    drawPhotoLine(line, t, a);
  }
}

// ---------------------------------------------------------------- transitions

const PANEL0 = { x: ED.gutterW + 4, y: ED.titleH + ED.tabH + ED.crumbH + 8, w: W - ED.gutterW - ED.miniW - 8, h: H - ED.titleH - ED.tabH - ED.crumbH - ED.statusH - 16 };

function drawPhotoPanel(t, p, photoName) {
  // p: 0 = small panel inside editor, 1 = full screen
  const e = easeInOut(p);
  const r = {
    x: lerp(PANEL0.x, 0, e),
    y: lerp(PANEL0.y, 0, e),
    w: lerp(PANEL0.w, W, e),
    h: lerp(PANEL0.h, H, e),
  };
  const rad = lerp(10, 0, e);
  ctx.save();
  roundRect(ctx, r.x, r.y, r.w, r.h, rad);
  ctx.clip();
  const beat = PHOTO_BEATS[0];
  const local = clamp((t - beat.t0) / (beat.t1 - beat.t0));
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.scale(r.w / W, r.h / H);
  drawPhoto(photoName, local * e, { ...beat, zoom: [1.0 + 0.02 * e, 1.06 + 0.08 * e] });
  drawPhotoOverlay(t, beat);
  ctx.restore();
  ctx.restore();

  if (e < 0.98) {
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    roundRect(ctx, r.x, r.y, r.w, r.h, rad);
    ctx.stroke();
    // tab header
    ctx.globalAlpha = 1 - e;
    ctx.fillStyle = C.tabBg;
    ctx.fillRect(r.x, r.y - 52, r.w, 52);
    ctx.fillStyle = C.tabActive;
    ctx.fillRect(r.x, r.y - 52, 300, 52);
    ctx.font = ui(21);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#d0d0d0';
    ctx.fillText('▨  you.png', r.x + 20, r.y - 26);
    ctx.fillStyle = '#8a8a8a';
    ctx.font = ui(17);
    ctx.fillText('preview', r.x + 340, r.y - 26);
    ctx.globalAlpha = 1;
  }
}

function drawTerminal(t) {
  const slide = easeOut((t - TERMINAL_AT) / 0.45);
  if (slide <= 0) return;
  const panelH = 640;
  const y = lerp(H - ED.statusH, H - ED.statusH - panelH, slide);
  ctx.fillStyle = '#181818';
  ctx.fillRect(0, y, W, panelH);
  ctx.fillStyle = '#2b2b2b';
  ctx.fillRect(0, y, W, 2);

  // tabs row
  ctx.font = ui(18);
  ctx.textBaseline = 'middle';
  const tabs = ['PROBLEMS', 'OUTPUT', 'DEBUG CONSOLE', 'TERMINAL', 'PORTS'];
  let x = 28;
  tabs.forEach((tb, i) => {
    const on = tb === 'TERMINAL';
    ctx.fillStyle = on ? '#e6e6e6' : '#8a8a8a';
    ctx.fillText(tb, x, y + 30);
    if (on) {
      ctx.fillStyle = C.accent;
      ctx.fillRect(x - 6, y + 46, ctx.measureText(tb).width + 12, 2);
    }
    x += ctx.measureText(tb).width + 34;
  });
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8a8a8a';
  ctx.fillText('bash', W - 28, y + 30);
  ctx.textAlign = 'left';

  // prompt + output
  const tPrompt = 77.5;
  const rows = [
    { at: 77.5, text: 'jaky@bench:~/about-you-hybrid$ npx about-you --credits', color: '#d4d4d4', prompt: true },
    { at: 78.2, text: 'rendering about you  ·  81.0s  ·  1080x1920  ·  30fps', color: '#9a9a9a' },
    { at: 78.7, text: '✓ render complete', color: '#4ec9b0' },
    { at: 79.0, text: '// wm: @jakisoft', color: '#6a9955' },
    { at: 79.35, text: '// built by jaky.dev', color: '#6a9955' },
    { at: 79.9, text: 'jaky@bench:~/about-you-hybrid$ ', color: '#d4d4d4', prompt: true },
  ];
  ctx.font = mono(25);
  let ly = y + 92;
  const caretRow = rows[rows.length - 1];
  for (const r of rows) {
    const p = easeOut((t - r.at) / 0.5);
    if (p <= 0) break;
    const chars = Math.ceil(r.text.length * clamp((t - r.at) / (0.012 * r.text.length + 0.25)));
    const shown = r.text.slice(0, chars);
    if (r.prompt && shown.startsWith('jaky@bench')) {
      const cut = 'jaky@bench:~/about-you-hybrid$'.length;
      ctx.fillStyle = '#4ec9b0';
      ctx.fillText(shown.slice(0, Math.min(cut, shown.length)), 36, ly);
      ctx.fillStyle = r.color;
      ctx.fillText(shown.slice(cut), 36 + ctx.measureText(shown.slice(0, Math.min(cut, shown.length))).width, ly);
    } else {
      ctx.fillStyle = r.color;
      ctx.fillText(shown, 36, ly);
    }
    if (r === caretRow && Math.floor(t * 2) % 2 === 0) {
      ctx.fillStyle = '#d4d4d4';
      ctx.fillRect(36 + ctx.measureText(shown).width + 2, ly - 20, 14, 30);
    }
    ly += 44;
  }
}

// ---------------------------------------------------------------- frame

function render(t) {
  ctx.save();
  ctx.fillStyle = '#0a0a0c';
  ctx.fillRect(0, 0, W, H);

  const inPhotos = t >= 20.4 && t <= 60.3;
  const expand = clamp((t - 19.55) / 1.05);
  const collapse = clamp((t - 59.45) / 0.95);

  if (t < 19.55) {
    drawTitleBar();
    drawTabs(0);
    drawBreadcrumb('songs › about-you-hybrid › about-you.ts › doYouThink()');
    drawCodeScene(t, 1);
  } else if (t < 20.6) {
    drawTitleBar();
    drawTabs(1);
    drawBreadcrumb('songs › about-you-hybrid › you.png');
    drawCodeScene(t, 1);
    drawPhotoPanel(t, expand, PHOTO_BEATS[0].photo);
  } else if (t < 59.45) {
    drawPhotoScene(t);
  } else if (t < 60.5) {
    drawTitleBar();
    drawTabs(0);
    drawBreadcrumb('songs › about-you-hybrid › about-you.ts › doYouThink()');
    drawCodeScene(t, 3);
    drawPhotoPanel(t, 1 - collapse, PHOTO_BEATS[PHOTO_BEATS.length - 1].photo);
  } else {
    drawTitleBar();
    drawTabs(0);
    drawBreadcrumb('songs › about-you-hybrid › about-you.ts › doYouThink()');
    drawCodeScene(t, 3);
    drawTerminal(t);
  }

  if (t > 80.15) {
    ctx.fillStyle = `rgba(0,0,0,${smooth((t - 80.15) / 0.85)})`;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

function buildCodeLines() {
  codeLines = LINES.map((ln, i) => makeCodeLine(ln, { squiggle: i === 0 || i === 14 }));
}

async function boot() {
  await init();
  buildCodeLines();
  window.__motion = { duration: META.duration, fps: META.fps, width: W, height: H };
  window.__seek = (t) => { render(clamp(t, 0, META.duration)); };
  window.__ready = true;
  render(0);
}

boot().catch((e) => {
  window.__error = String(e && e.stack || e);
  console.error(e);
});
