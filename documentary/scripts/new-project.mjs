#!/usr/bin/env node
// new-project.mjs <folder-proyek> [--portrait|--landscape] [--fps 30] [--title "Judul"] [--seed N]
// Menyalin engine dokumenter ke folder BARU/KOSONG, menyetel ukuran, lalu npm install + tekstur + SFX.
// Menolak folder yang sudah berisi (tidak pernah menimpa proyek user).
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ENGINE = path.join(here, "..", "engine");
const args = process.argv.slice(2);
const val = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const VALUED = ["--fps", "--title", "--seed"];
const destArg = args.find((a, i) => !a.startsWith("--") && !(i > 0 && VALUED.includes(args[i - 1])));
const dest = destArg ? path.resolve(destArg) : "";
if (!dest || dest === path.resolve(".")) { console.error("pakai: node new-project.mjs <folder-baru> [--portrait|--landscape]"); process.exit(1); }
if (fs.existsSync(dest) && fs.readdirSync(dest).length) { console.error(`DITOLAK: ${dest} sudah berisi. Pilih folder baru.`); process.exit(2); }

const copy = (s, d) => { const st = fs.statSync(s); if (st.isDirectory()) { if (["node_modules", "out", "public"].includes(path.basename(s)) && s !== ENGINE) return; fs.mkdirSync(d, { recursive: true }); for (const e of fs.readdirSync(s)) copy(path.join(s, e), path.join(d, e)); } else fs.copyFileSync(s, d); };
copy(ENGINE, dest);
for (const d of ["public/audio", "public/prints", "input", "out"]) fs.mkdirSync(path.join(dest, d), { recursive: true });

const pj = path.join(dest, "src/project.json"); const P = JSON.parse(fs.readFileSync(pj, "utf8"));
const land = args.includes("--landscape");
P.width = land ? 1920 : 1080; P.height = land ? 1080 : 1920; P.fps = Number(val("fps", 30));
P.title = val("title", P.title); P.slug = path.basename(dest).toLowerCase().replace(/[^a-z0-9-]+/g, "-");
P.voice = null; P.music = null; P.needsStoryboard = true; P.needsSound = true; P.captions = !land || args.includes("--captions");
fs.writeFileSync(pj, JSON.stringify(P, null, 2));
console.log(`proyek -> ${dest} (${P.width}x${P.height} @ ${P.fps})`);

const run = (cmd, a) => { const r = spawnSync(cmd, a, { cwd: dest, stdio: "inherit", shell: process.platform === "win32" }); if (r.status !== 0) { console.error(`GAGAL: ${cmd} ${a.join(" ")}`); process.exit(r.status || 1); } };
run("npm", ["install", "--no-audit", "--no-fund", "--loglevel=error"]);
const seed = val("seed", String(Math.floor(Math.random() * 9000) + 100));
run("python", ["tools/textures.py", "public", "--seed", seed]);
run("python", ["tools/sfx.py", "public/sfx"]);
console.log(`SIAP. seed tekstur ${seed}. Langkah berikut: python tools/vo.py <VO> lalu python tools/align.py --script <naskah>`);
