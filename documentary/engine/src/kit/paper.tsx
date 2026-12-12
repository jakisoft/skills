// DOCUMENTARY - benda kertas di meja: cetakan foto, polaroid, dokumen, telegram, koran, map berkas, kartu indeks, cuplikan film.
import React from "react";
import { Easing, Img, interpolate, OffthreadVideo, Sequence, spring, staticFile } from "remotion";
import { clamp, ease, lerp, Sfx, useSec } from "./core";
import { T } from "./tokens";

/** gerakan objek: kunci {t,x,y,s,r}; nilai di antaranya ease-in-out. Satu kunci = diam. */
export type K = { t: number; x: number; y: number; s?: number; r?: number };
export const kf = (keys: K[], s: number, p: "x" | "y" | "s" | "r", def = 0) => {
  if (keys.length === 1) return keys[0][p] ?? def;
  return interpolate(s, keys.map((k) => k.t), keys.map((k) => k[p] ?? def), { ...clamp, easing: Easing.bezier(0.65, 0, 0.35, 1) });
};
/** pola "geser ke samping": cetakan mengecil & menyingkir ~1 s sebelum cetakan berikutnya mendarat */
export const aside = (from: K, t: number, dx: number, dy = -60, s = 0.55, r = -6): K[] => [from, { ...from, t: t - 0.8 }, { t: t - 0.15, x: from.x + dx, y: from.y + dy, s, r }];

/** jatuh ke meja: skala 1.28 -> 1, putaran menetap, bayangan mengencang */
const useDrop = (t0: number) => { const { f, fr, fps } = useSec(); return f < fr(t0) ? -1 : spring({ frame: f - fr(t0), fps, config: T.motion.drop }); };

export const Pin: React.FC<{ x: number; y: number; color?: string }> = ({ x, y, color = T.color.red }) =>
  <div style={{ position: "absolute", left: x - T.shape.pin, top: y - T.shape.pin, width: T.shape.pin * 2, height: T.shape.pin * 2, borderRadius: "50%", background: `radial-gradient(circle at 35% 35%, #e0605a, ${color} 55%, #5a0f12)`, boxShadow: "2px 4px 5px rgba(0,0,0,0.55)", zIndex: 3 }} />;
export const Tape: React.FC<{ x: number; y: number; w?: number; rot?: number }> = ({ x, y, w = 120, rot = -8 }) =>
  <div style={{ position: "absolute", left: x - w / 2, top: y - 18, width: w, height: 36, transform: `rotate(${rot}deg)`, background: "rgba(232,224,196,0.55)", boxShadow: "0 1px 3px rgba(0,0,0,0.25)", zIndex: 3 }} />;

// ---------------- foto pengganti (siluet generik, halftone sepia) ----------------
export type SilKind = "person" | "crowd" | "soldiers" | "ship" | "building" | "city" | "car" | "plane" | "landscape" | "factory" | "train" | "document";
/** gambar pengganti bila tidak ada foto. Generik, bukan wajah orang nyata. */
export const Silhouette: React.FC<{ kind: SilKind; w: number; h: number; seed?: number }> = ({ kind, w, h, seed = 1 }) => {
  const id = `sil${kind}${seed}${Math.round(w)}`;
  const ink = "#1f1810";
  const g = (k: SilKind) => {
    switch (k) {
      case "person": return <g transform="translate(100,62)"><ellipse cx={0} cy={-6} rx={17} ry={21} fill={ink} /><path d="M-46,60 Q-44,22 -14,16 L14,16 Q44,22 46,60 Z" fill={ink} /><rect x={-7} y={10} width={14} height={10} fill={ink} /></g>;
      case "crowd": return <g>{Array.from({ length: 14 }, (_, i) => { const x = 8 + i * 14 + ((i * 37 + seed) % 7); const y = 74 + ((i * 13) % 9); const s = 0.7 + ((i * 7) % 5) / 10; return <g key={i} transform={`translate(${x},${y}) scale(${s})`}><circle cy={-14} r={7} fill={ink} /><path d="M-13,26 Q-12,0 0,-2 Q12,0 13,26 Z" fill={ink} /></g>; })}</g>;
      case "soldiers": return <g>{Array.from({ length: 6 }, (_, i) => <g key={i} transform={`translate(${26 + i * 30},${86 - (i % 2) * 4})`}><path d="M-9,-22 Q-9,-33 0,-33 Q9,-33 9,-22 Z" fill={ink} /><rect x={-11} y={-23} width={22} height={3} fill={ink} /><circle cy={-17} r={6} fill={ink} /><path d="M-11,24 L-9,-10 L9,-10 L11,24 Z" fill={ink} /><rect x={10} y={-36} width={2.5} height={34} fill={ink} transform="rotate(10)" /></g>)}</g>;
      case "ship": return <g transform="translate(100,74)"><path d="M-88,4 L84,4 Q90,4 86,10 L74,24 L-78,24 L-92,8 Z" fill={ink} /><rect x={-70} y={-6} width={128} height={10} fill={ink} /><rect x={-50} y={-18} width={84} height={12} fill={ink} />{[-40, -26, -12, 2, 16].map((x) => <rect key={x} x={x} y={-14} width={6} height={4} fill="rgba(230,210,170,0.45)" />)}<path d="M-22,-18 L-20,-46 L-8,-46 L-6,-18 Z" fill={ink} /><path d="M6,-18 L8,-42 L20,-42 L22,-18 Z" fill={ink} /><rect x={-22} y={-40} width={14} height={3} fill="rgba(230,210,170,0.4)" /><rect x={-62} y={-62} width={2.5} height={56} fill={ink} /><rect x={50} y={-58} width={2.5} height={52} fill={ink} /><path d="M-61,-60 L51,-56" stroke={ink} strokeWidth={1} /><ellipse cx={-10} cy={-60} rx={18} ry={8} fill="rgba(31,24,16,0.3)" /><ellipse cx={-26} cy={-72} rx={22} ry={9} fill="rgba(31,24,16,0.2)" /><path d="M-100,26 Q-50,20 0,26 T100,26 L100,40 L-100,40 Z" fill="rgba(31,24,16,0.35)" /></g>;
      case "building": return <g transform="translate(100,92)"><polygon points="-70,-50 0,-82 70,-50" fill={ink} /><rect x={-66} y={-50} width={132} height={8} fill={ink} />{[-52, -30, -8, 14, 36, 58].map((x) => <rect key={x} x={x - 4} y={-42} width={8} height={40} fill={ink} />)}<rect x={-72} y={-4} width={144} height={8} fill={ink} /></g>;
      case "city": return <g>{Array.from({ length: 11 }, (_, i) => { const bw = 12 + ((i * 7 + seed) % 10); const bh = 24 + ((i * 29 + seed * 3) % 50); const x = i * 18; return <g key={i}><rect x={x} y={100 - bh} width={bw} height={bh} fill={ink} />{Array.from({ length: Math.floor(bh / 12) }, (_, j) => <rect key={j} x={x + 3} y={104 - bh + j * 12} width={3} height={4} fill="rgba(230,210,170,0.35)" />)}</g>; })}</g>;
      case "car": return <g transform="translate(100,82)"><path d="M-62,0 L-58,-16 L-30,-18 L-18,-34 L26,-34 L40,-18 L62,-14 L64,0 Z" fill={ink} /><circle cx={-36} cy={2} r={12} fill={ink} /><circle cx={38} cy={2} r={12} fill={ink} /><circle cx={-36} cy={2} r={5} fill="#8a7a5e" /><circle cx={38} cy={2} r={5} fill="#8a7a5e" /></g>;
      case "plane": return <g transform="translate(100,50) rotate(-8)"><path d="M-70,0 Q-60,-9 50,-7 Q72,0 50,7 Q-60,9 -70,0 Z" fill={ink} /><path d="M-8,-6 L-26,-58 L2,-58 L24,-6 Z M-8,6 L-26,58 L2,58 L24,6 Z" fill={ink} /><path d="M-62,-3 L-76,-26 L-64,-26 L-50,-3 Z" fill={ink} /></g>;
      case "landscape": return <g><path d="M0,70 L40,36 L70,56 L110,20 L150,52 L200,34 L200,100 L0,100 Z" fill="rgba(31,24,16,0.55)" /><path d="M0,84 Q60,70 120,82 T200,78 L200,100 L0,100 Z" fill={ink} /></g>;
      case "factory": return <g transform="translate(0,100)"><path d="M20,0 L20,-40 L50,-58 L50,-40 L80,-58 L80,-40 L110,-58 L110,0 Z" fill={ink} /><rect x={124} y={-90} width={12} height={90} fill={ink} /><rect x={148} y={-74} width={10} height={74} fill={ink} /><ellipse cx={140} cy={-104} rx={20} ry={10} fill="rgba(31,24,16,0.35)" /><ellipse cx={160} cy={-92} rx={16} ry={8} fill="rgba(31,24,16,0.3)" /></g>;
      case "train": return <g transform="translate(20,84)"><rect x={0} y={-36} width={60} height={30} fill={ink} /><rect x={8} y={-54} width={12} height={18} fill={ink} /><rect x={60} y={-30} width={50} height={24} fill={ink} /><rect x={114} y={-30} width={50} height={24} fill={ink} />{[10, 34, 50, 74, 96, 128, 150].map((x) => <circle key={x} cx={x} cy={-4} r={6} fill={ink} />)}<ellipse cx={10} cy={-66} rx={14} ry={8} fill="rgba(31,24,16,0.3)" /></g>;
      case "document": return <g transform="translate(100,52) rotate(-4)"><rect x={-44} y={-40} width={88} height={84} fill="#e9dcc0" stroke={ink} strokeWidth={2} />{Array.from({ length: 7 }, (_, i) => <rect key={i} x={-34} y={-28 + i * 10} width={i === 3 ? 40 : 68} height={3} fill={ink} />)}<circle cx={24} cy={30} r={10} fill="none" stroke="#8b1d1d" strokeWidth={3} /></g>;
    }
  };
  return <svg viewBox="0 0 200 100" preserveAspectRatio="xMidYMid slice" width={w} height={h} style={{ display: "block" }}>
    <defs>
      <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#bfae8c" /><stop offset="0.7" stopColor="#8f7d5e" /><stop offset="1" stopColor="#5d4d36" /></linearGradient>
      <pattern id={`${id}h`} width="3" height="3" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="0.55" fill="rgba(20,14,8,0.35)" /></pattern>
      <radialGradient id={`${id}v`} cx="0.5" cy="0.5" r="0.75"><stop offset="0.55" stopColor="rgba(0,0,0,0)" /><stop offset="1" stopColor="rgba(20,12,4,0.6)" /></radialGradient>
    </defs>
    <rect width="200" height="100" fill={`url(#${id}s)`} />
    {g(kind)}
    <rect width="200" height="100" fill={`url(#${id}h)`} />
    <rect width="200" height="100" fill={`url(#${id}v)`} />
  </svg>;
};

// ---------------- cetakan foto arsip ----------------
/** Foto arsip sebagai cetakan fisik: bingkai krem, pin merah, bayangan dalam, jatuh ke meja pada t.
 *  src = file di public/ (hasil `npm run prints`); tanpa src -> Silhouette `sil`. kb = Ken Burns di dalam foto. */
export const Print: React.FC<{
  src?: string; sil?: SilKind; aspect: number; w: number; x: number; y: number; rot?: number; t: number;
  keys?: K[]; from?: [number, number, number]; pin?: boolean; tape?: boolean; kb?: [number, number]; caption?: string; sfx?: boolean; children?: React.ReactNode;
}> = ({ src, sil = "person", aspect, w, x, y, rot = -2, t, keys, from = [0, -90, 7], pin = true, tape = false, kb = [1, 1.07], caption, sfx = true, children }) => {
  const { s } = useSec(); const p = useDrop(t);
  const b = w * T.shape.printBorder; const h = w / aspect; const W = w + 2 * b, H = h + 2 * b + (caption ? b * 1.6 : b * 0.3);
  const K0: K[] = keys ?? [{ t, x, y, s: 1, r: rot }];
  const sound = sfx ? <Sfx name={Math.round(x + y) % 2 ? "paper" : "paper2"} t={t - 0.06} gain={0.45} /> : null;
  if (p < 0) return sound;
  const lift = 1 - p;
  const cx = kf(K0, s, "x") + lift * from[0], cy = kf(K0, s, "y") + lift * from[1], sc = kf(K0, s, "s", 1) * (1 + 0.28 * lift), r = kf(K0, s, "r") + lift * from[2];
  const z = interpolate(s, [t, t + 9], kb, { ...clamp, easing: Easing.inOut(Easing.sin) });
  return <>{sound}
    <div style={{ position: "absolute", left: cx - W / 2, top: cy - H / 2, width: W, height: H, transform: `rotate(${r}deg) scale(${sc})`, opacity: Math.min(1, p * 2.5), background: T.color.paperEdge, boxShadow: `0 ${18 + 50 * lift}px ${40 + 60 * lift}px rgba(0,0,0,${0.6 - 0.15 * lift}), 0 3px 8px rgba(0,0,0,0.5)` }}>
      <Img src={staticFile("paper.jpg")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.55, mixBlendMode: "multiply" }} />
      <div style={{ position: "absolute", left: b, top: b, width: w, height: h, overflow: "hidden", background: "#2a2118" }}>
        <div style={{ width: "100%", height: "100%", transform: `scale(${z})` }}>
          {src ? <Img src={staticFile(src)} style={{ width: w, height: h, objectFit: "cover", display: "block", filter: "contrast(1.05)" }} /> : <Silhouette kind={sil} w={w} h={h} seed={Math.round(x)} />}
        </div>
        <div style={{ position: "absolute", inset: 0, boxShadow: "inset 0 0 40px rgba(60,40,20,0.45)" }} />
      </div>
      {caption ? <div style={{ position: "absolute", left: b, right: b, bottom: b * 0.35, fontFamily: T.font.mono, fontWeight: 700, fontSize: Math.max(16, b * 0.95), color: T.color.inkSoft, letterSpacing: "0.06em", whiteSpace: "nowrap", overflow: "hidden" }}>{caption}</div> : null}
      {pin ? <Pin x={W / 2} y={b * 0.5} /> : null}
      {tape ? <><Tape x={W * 0.12} y={4} rot={-28} /><Tape x={W * 0.88} y={4} rot={26} /></> : null}
      {children}
    </div>
  </>;
};
/** ukuran luar cetakan (untuk menempatkan label / benang) */
export const printBox = (w: number, aspect: number) => { const b = w * T.shape.printBorder; return { b, W: w + 2 * b, H: w / aspect + 2.3 * b }; };
/** titik pin cetakan di dunia pada detik s (untuk benang merah) */
export const pinAt = (w: number, aspect: number, keys: K[], s: number): [number, number] => {
  const { b, H } = printBox(w, aspect); const sc = kf(keys, s, "s", 1), r = kf(keys, s, "r") * Math.PI / 180;
  const oy = (-H / 2 + b * 0.5) * sc; return [kf(keys, s, "x") - oy * Math.sin(r), kf(keys, s, "y") + oy * Math.cos(r)];
};

/** polaroid bertaut selotip, label tulisan di bawah */
export const Polaroid: React.FC<{ src?: string; sil?: SilKind; w: number; x: number; y: number; rot?: number; t: number; label?: string; sfx?: boolean; children?: React.ReactNode }> = ({ src, sil = "person", w, x, y, rot = 3, t, label, sfx = true, children }) => {
  const p = useDrop(t); const { s } = useSec();
  const sound = sfx ? <Sfx name="shutter" t={t - 0.05} gain={0.4} /> : null;
  if (p < 0) return sound;
  const pad = w * 0.06, H = w + pad * 2 + w * 0.22; const dev = interpolate(s, [t, t + 1.6], [0.25, 1], clamp);
  return <>{sound}<div style={{ position: "absolute", left: x - (w + pad * 2) / 2, top: y - H / 2 + (1 - p) * -70, width: w + pad * 2, height: H, transform: `rotate(${rot + (1 - p) * 8}deg) scale(${1 + 0.25 * (1 - p)})`, background: "#f3efe4", boxShadow: "0 20px 45px rgba(0,0,0,0.6)", opacity: Math.min(1, p * 2.5) }}>
    <div style={{ position: "absolute", left: pad, top: pad, width: w, height: w, overflow: "hidden", filter: `brightness(${dev}) sepia(0.35)` }}>
      {src ? <Img src={staticFile(src)} style={{ width: w, height: w, objectFit: "cover" }} /> : <Silhouette kind={sil} w={w} h={w} seed={Math.round(y)} />}
    </div>
    {label ? <div style={{ position: "absolute", left: pad, right: pad, top: w + pad * 1.4, textAlign: "center", fontFamily: T.font.mono, fontWeight: 700, fontSize: w * 0.09, color: T.color.ink, whiteSpace: "nowrap" }}>{label}</div> : null}
    <Tape x={(w + pad * 2) / 2} y={0} w={w * 0.45} rot={-3} />
    {children}
  </div></>;
};

// ---------------- dokumen ketik dengan sensor ----------------
/** Dokumen ketik. lines: teks per baris; `[[...]]` di dalam teks = bagian disensor (bar hitam).
 *  reveal: detik bar sensor terkelupas (opsional). typeAt: baris diketik mulai detik ini (opsional, kalau tidak sudah tercetak). */
export const Doc: React.FC<{ x: number; y: number; w: number; rot?: number; t: number; head?: string; lines: string[]; size?: number; reveal?: number; typeAt?: number; cps?: number; stampRoom?: boolean; children?: React.ReactNode; sfx?: boolean }> =
  ({ x, y, w, rot = 1.5, t, head = "RAHASIA", lines, size = 30, reveal, typeAt, cps = 22, children, sfx = true }) => {
    const p = useDrop(t); const { s } = useSec();
    const all = lines.join("\n").replace(/\[\[|\]\]/g, "");
    const typed = typeAt != null ? Math.max(0, Math.floor((s - typeAt) * cps)) : all.length;
    const peel = reveal != null ? interpolate(s, [reveal, reveal + 0.5], [1, 0], { ...clamp, easing: ease }) : 1;
    const sound = <>{sfx ? <Sfx name="paper2" t={t - 0.05} gain={0.4} /> : null}{sfx && typeAt != null ? <Sfx name="type" t={typeAt} dur={all.length / cps} gain={0.5} /> : null}{sfx && reveal != null ? <Sfx name="tear" t={reveal} gain={0.45} /> : null}</>;
    if (p < 0) return sound;
    let used = 0;
    const lh = size * 1.55; const H = (lines.length + 3.2) * lh + size * 2;
    return <>{sound}<div style={{ position: "absolute", left: x - w / 2, top: y - H / 2 + (1 - p) * -80, width: w, height: H, transform: `rotate(${rot + (1 - p) * 6}deg) scale(${1 + 0.25 * (1 - p)})`, background: T.color.card, boxShadow: "0 25px 60px rgba(0,0,0,0.6)", opacity: Math.min(1, p * 2.5), padding: `${size * 1.4}px ${size * 1.6}px`, boxSizing: "border-box", fontFamily: T.font.mono, fontSize: size, color: T.color.ink }}>
      <Img src={staticFile("paper.jpg")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.6, mixBlendMode: "multiply" }} />
      <div style={{ position: "relative", fontWeight: 700, letterSpacing: "0.3em", borderBottom: `3px double ${T.color.ink}`, paddingBottom: size * 0.4, marginBottom: size * 0.8, whiteSpace: "nowrap" }}>{head}</div>
      {lines.map((ln, i) => {
        const parts = ln.split(/(\[\[.*?\]\])/g).filter(Boolean);
        return <div key={i} style={{ position: "relative", height: lh, whiteSpace: "pre", fontWeight: 700 }}>{parts.map((pt, j) => {
          const red = pt.startsWith("[["); const txt = red ? pt.slice(2, -2) : pt; const start = used; used += txt.length; if (j === parts.length - 1) used += 1;
          const vis = txt.slice(0, Math.max(0, Math.min(txt.length, typed - start)));
          return <span key={j} style={{ position: "relative" }}>{vis}{red && vis.length ? <span style={{ position: "absolute", left: -4, right: -4, top: size * 0.05, height: size * 1.15, background: "#0b0907", transformOrigin: "right", transform: `scaleX(${peel})` }} /> : null}</span>;
        })}</div>;
      })}
      {children}
    </div></>;
  };

// ---------------- telegram ----------------
/** telegram kuning dengan pita teks tempel (huruf kapital, "STOP"). Pita muncul satu per satu sesuai `at`. */
export const Telegram: React.FC<{ x: number; y: number; w: number; rot?: number; t: number; from?: string; strips: { text: string; at: number }[]; date?: string; sfx?: boolean }> = ({ x, y, w, rot = -2, t, from = "KAWAT", strips, date = "", sfx = true }) => {
  const p = useDrop(t); const { s } = useSec(); const fs = w * 0.036;
  const sound = <>{sfx ? <Sfx name="paper" t={t - 0.05} gain={0.4} /> : null}{sfx ? strips.map((st, i) => <Sfx key={i} name="teletype" t={st.at} dur={Math.min(1.6, st.text.length / 26)} gain={0.4} />) : null}</>;
  if (p < 0) return sound;
  const H = w * 0.62;
  return <>{sound}<div style={{ position: "absolute", left: x - w / 2, top: y - H / 2 + (1 - p) * -80, width: w, height: H, transform: `rotate(${rot + (1 - p) * 6}deg) scale(${1 + 0.25 * (1 - p)})`, background: "#e8d9a8", boxShadow: "0 25px 60px rgba(0,0,0,0.6)", opacity: Math.min(1, p * 2.5), padding: w * 0.05, boxSizing: "border-box" }}>
    <Img src={staticFile("paper.jpg")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.5, mixBlendMode: "multiply" }} />
    <div style={{ position: "relative", display: "flex", justifyContent: "space-between", fontFamily: T.font.news, fontWeight: 900, fontSize: w * 0.075, color: T.color.ink, letterSpacing: "0.12em", borderBottom: `4px solid ${T.color.ink}` }}><span>TELEGRAM</span><span style={{ fontFamily: T.font.mono, fontSize: fs, alignSelf: "flex-end", letterSpacing: "0.05em" }}>{from}</span></div>
    <div style={{ position: "relative", fontFamily: T.font.mono, fontSize: fs * 0.8, color: T.color.inkSoft, margin: `${fs * 0.4}px 0 ${fs}px` }}>{date}</div>
    {strips.map((st, i) => { const n = Math.max(0, Math.min(st.text.length, Math.floor((s - st.at) * 26))); if (n <= 0) return null;
      return <div key={i} style={{ position: "relative", display: "inline-block", background: "#f6f0dc", padding: `${fs * 0.15}px ${fs * 0.4}px`, margin: `0 0 ${fs * 0.45}px`, fontFamily: T.font.mono, fontWeight: 700, fontSize: fs, color: T.color.ink, letterSpacing: "0.08em", boxShadow: "0 1px 2px rgba(0,0,0,0.3)", whiteSpace: "pre" }}>{st.text.slice(0, n)}</div>; })}
  </div></>;
};

// ---------------- koran ----------------
/** halaman depan koran: kop, tanggal, judul besar (baris demi baris), foto, kolom teks. */
export const Newspaper: React.FC<{ x: number; y: number; w: number; rot?: number; t: number; name?: string; date?: string; headline: string[]; sub?: string; photo?: string; sil?: SilKind; lineGap?: number; sfx?: boolean; children?: React.ReactNode }> =
  ({ x, y, w, rot = -1.5, t, name = "HARIAN NUSANTARA", date = "", headline, sub, photo, sil = "crowd", lineGap = 0.35, sfx = true, children }) => {
    const p = useDrop(t); const { s } = useSec(); const H = w * 1.32; const pad = w * 0.045; const hs = w * 0.105;
    const sound = sfx ? <Sfx name="newspaper" t={t - 0.08} gain={0.5} /> : null;
    if (p < 0) return sound;
    return <>{sound}<div style={{ position: "absolute", left: x - w / 2, top: y - H / 2 + (1 - p) * -90, width: w, height: H, transform: `rotate(${rot + (1 - p) * 8}deg) scale(${1 + 0.3 * (1 - p)})`, background: "#e9e1cc", boxShadow: "0 30px 70px rgba(0,0,0,0.65)", opacity: Math.min(1, p * 2.5), padding: pad, boxSizing: "border-box", overflow: "hidden" }}>
      <Img src={staticFile("paper.jpg")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.7, mixBlendMode: "multiply" }} />
      <div style={{ position: "relative", textAlign: "center", fontFamily: T.font.news, fontWeight: 900, fontSize: w * 0.085, color: T.color.ink, letterSpacing: "0.02em", whiteSpace: "nowrap" }}>{name}</div>
      <div style={{ position: "relative", display: "flex", justifyContent: "space-between", borderTop: `3px solid ${T.color.ink}`, borderBottom: `1px solid ${T.color.ink}`, fontFamily: T.font.mono, fontSize: w * 0.022, color: T.color.ink, padding: `${w * 0.005}px 0`, margin: `${w * 0.01}px 0 ${w * 0.025}px` }}><span>{date}</span><span>HARGA 10 SEN</span></div>
      {headline.map((ln, i) => { const a = t + 0.25 + i * lineGap; const q = interpolate(s, [a, a + 0.3], [0, 1], { ...clamp, easing: ease });
        return <div key={i} style={{ position: "relative", overflow: "hidden", height: hs * 1.08 }}><div style={{ fontFamily: T.font.news, fontWeight: 900, fontSize: hs, lineHeight: 1.05, color: T.color.ink, textTransform: "uppercase", whiteSpace: "nowrap", transform: `translateY(${(1 - q) * 105}%)` }}>{ln}</div></div>; })}
      {sub ? <div style={{ position: "relative", fontFamily: T.font.serif, fontStyle: "italic", fontSize: w * 0.034, color: T.color.inkSoft, margin: `${w * 0.015}px 0`, opacity: interpolate(s, [t + 0.4 + headline.length * lineGap, t + 0.8 + headline.length * lineGap], [0, 1], clamp) }}>{sub}</div> : null}
      <div style={{ position: "relative", display: "flex", gap: w * 0.03, marginTop: w * 0.02 }}>
        <div style={{ width: w * 0.55, height: w * 0.42, overflow: "hidden", filter: "grayscale(1) contrast(1.1)" }}>{photo ? <Img src={staticFile(photo)} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <Silhouette kind={sil} w={w * 0.55} h={w * 0.42} seed={3} />}</div>
        <TextBars w={w * 0.33} h={w * 0.42} seed={1} />
      </div>
      <div style={{ position: "relative", display: "flex", gap: w * 0.03, marginTop: w * 0.03 }}>{[0, 1, 2].map((i) => <TextBars key={i} w={(w - pad * 2 - w * 0.06) / 3} h={H} seed={i + 4} />)}</div>
      {children}
    </div></>;
  };
/** kolom teks koran palsu (garis-garis abu) */
export const TextBars: React.FC<{ w: number; h: number; seed?: number }> = ({ w, h, seed = 1 }) => {
  const n = Math.floor(h / 16);
  return <svg width={w} height={h} style={{ flex: "none" }}>{Array.from({ length: n }, (_, i) => { const len = (i + seed) % 9 === 0 ? 0.45 : 0.9 + ((i * 7 + seed) % 10) / 100; return <rect key={i} x={0} y={i * 16 + 4} width={w * Math.min(1, len)} height={6} fill="rgba(40,32,22,0.42)" />; })}</svg>;
};

// ---------------- map berkas (manila folder) ----------------
/** map berkas manila dengan tab label. Sampul terbuka pada `open` (detik), isi (children) tampak di dalamnya. */
export const Folder: React.FC<{ x: number; y: number; w: number; h: number; rot?: number; t: number; open?: number; tab?: string; title?: string; children?: React.ReactNode; sfx?: boolean }> = ({ x, y, w, h, rot = -1, t, open, tab = "BERKAS", title, children, sfx = true }) => {
  const p = useDrop(t); const { s } = useSec();
  const o = open != null ? interpolate(s, [open, open + 0.55], [0, 1], { ...clamp, easing: ease }) : 0;
  const sound = <>{sfx ? <Sfx name="paper2" t={t - 0.05} gain={0.45} /> : null}{sfx && open != null ? <Sfx name="folder" t={open} gain={0.5} /> : null}</>;
  if (p < 0) return sound;
  const tabW = w * 0.34, tabH = w * 0.07;
  return <>{sound}<div style={{ position: "absolute", left: x - w / 2, top: y - h / 2 + (1 - p) * -80, width: w, height: h, transform: `rotate(${rot + (1 - p) * 6}deg) scale(${1 + 0.25 * (1 - p)})`, opacity: Math.min(1, p * 2.5) }}>
    <div style={{ position: "absolute", left: w * 0.05, top: -tabH, width: tabW, height: tabH + 10, background: "#c4a362", borderRadius: "10px 10px 0 0", fontFamily: T.font.mono, fontWeight: 700, fontSize: tabH * 0.5, color: T.color.ink, padding: `${tabH * 0.2}px ${tabH * 0.3}px`, boxSizing: "border-box", whiteSpace: "nowrap", overflow: "hidden" }}>{tab}</div>
    <div style={{ position: "absolute", inset: 0, background: "#c4a362", boxShadow: "0 30px 70px rgba(0,0,0,0.65)" }} />
    <div style={{ position: "absolute", inset: w * 0.03, opacity: o }}>{children}</div>
    <div style={{ position: "absolute", inset: 0, transformOrigin: "50% 0%", transform: `perspective(2400px) rotateX(${o * 178}deg)`, backfaceVisibility: "hidden", background: T.color.manila, boxShadow: "inset 0 0 50px rgba(80,55,20,0.4)", display: "flex", alignItems: "center", justifyContent: "center", opacity: o > 0.98 ? 0 : 1 }}>
      <Img src={staticFile("paper.jpg")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.4, mixBlendMode: "multiply" }} />
      {title ? <div style={{ position: "relative", fontFamily: T.font.mono, fontWeight: 700, fontSize: w * 0.06, color: T.color.ink, letterSpacing: "0.15em", border: `4px solid ${T.color.ink}`, padding: `${w * 0.015}px ${w * 0.04}px`, whiteSpace: "nowrap" }}>{title}</div> : null}
    </div>
  </div></>;
};

/** kartu indeks bergaris: judul merah + baris ketik */
export const IndexCard: React.FC<{ x: number; y: number; w: number; rot?: number; t: number; title: string; lines?: string[]; pin?: boolean; sfx?: boolean }> = ({ x, y, w, rot = 2, t, title, lines = [], pin = true, sfx = true }) => {
  const p = useDrop(t); const h = w * 0.6; const fs = w * 0.062;
  const sound = sfx ? <Sfx name="paper" t={t - 0.05} gain={0.35} /> : null;
  if (p < 0) return sound;
  return <>{sound}<div style={{ position: "absolute", left: x - w / 2, top: y - h / 2 + (1 - p) * -60, width: w, height: h, transform: `rotate(${rot + (1 - p) * 6}deg) scale(${1 + 0.25 * (1 - p)})`, background: "#f7f3e6", boxShadow: "0 18px 40px rgba(0,0,0,0.55)", opacity: Math.min(1, p * 2.5), padding: `${fs}px ${fs * 1.1}px`, boxSizing: "border-box", backgroundImage: `repeating-linear-gradient(0deg, rgba(90,120,170,0.35) 0 2px, transparent 2px ${fs * 1.5}px)`, backgroundPosition: `0 ${fs * 2.3}px` }}>
    <div style={{ position: "absolute", left: 0, right: 0, top: fs * 2.0, height: 3, background: "rgba(184,38,43,0.6)" }} />
    <div style={{ fontFamily: T.font.mono, fontWeight: 700, fontSize: fs * 1.05, color: T.color.red, letterSpacing: "0.08em", whiteSpace: "nowrap" }}>{title}</div>
    {lines.map((l, i) => <div key={i} style={{ fontFamily: T.font.mono, fontWeight: 700, fontSize: fs, lineHeight: `${fs * 1.5}px`, color: T.color.ink, marginTop: i === 0 ? fs * 0.6 : 0, whiteSpace: "nowrap" }}>{l}</div>)}
    {pin ? <Pin x={w / 2} y={fs * 0.4} /> : null}
  </div></>;
};

/** cuplikan video arsip (milik user) dalam bingkai cetakan + kedip proyektor. src = file video di public/ */
export const Footage: React.FC<{ src: string; aspect: number; w: number; x: number; y: number; rot?: number; t: number; dur: number; startFrom?: number; sepia?: boolean }> = ({ src, aspect, w, x, y, rot = -1, t, dur, startFrom = 0, sepia = true }) => {
  const p = useDrop(t); const { s, fps, f } = useSec(); if (p < 0 || s > t + dur + 0.5) return null;
  const b = w * 0.03, h = w / aspect; const fl = 0.92 + ((f * 7919) % 13) / 130;
  return <div style={{ position: "absolute", left: x - w / 2 - b, top: y - h / 2 - b, width: w + 2 * b, height: h + 2 * b, background: "#0d0b09", transform: `rotate(${rot}deg) scale(${1 + 0.2 * (1 - p)})`, boxShadow: "0 30px 70px rgba(0,0,0,0.7)", opacity: Math.min(1, p * 2.5) }}>
    <div style={{ position: "absolute", left: b, top: b, width: w, height: h, overflow: "hidden", filter: `${sepia ? "sepia(0.75) grayscale(0.3)" : ""} contrast(1.08) brightness(${fl})` }}>
      <Sequence from={Math.round(t * fps)} layout="none"><OffthreadVideo src={staticFile(src)} muted startFrom={Math.round(startFrom * fps)} style={{ width: w, height: h, objectFit: "cover" }} /></Sequence>
    </div>
  </div>;
};
export { lerp };
