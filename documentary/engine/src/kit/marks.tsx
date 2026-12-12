// DOCUMENTARY - tanda tangan tangan: pena merah, benang, stempel, stabilo, kaca pembesar, penanda bukti.
// Komponen SVG (PenPath, Arrow, StringLine) digambar di dalam <Ink> (svg absolut di koordinat dunia / induknya).
import React from "react";
import { Easing, Img, interpolate, spring, staticFile } from "remotion";
import { clamp, ease, Sfx, useProg, useSec } from "./core";
import { T } from "./tokens";

/** kanvas SVG tanpa batas untuk tanda (letakkan di dunia atau di dalam cetakan) */
export const Ink: React.FC<{ children: React.ReactNode; x?: number; y?: number }> = ({ children, x = 0, y = 0 }) =>
  <svg width={10} height={10} style={{ position: "absolute", left: x, top: y, overflow: "visible", zIndex: 4 }}>{children}</svg>;

/** elips goyah gaya tangan (lingkaran pena merah) */
export const wobblyEllipse = (cx: number, cy: number, rx: number, ry: number, seed = 1) => {
  const pts: string[] = []; const N = 60;
  for (let i = 0; i <= N; i++) {
    const a = -2.2 + (i / N) * Math.PI * 2.12; const w = 1 + 0.035 * Math.sin(a * 3 + seed) + 0.02 * Math.sin(a * 7 + seed * 2);
    pts.push(`${(cx + Math.cos(a) * rx * w * (1 + (i / N) * 0.05)).toFixed(1)},${(cy + Math.sin(a) * ry * w).toFixed(1)}`);
  }
  return "M" + pts.join("L");
};
/** garis bawah goyah */
export const wobblyLine = (x1: number, y1: number, x2: number, y2: number, seed = 1) => {
  const pts: string[] = []; const N = 24;
  for (let i = 0; i <= N; i++) { const u = i / N; pts.push(`${(x1 + (x2 - x1) * u).toFixed(1)},${(y1 + (y2 - y1) * u + Math.sin(u * 9 + seed) * 2.5 + u * 3).toFixed(1)}`); }
  return "M" + pts.join("L");
};
/** tanda silang X */
export const crossPath = (cx: number, cy: number, r: number) => `M${cx - r},${cy - r} L${cx + r},${cy + r} M${cx + r},${cy - r} L${cx - r},${cy + r}`;

/** goresan pena merah yang tergambar dalam `dur` detik. Suara pena otomatis. */
export const PenPath: React.FC<{ d: string; t: number; dur: number; width?: number; color?: string; sfx?: boolean }> = ({ d, t, dur, width = 6, color = T.color.red, sfx = true }) => {
  const p = useProg(t, dur, Easing.inOut(Easing.quad));
  return <>{sfx ? <Sfx name="pen" t={t} dur={dur + 0.05} gain={0.5} fade={0.05} /> : null}
    {p > 0 ? <path d={d} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" style={{ filter: "drop-shadow(0 0 1px rgba(120,10,10,0.6))" }} /> : null}</>;
};

/** panah lengkung (kuadratik) berkepala */
export const Arrow: React.FC<{ a: [number, number]; c: [number, number]; b: [number, number]; t: number; dur: number; width?: number; color?: string; sfx?: boolean }> = ({ a, c, b, t, dur, width = 12, color = T.color.red, sfx = true }) => {
  const p = useProg(t, dur, Easing.inOut(Easing.cubic));
  const q = (u: number) => [(1 - u) ** 2 * a[0] + 2 * (1 - u) * u * c[0] + u * u * b[0], (1 - u) ** 2 * a[1] + 2 * (1 - u) * u * c[1] + u * u * b[1]];
  const e = q(Math.max(0.02, p)); const e0 = q(Math.max(0, p - 0.02)); const ang = Math.atan2(e[1] - e0[1], e[0] - e0[0]) * 180 / Math.PI; const hs = width * 2.6;
  return <>{sfx ? <Sfx name="marker" t={t} dur={dur} gain={0.4} fade={0.05} /> : null}
    {p > 0 ? <g>
      <path d={`M${a[0]},${a[1]} Q${c[0]},${c[1]} ${b[0]},${b[1]}`} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p * 0.985} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" opacity={0.92} />
      <polygon points={`${hs},0 ${-hs * 0.6},${-hs * 0.75} ${-hs * 0.6},${hs * 0.75}`} fill={color} transform={`translate(${e[0]},${e[1]}) rotate(${ang})`} />
    </g> : null}</>;
};

/** benang merah antara dua pin: melendut, bergoyang sebentar */
export const StringLine: React.FC<{ a: [number, number]; b: [number, number]; t: number; dur?: number; sag?: number; sfx?: boolean }> = ({ a, b, t, dur = 0.45, sag = 70, sfx = true }) => {
  const p = useProg(t, dur, Easing.out(Easing.cubic)); const { s } = useSec();
  const sway = Math.sin((s - t) * 7) * 10 * interpolate(s, [t + dur, t + dur + 0.9], [1, 0], clamp);
  const c: [number, number] = [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + sag + sway];
  const d = `M${a[0]},${a[1]} Q${c[0]},${c[1]} ${b[0]},${b[1]}`;
  return <>{sfx ? <Sfx name="string" t={t} gain={0.4} /> : null}
    {p > 0 ? <g><path d={d} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} fill="none" stroke="rgba(0,0,0,0.45)" strokeWidth={4} transform="translate(3,6)" />
      <path d={d} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} fill="none" stroke={T.color.red} strokeWidth={3.4} /></g> : null}</>;
};

/** stempel karet: menghantam (pegas), tinta tidak rata, blend multiply. Tambahkan t ke Gate shakes untuk guncangan. */
export const Stamp: React.FC<{ text: string; t: number; x: number; y: number; rot?: number; size?: number; color?: string; sub?: string; sfx?: boolean }> = ({ text, t, x, y, rot = -9, size = 64, color = T.color.red, sub, sfx = true }) => {
  const { f, fr, fps } = useSec();
  const sound = sfx ? <Sfx name="stamp" t={t - 0.03} gain={0.7} /> : null;
  if (f < fr(t)) return sound;
  const p = spring({ frame: f - fr(t), fps, config: T.motion.stamp });
  const sc = interpolate(p, [0, 1], [2.2, 1]); const op = interpolate(p, [0, 0.4], [0, 0.92], clamp);
  return <>{sound}<div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) rotate(${rot}deg) scale(${sc})`, opacity: op, border: `${Math.max(4, size * 0.09)}px solid ${color}`, outline: `2px solid ${color}`, outlineOffset: 5, color, fontFamily: T.font.mono, fontWeight: 700, fontSize: size, letterSpacing: "0.12em", padding: `${size * 0.08}px ${size * 0.34}px`, whiteSpace: "nowrap", textAlign: "center", lineHeight: 1.05, mixBlendMode: "multiply", background: "rgba(241,233,214,0.18)", maskImage: "radial-gradient(circle at 30% 40%, #000 55%, rgba(0,0,0,0.72) 70%, #000 85%)", zIndex: 5 }}>
    {text}{sub ? <div style={{ fontSize: size * 0.38, letterSpacing: "0.2em" }}>{sub}</div> : null}
  </div></>;
};

/** stabilo kuning menyapu di atas teks (kotak x,y,w,h di koordinat induk) */
export const Highlighter: React.FC<{ x: number; y: number; w: number; h: number; t: number; dur?: number; color?: string; sfx?: boolean }> = ({ x, y, w, h, t, dur = 0.4, color = "rgba(255,213,74,0.55)", sfx = true }) => {
  const p = useProg(t, dur, Easing.inOut(Easing.quad));
  return <>{sfx ? <Sfx name="marker" t={t} dur={dur} gain={0.35} /> : null}
    {p > 0 ? <div style={{ position: "absolute", left: x, top: y, width: w * p, height: h, background: color, mixBlendMode: "multiply", borderRadius: 4, transform: "skewX(-6deg)", zIndex: 2 }} /> : null}</>;
};

/** bar sensor hitam yang muncul (on) atau terkelupas (off) */
export const Redact: React.FC<{ x: number; y: number; w: number; h: number; t: number; mode?: "on" | "off"; sfx?: boolean }> = ({ x, y, w, h, t, mode = "on", sfx = true }) => {
  const p = useProg(t, 0.35, ease); const k = mode === "on" ? p : 1 - p;
  return <>{sfx ? <Sfx name={mode === "on" ? "marker" : "tear"} t={t} gain={0.4} /> : null}
    {k > 0 ? <div style={{ position: "absolute", left: x, top: y, width: w, height: h, background: "#0b0907", transformOrigin: mode === "on" ? "left" : "right", transform: `scaleX(${k})`, zIndex: 3 }} /> : null}</>;
};

/** kaca pembesar: lingkaran memperbesar sebagian gambar `src` (public/) - untuk "detail yang terlewat".
 *  imgW/imgH = ukuran gambar di dunia, (u,v) = titik 0..1 yang diperbesar, (x,y) = pusat lensa di dunia. */
export const Loupe: React.FC<{ src?: string; render?: React.ReactNode; imgW: number; imgH: number; u: number; v: number; x: number; y: number; r?: number; zoom?: number; t: number; out?: number; sfx?: boolean }> = ({ src, render, imgW, imgH, u, v, x, y, r = 180, zoom = 2.4, t, out, sfx = true }) => {
  const { f, fr, fps, s } = useSec();
  const sound = sfx ? <Sfx name="glass" t={t} gain={0.4} /> : null;
  if (f < fr(t) || (out != null && s > out + 0.3)) return sound;
  const p = spring({ frame: f - fr(t), fps, config: T.motion.snappy }) * (out != null ? interpolate(s, [out, out + 0.3], [1, 0], clamp) : 1);
  const R = r * p; const iw = imgW * zoom, ih = imgH * zoom;
  return <>{sound}<div style={{ position: "absolute", left: x - R, top: y - R, width: R * 2, height: R * 2, zIndex: 6 }}>
    <div style={{ position: "absolute", left: R * 1.55, top: R * 1.55, width: R * 0.32, height: R * 1.1, background: "linear-gradient(90deg,#2a1d12,#5a3e24,#2a1d12)", transform: "rotate(-45deg)", transformOrigin: "50% 0", borderRadius: R * 0.06, boxShadow: "6px 10px 18px rgba(0,0,0,0.6)" }} />
    <div style={{ position: "absolute", inset: 0, borderRadius: "50%", overflow: "hidden", border: `${Math.max(6, R * 0.07)}px solid #2b2620`, boxShadow: "0 20px 50px rgba(0,0,0,0.7), inset 0 0 30px rgba(0,0,0,0.5)", background: "#2a2118" }}>
      <div style={{ position: "absolute", left: R - u * iw, top: R - v * ih, width: iw, height: ih }}>
        {src ? <Img src={staticFile(src)} style={{ width: iw, height: ih, objectFit: "cover" }} /> : <div style={{ width: imgW, height: imgH, transform: `scale(${zoom})`, transformOrigin: "0 0" }}>{render}</div>}
      </div>
      <div style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "radial-gradient(circle at 32% 28%, rgba(255,255,255,0.22), rgba(255,255,255,0) 40%)" }} />
    </div>
  </div></>;
};

/** penanda bukti forensik kuning bernomor (tenda kecil) */
export const EvidenceMarker: React.FC<{ n: number | string; x: number; y: number; t: number; size?: number; sfx?: boolean }> = ({ n, x, y, t, size = 70, sfx = true }) => {
  const { f, fr, fps } = useSec();
  const sound = sfx ? <Sfx name="pin" t={t} gain={0.45} /> : null;
  if (f < fr(t)) return sound;
  const p = spring({ frame: f - fr(t), fps, config: T.motion.pop });
  return <>{sound}<div style={{ position: "absolute", left: x - size / 2, top: y - size, width: size, height: size, transform: `scale(${p})`, transformOrigin: "50% 100%", zIndex: 5 }}>
    <svg viewBox="0 0 100 100" width={size} height={size}><polygon points="10,95 50,8 90,95" fill="#f2c230" stroke="#1d1914" strokeWidth={5} strokeLinejoin="round" /><polygon points="10,95 90,95 84,100 16,100" fill="rgba(0,0,0,0.35)" />
      <text x={50} y={80} textAnchor="middle" fontFamily="Courier Prime, monospace" fontWeight={700} fontSize={38} fill="#1d1914">{n}</text></svg>
  </div></>;
};
