import { chromium } from '/root/skills/vscode-lyric-studio-fagent/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const URL = process.env.STUDIO_URL || 'http://127.0.0.1:4191/?capture=1';
const times = (process.argv[2] || '2,8,16,20,22,26,32,38,44,50,56,60,62,70,76,78.5,80').split(',').map(Number);
const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
await p.goto(URL, { waitUntil: 'load', timeout: 120000 });
await p.waitForFunction(() => window.__ready === true || window.__error, null, { timeout: 120000 });
const err = await p.evaluate(() => window.__error);
if (err) { console.log('ENGINE ERROR', err); process.exit(1); }
fs.mkdirSync('out/qa', { recursive: true });
for (const t of times) {
  const d = await p.evaluate((tt) => { window.__seek(tt); return document.getElementById('stage').toDataURL('image/png'); }, t);
  fs.writeFileSync(`out/qa/t${String(t).replace('.', '_').padStart(5, '0')}.png`, Buffer.from(d.split(',')[1], 'base64'));
}
console.log('stills', times.join(','));
await b.close();
