// DOCUMENTARY - waktu kata dari VO (src/words.json hasil `npm run align`).
// Pakai at("kata atau frasa") supaya adegan menempel ke ucapan, bukan ke angka detik tebakan.
import WJ from "../words.json";

export type Word = { w: string; s: number; e: number };
type WFile = { method: string; duration: number; words: Word[] };
const DATA = WJ as unknown as WFile;
export const WORDS: Word[] = DATA.words ?? [];
export const WORD_METHOD = DATA.method ?? "none";

export const norm = (x: string) => x.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "");

/** cari frasa (urutan kata) dan kembalikan detik mulai kata pertamanya.
 *  n = kemunculan ke-n (1 = pertama). after = cari hanya setelah detik ini. offset ditambahkan ke hasil. */
export const at = (phrase: string, opt: { n?: number; after?: number; offset?: number } = {}): number => {
  const idx = findIdx(phrase, opt);
  return WORDS[idx].s + (opt.offset ?? 0);
};
/** detik selesai frasa */
export const end = (phrase: string, opt: { n?: number; after?: number; offset?: number } = {}): number => {
  const idx = findIdx(phrase, opt); const len = phrase.split(/\s+/).map(norm).filter(Boolean).length;
  return WORDS[Math.min(WORDS.length - 1, idx + len - 1)].e + (opt.offset ?? 0);
};
const findIdx = (phrase: string, opt: { n?: number; after?: number }) => {
  const q = phrase.split(/\s+/).map(norm).filter(Boolean);
  const N = WORDS.map((w) => norm(w.w));
  let hit = 0;
  for (let i = 0; i + q.length <= N.length; i++) {
    if (opt.after != null && WORDS[i].s < opt.after) continue;
    let ok = true;
    for (let j = 0; j < q.length; j++) { if (N[i + j] !== q[j]) { ok = false; break; } }
    if (ok && ++hit === (opt.n ?? 1)) return i;
  }
  throw new Error(`at(): frasa "${phrase}" tidak ditemukan di words.json (kemunculan ${opt.n ?? 1}${opt.after != null ? `, setelah ${opt.after}s` : ""})`);
};
/** semua kata di antara dua detik (untuk caption khusus) */
export const wordsBetween = (a: number, b: number) => WORDS.filter((w) => w.s >= a && w.s < b);
