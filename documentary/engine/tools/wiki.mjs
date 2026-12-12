#!/usr/bin/env node
// wiki.mjs - cari & unduh foto BERLISENSI BEBAS dari Wikimedia Commons (public domain / CC0 / CC BY / CC BY-SA).
//   node tools/wiki.mjs search "Surabaya 1945 photograph" [--n 8]   -> out/wiki/<kueri>/NN.jpg (thumbnail) + list.json (lisensi, pembuat)
//   node tools/wiki.mjs get <nama-id> "File:Nama berkas.jpg"          -> input/web/<nama-id>.jpg + catat di CREDITS.md
//   node tools/wiki.mjs get <nama-id> "<kueri>" --pick 2               -> unduh kandidat ke-2 dari pencarian terakhir kueri itu
// Lihat thumbnail dengan membuka gambarnya sebelum memilih. Hanya Commons yang dipakai; foto non-bebas ditolak.
import fs from "node:fs";
import path from "node:path";

const API = "https://commons.wikimedia.org/w/api.php";
const UA = "documentary-skill/1.0 (local educational video tool; Wikimedia Commons API)";
const OK = /^(public domain|pd|cc0|cc[ -]by(-sa)?[ -]?\d|cc[ -]by(-sa)?$|no restrictions|attribution)/i;
const args = process.argv.slice(2);
const val = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const pos = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
const strip = (h) => String(h || "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/\s+/g, " ").trim();
const slug = (q) => q.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

async function api(params) {
  const url = API + "?" + new URLSearchParams({ format: "json", origin: "*", ...params });
  for (let k = 0; k < 3; k++) {
    try { const r = await fetch(url, { headers: { "User-Agent": UA } }); if (r.ok) return r.json(); if (r.status === 429) { await new Promise((s) => setTimeout(s, 2000 * (k + 1))); continue; } throw new Error(`HTTP ${r.status}`); }
    catch (e) { if (k === 2) throw e; await new Promise((s) => setTimeout(s, 1000)); }
  }
}
const info = (p) => {
  const ii = p.imageinfo && p.imageinfo[0]; if (!ii) return null; const md = ii.extmetadata || {};
  const lic = strip(md.LicenseShortName && md.LicenseShortName.value) || "unknown";
  return { title: p.title, thumb: ii.thumburl || ii.url, full: ii.url, w: ii.width, h: ii.height, mime: ii.mime, license: lic, artist: strip(md.Artist && md.Artist.value) || "tidak diketahui", date: strip(md.DateTimeOriginal && md.DateTimeOriginal.value).slice(0, 40), desc: strip(md.ImageDescription && md.ImageDescription.value).slice(0, 160), page: ii.descriptionurl, free: OK.test(lic) && !/fair use|non-free|copyrighted/i.test(lic) };
};
const dl = async (url, f) => { const r = await fetch(url, { headers: { "User-Agent": UA } }); if (!r.ok) throw new Error(`unduh gagal HTTP ${r.status}`); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); };

async function search(q, n) {
  const j = await api({ action: "query", generator: "search", gsrsearch: `${q} filetype:bitmap`, gsrnamespace: "6", gsrlimit: String(Math.min(40, n * 4)), prop: "imageinfo", iiprop: "url|size|mime|extmetadata", iiurlwidth: "640" });
  const pages = Object.values((j.query && j.query.pages) || {}).sort((a, b) => a.index - b.index);
  return pages.map(info).filter((x) => x && x.free && /jpeg|png|webp/.test(x.mime) && Math.max(x.w, x.h) >= 600).slice(0, n);
}
const cmd = pos[0];
if (cmd === "search") {
  const q = pos[1]; const n = Number(val("n", 8)); const dir = path.join("out", "wiki", slug(q));
  const res = await search(q, n); fs.mkdirSync(dir, { recursive: true });
  for (const [i, r] of res.entries()) { r.file = path.join(dir, `${String(i + 1).padStart(2, "0")}.jpg`); await new Promise((s) => setTimeout(s, 500)); try { await dl(r.thumb, r.file); } catch { try { await new Promise((s) => setTimeout(s, 2500)); await dl(r.thumb, r.file); } catch { r.file = null; } } }
  fs.writeFileSync(path.join(dir, "list.json"), JSON.stringify({ query: q, results: res }, null, 1));
  res.forEach((r, i) => console.log(`${i + 1}. ${r.title}  ${r.w}x${r.h}  [${r.license}]  ${r.artist.slice(0, 40)}  -> ${r.file}`));
  if (!res.length) console.log("tidak ada hasil berlisensi bebas; coba kueri bahasa Inggris / lebih umum.");
} else if (cmd === "get") {
  const id = pos[1]; const what = pos[2]; let r;
  if (/^file:/i.test(what)) { const j = await api({ action: "query", titles: what, prop: "imageinfo", iiprop: "url|size|mime|extmetadata", iiurlwidth: "2000" }); r = info(Object.values(j.query.pages)[0]); }
  else { const lf = path.join("out", "wiki", slug(what), "list.json"); const list = fs.existsSync(lf) ? JSON.parse(fs.readFileSync(lf, "utf8")).results : await search(what, 8); r = list[Number(val("pick", 1)) - 1]; }
  if (!r) { console.error("berkas tidak ditemukan"); process.exit(2); }
  if (!r.free) { console.error(`DITOLAK: lisensi "${r.license}" bukan lisensi bebas.`); process.exit(3); }
  const big = r.w > 2400 ? r.full.replace(/\/commons\/(.)\/(..)\/([^/]+)$/, (m, a, b, f) => `/commons/thumb/${a}/${b}/${f}/2000px-${f}`) : r.full;
  const ext = (r.mime.split("/")[1] || "jpg").replace("jpeg", "jpg"); const f = path.join("input", "web", `${id}.${ext}`);
  try { await dl(big, f); } catch { await dl(r.full, f); }
  const line = `- ${id}: "${r.title.replace(/^File:/, "")}" oleh ${r.artist}, ${r.license}, Wikimedia Commons (${r.page})\n`;
  if (!fs.existsSync("CREDITS.md")) fs.writeFileSync("CREDITS.md", "# Kredit gambar\n\n");
  fs.appendFileSync("CREDITS.md", line);
  console.log(`${f}  ${r.w}x${r.h}  [${r.license}]  -> dicatat di CREDITS.md`);
} else console.log("pakai: node tools/wiki.mjs search \"kueri\" | get <id> \"File:...\"|\"kueri\" --pick N");
