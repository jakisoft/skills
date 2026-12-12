// DOCUMENTARY - inti: waktu, kamera satu-dunia, meja, lapisan film, suara.
// Aturan: hanya useCurrentFrame / interpolate / spring (tanpa CSS animation / timer). Semua hook di atas `return null`.
import React, { createContext, useContext } from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, random, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import P from "../project.json";
import { T } from "./tokens";

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const ease = Easing.bezier(0.22, 1, 0.36, 1);
export const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

/** waktu sekarang: f (frame), s (detik), fr(t) detik->frame, W/H ukuran layar, portrait */
export const useSec = () => {
  const f = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  return { f, fps, s: f / fps, fr: (t: number) => Math.round(t * fps), W: width, H: height, portrait: height > width };
};
/** progres 0..1 antara t dan t+dur (detik) */
export const useProg = (t: number, dur: number, e: (x: number) => number = ease) => {
  const { s } = useSec();
  return interpolate(s, [t, t + dur], [0, 1], { ...clamp, easing: e });
};

// ================= SUARA =================
/** SFX satu kali pada detik t. gain 0..1 (dikalikan sfxGain proyek). dur (detik) memotong file. */
export const Sfx: React.FC<{ name: string; t: number; gain?: number; dur?: number; loop?: boolean; fade?: number }> = ({ name, t, gain = 1, dur, loop = false, fade = 0 }) => {
  const { fps } = useVideoConfig();
  const from = Math.round(t * fps);
  const len = dur ? Math.max(1, Math.round(dur * fps)) : undefined;
  const g = gain * (P.sfxGain ?? 0.35);
  const vol = (fade > 0 && len) ? (f: number) => g * interpolate(f, [0, len - fade * fps, len], [1, 1, 0], clamp) : g;
  return <Sequence from={from} durationInFrames={len} layout="none" name={`sfx:${name}`}>
    <Audio src={staticFile(`sfx/${name}.wav`)} volume={vol} loop={loop} />
  </Sequence>;
};

// ================= KAMERA SATU DUNIA =================
export type Shot = {
  t: number; // detik kamera SAMPAI (biasanya awal kata yang butuh tempat baru)
  x: number; y: number; // pusat bidikan (px dunia)
  z?: number; // zoom (px layar per px dunia), default 1
  r?: number; // roll derajat
  lead?: number; // lama meluncur sebelum t (default 0.65 s)
  push?: number; // dorongan pelan selama diam di sini (default 0.05 = 5%)
  pull?: number; // seberapa jauh menarik mundur di tengah luncuran (auto dari jarak)
  roll?: number; // kemiringan di tengah luncuran (default ±1.5, bergantian)
  via?: "glide" | "cut" | "whip"; // cut = pindah seketika (pakai BurnFlash), whip = luncuran cepat 0.35 s dengan blur
  whoosh?: boolean; // SFX luncuran (default true untuk jarak > 500)
};
type Seg = { t0: number; t1: number; a: Required<Pick<Shot, "x" | "y" | "z" | "r">>; b: Required<Pick<Shot, "x" | "y" | "z" | "r">>; pull: number; roll: number; whoosh: boolean; kind: "glide" | "hold" | "cut" | "whip" };
export type CamPath = { segs: Seg[]; at: (s: number) => { x: number; y: number; z: number; r: number } };

/** jalur kamera dari daftar bidikan. Luncuran mulus (ease-in-out), tarik-mundur di tengah, dorongan pelan saat diam. */
export const camPath = (shots: Shot[], end: number): CamPath => {
  const S = [...shots].sort((a, b) => a.t - b.t);
  const segs: Seg[] = [];
  let side = 1;
  const full = (s: Shot) => ({ x: s.x, y: s.y, z: s.z ?? 1, r: s.r ?? 0 });
  for (let i = 0; i < S.length; i++) {
    const cur = S[i], nxt = S[i + 1];
    const A = full(cur);
    const push = cur.push ?? 0.05;
    const leave = nxt ? Math.max(cur.t + 0.25, nxt.t - (nxt.via === "whip" ? 0.35 : nxt.via === "cut" ? 0 : (nxt.lead ?? 0.65))) : end;
    const drift = { x: A.x + side * 6, y: A.y - 4, z: A.z * (1 + push), r: A.r };
    segs.push({ t0: i === 0 ? -1 : cur.t, t1: leave, a: A, b: drift, pull: 0, roll: 0, whoosh: false, kind: "hold" });
    if (nxt) {
      const B = full(nxt);
      const dist = Math.hypot(B.x - drift.x, B.y - drift.y) / Math.max(0.3, Math.min(drift.z, B.z));
      const kind = nxt.via ?? "glide";
      const pull = nxt.pull ?? (kind === "glide" ? Math.min(0.42, Math.max(0.06, dist / 4200)) : kind === "whip" ? 0.12 : 0);
      segs.push({ t0: leave, t1: Math.max(leave + 0.001, nxt.t), a: drift, b: B, pull, roll: kind === "cut" ? 0 : (nxt.roll ?? 1.5 * side), whoosh: kind !== "cut" && (nxt.whoosh ?? dist > 500), kind });
      side = -side;
    }
  }
  const at = (s: number) => {
    let g = segs[0];
    for (const sg of segs) { if (s >= sg.t0) g = sg; }
    const span = Math.max(0.001, g.t1 - g.t0);
    if (g.kind === "hold") {
      const u = interpolate(s, [g.t0, g.t1], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });
      return { x: lerp(g.a.x, g.b.x, u), y: lerp(g.a.y, g.b.y, u), z: lerp(g.a.z, g.b.z, u), r: g.a.r };
    }
    const raw = Math.min(1, Math.max(0, (s - g.t0) / span));
    const u = g.kind === "cut" ? (raw >= 1 ? 1 : 0) : easeInOut(raw);
    const bump = Math.sin(Math.PI * u);
    return { x: lerp(g.a.x, g.b.x, u), y: lerp(g.a.y, g.b.y, u), z: lerp(g.a.z, g.b.z, u) * (1 - g.pull * bump), r: lerp(g.a.r, g.b.r, u) + g.roll * bump };
  };
  return { segs, at };
};

type Cam = { x: number; y: number; z: number; r: number };
const CamCtx = createContext<Cam>({ x: 0, y: 0, z: 1, r: 0 });
export const useCam = () => useContext(CamCtx);

/** Dunia: semua isi diletakkan di koordinat dunia; kamera meluncur. Blur gerak otomatis + goyang tangan halus. */
export const World: React.FC<{ path: CamPath; children: React.ReactNode; maxBlur?: number; handheld?: number; overlay?: React.ReactNode }> = ({ path, children, maxBlur = 5, handheld = 1, overlay }) => {
  const { s, fps, W, H, f } = useSec();
  const c = path.at(s), p = path.at(s - 1 / fps);
  const hx = (Math.sin(f / 37) * 2.2 + Math.sin(f / 13.3) * 0.8) * handheld, hy = (Math.cos(f / 41) * 1.8 + Math.sin(f / 17.1) * 0.6) * handheld;
  const v = Math.hypot((c.x - p.x) * c.z, (c.y - p.y) * c.z, (c.z - p.z) * 1400);
  const blur = Math.min(maxBlur, v / 28);
  return <CamCtx.Provider value={c}>
    <AbsoluteFill style={{ overflow: "hidden", background: T.color.desk }}>
      <div style={{ position: "absolute", left: 0, top: 0, transformOrigin: "0 0", transform: `translate(${W / 2 + hx}px,${H / 2 + hy}px) rotate(${c.r}deg) scale(${c.z}) translate(${-c.x}px, ${-c.y}px)`, filter: blur > 0.5 ? `blur(${blur.toFixed(2)}px)` : undefined }}>
        {children}
      </div>
      {overlay}
    </AbsoluteFill>
    {path.segs.filter((g) => g.whoosh).map((g, i) => <Sfx key={i} name={g.kind === "whip" ? "whip" : i % 2 ? "whoosh2" : "whoosh"} t={g.t0 + 0.02} gain={g.kind === "whip" ? 0.55 : 0.4} />)}
  </CamCtx.Provider>;
};

/** permukaan meja menutupi seluruh dunia. kind: desk (arang), wood (kayu gelap), cork (papan gabus) */
export const Desk: React.FC<{ x?: number; y?: number; w: number; h: number; kind?: "desk" | "wood" | "cork" }> = ({ x = 0, y = 0, w, h, kind = "desk" }) =>
  <div style={{ position: "absolute", left: x - 2000, top: y - 2000, width: w + 4000, height: h + 4000, background: T.color.desk, overflow: "hidden" }}>
    <Img src={staticFile(`${kind}.jpg`)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
  </div>;

/** area papan gabus (dinding bukti) di dalam dunia */
export const Cork: React.FC<{ x: number; y: number; w: number; h: number }> = ({ x, y, w, h }) =>
  <div style={{ position: "absolute", left: x, top: y, width: w, height: h, boxShadow: "0 30px 80px rgba(0,0,0,0.7), inset 0 0 60px rgba(0,0,0,0.55)", border: "18px solid #3a2a1c", overflow: "hidden" }}>
    <Img src={staticFile("cork.jpg")} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
  </div>;

/** benda latar depan (paralaks): tampil di layar, bergerak lebih cepat dari meja, kabur. Letak dalam px dunia. */
export const Foreground: React.FC<{ items: { x: number; y: number; kind: "pencil" | "clip" | "glasses" | "cup"; rot?: number; d?: number; size?: number }[] }> = ({ items }) => {
  const c = useCam(); const { W, H } = useSec();
  return <AbsoluteFill style={{ pointerEvents: "none" }}>
    {items.map((it, i) => {
      const d = it.d ?? 1.6; const sx = W / 2 + (it.x - c.x) * c.z * d, sy = H / 2 + (it.y - c.y) * c.z * d; const sz = (it.size ?? 420) * c.z * d;
      if (sx < -sz || sx > W + sz || sy < -sz || sy > H + sz) return null;
      return <div key={i} style={{ position: "absolute", left: sx - sz / 2, top: sy - sz / 2, width: sz, height: sz, transform: `rotate(${it.rot ?? 0}deg)`, filter: `blur(${(d - 1) * 9}px)`, opacity: 0.92 }}><FgArt kind={it.kind} /></div>;
    })}
  </AbsoluteFill>;
};
const FgArt: React.FC<{ kind: string }> = ({ kind }) => <svg viewBox="-100 -100 200 200" width="100%" height="100%">
  {kind === "pencil" ? <g><rect x={-95} y={-7} width={160} height={14} fill="#a4742f" /><rect x={-95} y={-7} width={160} height={4} fill="#c79446" /><polygon points="65,-7 95,0 65,7" fill="#e3cda2" /><polygon points="86,-2 95,0 86,2" fill="#222" /><rect x={-100} y={-7} width={14} height={14} fill="#7b2a22" /></g> : null}
  {kind === "clip" ? <path d="M-60,-14 L50,-14 Q70,-14 70,0 Q70,14 50,14 L-45,14 Q-58,14 -58,3 Q-58,-6 -45,-6 L45,-6" fill="none" stroke="#9a9a96" strokeWidth={5} /> : null}
  {kind === "glasses" ? <g fill="none" stroke="#1b1712" strokeWidth={7}><circle cx={-42} cy={0} r={34} /><circle cx={42} cy={0} r={34} /><path d="M-8,-4 Q0,-12 8,-4" /><path d="M-76,-6 L-98,-20" /><path d="M76,-6 L98,-20" /></g> : null}
  {kind === "cup" ? <g><circle r={80} fill="#2a2420" /><circle r={66} fill="#1a120c" /><circle r={60} fill="#3b2412" /><ellipse cx={-20} cy={-24} rx={22} ry={10} fill="rgba(255,235,200,0.12)" /></g> : null}
</svg>;

// ================= LAPISAN FILM & CAHAYA (ruang layar) =================
/** grain, vignette, kedip, debu, goresan. Letakkan paling atas. */
export const FilmLayer: React.FC<{ vignette?: number; grain?: number }> = ({ vignette = 0.82, grain = 0.2 }) => {
  const { f, W, H } = useSec();
  const flick = (random(`fl${f}`) - 0.5) * 0.05;
  const dust = Array.from({ length: 4 }, (_, i) => ({ on: random(`d${f}${i}`) > 0.74, x: random(`dx${f}${i}`) * W, y: random(`dy${f}${i}`) * H, r: 1 + random(`dr${f}${i}`) * 2.5 }));
  const scratch = random(`sc${Math.floor(f / 3)}`) > 0.87 ? random(`sx${Math.floor(f / 3)}`) * W : -10;
  return <AbsoluteFill style={{ pointerEvents: "none" }}>
    <AbsoluteFill style={{ background: `radial-gradient(ellipse 75% 70% at 50% 48%, rgba(0,0,0,0) 38%, rgba(0,0,0,${vignette}) 100%)` }} />
    <Img src={staticFile(`grain${f % 4}.png`)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", mixBlendMode: "overlay", opacity: grain }} />
    <AbsoluteFill style={{ background: `rgba(255,236,200,${Math.max(0, flick * 0.6 + 0.012)})` }} />
    <svg width={W} height={H} style={{ position: "absolute" }}>
      {dust.map((d, i) => d.on ? <circle key={i} cx={d.x} cy={d.y} r={d.r} fill="rgba(235,225,200,0.35)" /> : null)}
      <line x1={scratch} y1={0} x2={scratch + 4} y2={H} stroke="rgba(230,220,195,0.10)" strokeWidth={1.5} />
    </svg>
  </AbsoluteFill>;
};

/** genangan cahaya lampu meja yang hangat, bergeser pelan (kedalaman) */
export const Lamp: React.FC<{ x?: number; y?: number; power?: number }> = ({ x = 0.42, y = 0.38, power = 0.22 }) => {
  const { f } = useSec();
  const px = (x + Math.sin(f / 160) * 0.03) * 100, py = (y + Math.cos(f / 190) * 0.025) * 100;
  return <AbsoluteFill style={{ pointerEvents: "none", mixBlendMode: "soft-light", background: `radial-gradient(ellipse 55% 45% at ${px}% ${py}%, rgba(${T.color.lamp},${power * 2.2}) 0%, rgba(${T.color.lamp},${power}) 40%, rgba(0,0,0,0) 75%)` }} />;
};

/** goyang gerbang film + guncangan benturan. Bungkus isi frame (bukan FilmLayer). */
export const Gate: React.FC<{ shakes?: number[]; children: React.ReactNode; power?: number }> = ({ shakes = [], children, power = 1 }) => {
  const { f, s } = useSec();
  let dx = (random(`wx${f}`) - 0.5) * 1.2, dy = (random(`wy${f}`) - 0.5) * 1.2;
  for (const t of shakes) { const k = interpolate(s, [t, t + 0.45], [1, 0], clamp); if (s >= t && k > 0) { dx += Math.sin(f * 2.1) * 14 * k * k * power; dy += Math.cos(f * 2.7) * 10 * k * k * power; } }
  return <AbsoluteFill style={{ transform: `translate(${dx}px, ${dy}px)` }}>{children}</AbsoluteFill>;
};

/** kilat terbakar film (pergantian bab / tembakan). Ikut SFX flash. */
export const BurnFlash: React.FC<{ t: number; dur?: number; color?: string; sfx?: boolean }> = ({ t, dur = 0.4, color = "255,226,180", sfx = true }) => {
  const { s } = useSec(); const o = interpolate(s, [t - dur * 0.4, t, t + dur], [0, 0.95, 0], clamp);
  return <>
    {sfx ? <Sfx name="flash" t={t - 0.45} gain={0.5} /> : null}
    {o > 0 ? <AbsoluteFill style={{ pointerEvents: "none", background: `radial-gradient(ellipse at 40% 50%, rgba(${color},${o}) 0%, rgba(${color},${o * 0.5}) 50%, rgba(0,0,0,0) 100%)`, mixBlendMode: "screen" }} /> : null}
  </>;
};
/** kebocoran cahaya oranye di tepi (transisi lembut, nostalgia) */
export const LightLeak: React.FC<{ t: number; dur?: number; side?: "left" | "right" }> = ({ t, dur = 1.4, side = "left" }) => {
  const { s } = useSec(); const o = interpolate(s, [t, t + dur * 0.35, t + dur], [0, 0.75, 0], clamp); if (o <= 0) return null;
  const x = side === "left" ? interpolate(s, [t, t + dur], [-10, 30]) : interpolate(s, [t, t + dur], [110, 70]);
  return <AbsoluteFill style={{ pointerEvents: "none", mixBlendMode: "screen", background: `radial-gradient(ellipse 45% 80% at ${x}% 45%, rgba(255,140,60,${o}) 0%, rgba(255,90,40,${o * 0.5}) 35%, rgba(0,0,0,0) 70%)` }} />;
};
/** layar hitam 2 frame (shutter) */
export const Shutter: React.FC<{ t: number }> = ({ t }) => { const { s } = useSec(); return s >= t - 0.07 && s < t + 0.03 ? <AbsoluteFill style={{ background: "#000" }} /> : null; };
/** fade dari / ke hitam */
export const Fade: React.FC<{ t: number; dur?: number; out?: boolean }> = ({ t, dur = 0.6, out = false }) => {
  const { s } = useSec(); const o = out ? interpolate(s, [t, t + dur], [0, 1], clamp) : interpolate(s, [t, t + dur], [1, 0], clamp);
  return o > 0 ? <AbsoluteFill style={{ background: `rgba(0,0,0,${o})`, pointerEvents: "none" }} /> : null;
};
