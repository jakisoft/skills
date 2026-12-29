import { chromium } from '/root/skills/vscode-lyric-studio-fagent/node_modules/playwright/index.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PORT = process.env.PORT || 4191;
const URL = process.env.STUDIO_URL || `http://127.0.0.1:${PORT}/?capture=1`;
const OUT = process.argv[2] || 'out/about-you-hybrid.mp4';
const AUDIO = process.argv[3] || 'assets/edit.wav';
const FPS = Number(process.env.FPS || 30);
const START = Number(process.env.START || 0);
const END = process.env.END ? Number(process.env.END) : null;

const silent = OUT.replace(/\.mp4$/, '.silent.mp4');

const browser = await chromium.launch({
  headless: true,
  args: ['--enable-webgl', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('PAGEERR', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });

await page.goto(URL, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__ready === true || window.__error, null, { timeout: 180000 });
const err = await page.evaluate(() => window.__error || null);
if (err) throw new Error(err);
const motion = await page.evaluate(() => window.__motion);
const duration = END ?? motion.duration;
const total = Math.round((duration - START) * FPS);
console.log(`rendering ${total} frames @ ${FPS}fps (${duration - START}s)`);

fs.mkdirSync(path.dirname(OUT), { recursive: true });
const ff = spawn('ffmpeg', [
  '-y', '-loglevel', 'error',
  '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p',
  '-movflags', '+faststart', silent,
], { stdio: ['pipe', 'inherit', 'inherit'] });

const done = new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg exit ' + c)))));

const t0 = Date.now();
for (let i = 0; i < total; i++) {
  const t = START + i / FPS;
  const dataUrl = await page.evaluate((tt) => {
    window.__seek(tt);
    return document.getElementById('stage').toDataURL('image/png');
  }, t);
  const buf = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  if (i % 60 === 0) {
    const el = (Date.now() - t0) / 1000;
    console.log(`frame ${i}/${total}  ${((i + 1) / el).toFixed(2)} fps  eta ${Math.round(((total - i) / ((i + 1) / el)) / 60)}m`);
  }
}
ff.stdin.end();
await done;
await browser.close();

await new Promise((res, rej) => {
  const p = spawn('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-i', silent, '-i', AUDIO,
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest',
    '-movflags', '+faststart', OUT,
  ], { stdio: 'inherit' });
  p.on('close', (c) => (c === 0 ? res() : rej(new Error('mux exit ' + c))));
});
console.log('DONE', OUT);
