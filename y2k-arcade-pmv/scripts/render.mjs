#!/usr/bin/env node
/**
 * Deterministic multi-worker Playwright + Chromium frame renderer for y2k-arcade-pmv (4:5 portrait).
 * Uses parallel Chromium tabs + direct CDP Page.captureScreenshot -> ffmpeg concat.
 *
 * Usage:
 *   node render.mjs video  <workDir> <outMp4> [--fps 60] [--width 1080] [--height 1350] [--start 0] [--end 19.6] [--crf 16] [--workers 4]
 *   node render.mjs stills <workDir> <outDir> --at 0.5,1.1,2.4,3.5,4.7,5.6,6.8,7.7,10.5,12.2,15.5,18.2 [--width 1080] [--height 1350]
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';

async function loadPlaywright() {
  const candidates = [
    '/root/skills/kit/node_modules/playwright/index.mjs',
    '/root/skills/vscode-lyric-studio-fagent/node_modules/playwright/index.mjs',
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      return await import(pathToFileURL(p).href);
    }
  }
  return await import('playwright');
}

function parseArgs(argv) {
  const mode = argv[2];
  const workDir = path.resolve(argv[3] || '.');
  const outTarget = path.resolve(argv[4] || 'out.mp4');
  const opts = {
    fps: 60,
    width: 1080,
    height: 1350,
    start: null,
    end: null,
    crf: 16,
    at: [],
    quality: 94,
    workers: Math.min(4, Math.max(1, os.cpus().length)),
  };
  for (let i = 5; i < argv.length; i++) {
    const a = argv[i];
    const next = argv[i + 1];
    if (a === '--fps' && next) { opts.fps = Number(next); i++; }
    else if (a === '--width' && next) { opts.width = Number(next); i++; }
    else if (a === '--height' && next) { opts.height = Number(next); i++; }
    else if (a === '--start' && next) { opts.start = Number(next); i++; }
    else if (a === '--end' && next) { opts.end = Number(next); i++; }
    else if (a === '--crf' && next) { opts.crf = Number(next); i++; }
    else if (a === '--quality' && next) { opts.quality = Number(next); i++; }
    else if (a === '--workers' && next) { opts.workers = Math.max(1, Number(next)); i++; }
    else if (a === '--at' && next) {
      opts.at = next.split(',').map(x => Number(x.trim())).filter(Number.isFinite);
      i++;
    }
  }
  return { mode, workDir, outTarget, opts };
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};

function startServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const full = path.resolve(rootDir, '.' + cleanPath);
      if (!full.startsWith(rootDir)) {
        res.writeHead(403); res.end('Forbidden'); return;
      }
      fs.readFile(full, (err, data) => {
        if (err) { res.writeHead(404); res.end('Not Found'); return; }
        const ext = path.extname(full).toLowerCase();
        res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream' });
        res.end(data);
      });
    }).listen(0, '127.0.0.1', () => resolve(server));
  });
}

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', args, { stdio: ['ignore', 'inherit', 'inherit'] });
    p.on('close', (code) => code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`)));
  });
}

const { mode, workDir, outTarget, opts } = parseArgs(process.argv);
if (!mode || !['video', 'stills'].includes(mode)) {
  console.error('Usage: node render.mjs <video|stills> <workDir> <outTarget> [options]');
  process.exit(2);
}

const LOGICAL_W = 1080;
const LOGICAL_H = 1350;
const dpr = Math.max(0.5, opts.width / LOGICAL_W);

const { chromium } = await loadPlaywright();
const server = await startServer(workDir);
const url = `http://127.0.0.1:${server.address().port}/index.html`;

const launchArgs = [
  '--use-gl=swiftshader',
  '--enable-unsafe-swiftshader',
  '--disable-gpu-sandbox',
  '--font-render-hinting=none',
  '--disable-dev-shm-usage',
];

async function openReadyPage(browser) {
  const ctx = await browser.newContext({
    viewport: { width: LOGICAL_W, height: LOGICAL_H },
    deviceScaleFactor: dpr,
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => { errs.push(e.message); console.error('[pageerror]', e.message); });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__READY__ === true, null, { timeout: 25000 });
  if (errs.length) throw new Error('Page errors: ' + errs.join('; '));
  return { ctx, page };
}

if (mode === 'stills') {
  const browser = await chromium.launch({ headless: true, args: launchArgs });
  const { page } = await openReadyPage(browser);
  fs.mkdirSync(outTarget, { recursive: true });
  const times = opts.at.length
    ? opts.at
    : [0.55, 1.10, 2.45, 3.55, 4.70, 5.60, 6.85, 7.70, 9.10, 10.55, 12.25, 13.40, 15.50, 16.70, 18.20, 19.45];
  for (let i = 0; i < times.length; i++) {
    const t = times[i];
    await page.evaluate((tt) => window.seek(tt), t);
    const fname = path.join(outTarget, `snap_${String(i + 1).padStart(2, '0')}_t${t.toFixed(2)}s.png`);
    await page.screenshot({ path: fname, type: 'png' });
    console.log(`still ${i + 1}/${times.length}: ${path.basename(fname)}`);
  }
  await browser.close();
  server.close();
  process.exit(0);
}

// Probe total duration once
const probeBrowser = await chromium.launch({ headless: true, args: launchArgs });
const probe = await openReadyPage(probeBrowser);
const totalDur = await probe.page.evaluate(() => window.DURATION);
await probeBrowser.close();

const tStart = opts.start !== null ? Math.max(0, opts.start) : 0;
const tEnd = opts.end !== null ? Math.min(totalDur, opts.end) : totalDur;
const span = Math.max(0.05, tEnd - tStart);
const totalFrames = Math.max(1, Math.round(span * opts.fps));
const workers = Math.min(opts.workers, Math.max(1, Math.floor(totalFrames / 30)));

fs.mkdirSync(path.dirname(outTarget), { recursive: true });
const chunkDir = path.join(workDir, '.chunks');
if (fs.existsSync(chunkDir)) fs.rmSync(chunkDir, { recursive: true, force: true });
fs.mkdirSync(chunkDir, { recursive: true });

let doneFrames = 0;
const t0 = Date.now();
console.log(`rendering ${totalFrames} frames (${span.toFixed(2)}s @ ${opts.fps}fps, ${opts.width}x${opts.height}) using ${workers} parallel Chromium workers...`);

async function renderChunk(wIdx, fStart, fEnd) {
  const chunkOut = path.join(chunkDir, `chunk_${String(wIdx).padStart(2, '0')}.mp4`);
  const browser = await chromium.launch({ headless: true, args: launchArgs });
  const { ctx, page } = await openReadyPage(browser);
  const cdp = await ctx.newCDPSession(page);

  const ffArgs = [
    '-y', '-v', 'error',
    '-f', 'image2pipe',
    '-framerate', String(opts.fps),
    '-c:v', 'mjpeg',
    '-i', '-',
    '-vf', `scale=${opts.width}:${opts.height}:flags=lanczos`,
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-crf', String(opts.crf),
    '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709',
    '-color_primaries', 'bt709',
    '-color_trc', 'bt709',
    chunkOut,
  ];
  const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
  let ffCode = null;
  const ffDone = new Promise((r) => ff.on('close', (c) => { ffCode = c; r(); }));

  for (let n = fStart; n < fEnd; n++) {
    const t = tStart + n / opts.fps;
    await page.evaluate((tt) => window.seek(tt), t);
    const { data } = await cdp.send('Page.captureScreenshot', {
      format: 'jpeg',
      quality: opts.quality,
      fromSurface: true,
    });
    const buf = Buffer.from(data, 'base64');
    if (!ff.stdin.write(buf)) {
      await new Promise((r) => ff.stdin.once('drain', r));
    }
    doneFrames++;
    if (doneFrames % Math.max(1, Math.floor(opts.fps / 2)) === 0 || doneFrames === totalFrames) {
      const elapsed = (Date.now() - t0) / 1000;
      const effMs = (elapsed * 1000) / doneFrames;
      const pct = ((doneFrames / totalFrames) * 100).toFixed(1);
      process.stdout.write(`\rframe ${doneFrames}/${totalFrames} (${pct}%) — ${effMs.toFixed(0)} ms/frame effective (${elapsed.toFixed(1)}s)`);
    }
  }
  ff.stdin.end();
  await ffDone;
  await browser.close();
  if (ffCode !== 0) throw new Error(`chunk ${wIdx} ffmpeg exited ${ffCode}`);
  return chunkOut;
}

const ranges = [];
for (let i = 0; i < workers; i++) {
  const fStart = Math.floor((i * totalFrames) / workers);
  const fEnd = Math.floor(((i + 1) * totalFrames) / workers);
  if (fEnd > fStart) ranges.push([i, fStart, fEnd]);
}

const chunkFiles = await Promise.all(ranges.map(([i, a, b]) => renderChunk(i, a, b)));
process.stdout.write('\n');

if (chunkFiles.length === 1) {
  fs.renameSync(chunkFiles[0], outTarget);
} else {
  const listFile = path.join(chunkDir, 'concat.txt');
  fs.writeFileSync(listFile, chunkFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'));
  await runFfmpeg([
    '-y', '-v', 'error',
    '-f', 'concat', '-safe', '0', '-i', listFile,
    '-c', 'copy', '-movflags', '+faststart',
    outTarget,
  ]);
}
fs.rmSync(chunkDir, { recursive: true, force: true });
server.close();
console.log(`rendered ${totalFrames} frames in ${((Date.now() - t0) / 1000).toFixed(1)}s -> ${outTarget}`);
