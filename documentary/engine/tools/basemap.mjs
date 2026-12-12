#!/usr/bin/env node
// basemap.mjs <tahun> [folder=maps] - unduh peta dunia historis (batas negara sesuai zamannya), tahun tersedia terdekat ke bawah.
// Data: "historical-basemaps" oleh Andre Ourednik (github.com/aourednik/historical-basemaps), lisensi GPL-3.0 - cantumkan di kredit.
import fs from "node:fs";
import path from "node:path";

const Y = Number(process.argv[2]); const dir = process.argv[3] || "maps";
if (!Number.isFinite(Y)) { console.error("pakai: node tools/basemap.mjs <tahun> [folder]"); process.exit(1); }
const YEARS = [-2000, -1000, -500, -323, -200, -1, 100, 200, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1279, 1300, 1400, 1492, 1500, 1530, 1600, 1650, 1700, 1715, 1783, 1800, 1815, 1880, 1900, 1914, 1920, 1930, 1938, 1945, 1960, 1994, 2000, 2010];
let best = YEARS[0]; for (const y of YEARS) if (y <= Y) best = y;
const name = best < 0 ? `world_bc${-best}` : `world_${best}`;
fs.mkdirSync(dir, { recursive: true });
const f = path.join(dir, `${name}.geojson`);
if (!fs.existsSync(f) || fs.statSync(f).size < 1000) {
  const url = `https://raw.githubusercontent.com/aourednik/historical-basemaps/master/geojson/${name}.geojson`;
  const r = await fetch(url);
  if (!r.ok) { console.error(`gagal unduh ${url}: HTTP ${r.status}`); process.exit(2); }
  fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
}
console.log(`peta ${Y} -> ${f} (tahun data terdekat: ${best})`);
