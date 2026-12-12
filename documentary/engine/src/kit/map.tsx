// DOCUMENTARY - peta hidup: lembar peta tua di meja, negara menyala, panah, rute, penanda, ikon kartun (tank, pesawat, kapal...).
// Data peta dari `npm run map` (tools/map.py). Komponen SVG peta diletakkan di prop `svg` MapBase (koordinat PLATE px).
import React from "react";
import { Easing, Img, interpolate, spring, staticFile } from "remotion";
import { clamp, ease, Sfx, useProg, useSec } from "./core";
import { T } from "./tokens";

export type MapData = { w: number; h: number; proj: { lon0: number; latTop: number; c: number; k: number }; shapes: Record<string, string>; labels?: Record<string, [number, number]> };
/** lon/lat -> px plate */
export const mapXY = (m: MapData, lon: number, lat: number): [number, number] => [(lon - m.proj.lon0) * m.proj.c * m.proj.k, (m.proj.latTop - lat) * m.proj.k];
/** px plate -> px dunia (untuk menempatkan kamera di atas kota) */
export const mapWorld = (m: MapData, at: { x: number; y: number; s: number }, lon: number, lat: number): [number, number] => { const [px, py] = mapXY(m, lon, lat); return [at.x + px * at.s, at.y + py * at.s]; };

/** lembar peta tua di meja pada dunia (x,y) dengan skala s. land(nama) -> warna isi. svg = lapisan cerita. */
export const MapBase: React.FC<{ map: MapData; x: number; y: number; s: number; rot?: number; land?: (name: string) => string; svg?: React.ReactNode; children?: React.ReactNode; grid?: number; labels?: boolean; t?: number }> = ({ map, x, y, s, rot = -0.6, land, svg, children, grid = 5, labels = false, t }) => {
  const { s: now } = useSec();
  const pad = 70; const W = map.w, H = map.h; const k = map.proj.k;
  const op = t != null ? interpolate(now, [t, t + 0.4], [0, 1], clamp) : 1;
  const vl = Array.from({ length: Math.ceil(W / (grid * map.proj.c * k)) + 1 }, (_, i) => i * grid * map.proj.c * k);
  const hl = Array.from({ length: Math.ceil(H / (grid * k)) + 1 }, (_, i) => i * grid * k);
  return <div style={{ position: "absolute", left: x, top: y, width: W, height: H, transform: `scale(${s})`, transformOrigin: "0 0", opacity: op }}>
    {t != null ? <Sfx name="mapopen" t={t - 0.05} gain={0.5} /> : null}
    <div style={{ position: "absolute", left: -pad, top: -pad, width: W + 2 * pad, height: H + 2 * pad, background: T.color.paperEdge, boxShadow: "0 40px 90px rgba(0,0,0,0.7), 0 6px 14px rgba(0,0,0,0.5)", transform: `rotate(${rot}deg)` }}>
      <Img src={staticFile("paper.jpg")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", mixBlendMode: "multiply", opacity: 0.8 }} />
    </div>
    <Img src={staticFile("mapplate.jpg")} style={{ position: "absolute", width: W, height: H, objectFit: "cover", filter: "brightness(0.62) saturate(0.8)" }} />
    <svg width={W} height={H} style={{ position: "absolute", overflow: "hidden" }}>
      {vl.map((v, i) => <line key={`v${i}`} x1={v} y1={0} x2={v} y2={H} stroke="rgba(40,30,20,0.16)" strokeWidth={1.5} />)}
      {hl.map((v, i) => <line key={`h${i}`} x1={0} y1={v} x2={W} y2={v} stroke="rgba(40,30,20,0.16)" strokeWidth={1.5} />)}
      {Object.entries(map.shapes).map(([n, d]) => <path key={n} d={d} fillRule="evenodd" fill={land ? land(n) : "rgba(214,196,150,0.55)"} stroke="rgba(45,34,22,0.8)" strokeWidth={2.2} strokeLinejoin="round" />)}
      {labels && map.labels ? Object.entries(map.labels).map(([n, p]) => <MapText key={n} x={p[0]} y={p[1]} text={n.toUpperCase()} size={Math.max(18, W / 120)} />) : null}
      {svg}
    </svg>
    <div style={{ position: "absolute", inset: 0, boxShadow: "inset 0 0 120px rgba(50,30,10,0.55)", pointerEvents: "none" }} />
    {children}
  </div>;
};
/** label ukiran samar (px plate) */
export const MapText: React.FC<{ x: number; y: number; text: string; size?: number; spacing?: number; t?: number; color?: string }> = ({ x, y, text, size = 32, spacing = 0.35, t, color = "rgba(40,30,20,0.62)" }) => {
  const { s } = useSec(); const o = t != null ? interpolate(s, [t, t + 0.4], [0, 1], clamp) : 1; if (o <= 0) return null;
  return <text x={x} y={y} fontFamily="Libre Baskerville, Georgia, serif" fontSize={size} letterSpacing={`${spacing}em`} fill={color} textAnchor="middle" opacity={o}>{text}</text>;
};
/** negara menyala: kilau garis + sapuan warna saat disebut (rgb dari NATION) */
export const CountryFocus: React.FC<{ d: string; t: number; rgb: string; id: string; sfx?: boolean }> = ({ d, t, rgb, id, sfx = true }) => {
  const { s } = useSec(); const p = interpolate(s, [t, t + 0.45], [0, 1], { ...clamp, easing: ease });
  const pulse = interpolate(s, [t, t + 0.35, t + 1.2], [0, 1, 0.55], clamp);
  return <>{sfx ? <Sfx name="glow" t={t} gain={0.35} /> : null}
    {p > 0 ? <g>
      <defs><filter id={`gl${id}`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14" /></filter></defs>
      <path d={d} fillRule="evenodd" fill={`rgba(${rgb},${0.42 * p})`} />
      <path d={d} fill="none" stroke={`rgba(${rgb},${pulse})`} strokeWidth={26} filter={`url(#gl${id})`} />
      <path d={d} fill="none" stroke={`rgba(${rgb},${0.95 * p})`} strokeWidth={5} strokeLinejoin="round" />
    </g> : null}</>;
};
const INK = "#2a2118";
/** penanda lokasi berdenyut + nama kota opsional */
export const PulseMarker: React.FC<{ x: number; y: number; t: number; r?: number; label?: string; size?: number; sfx?: boolean }> = ({ x, y, t, r = 12, label, size = 34, sfx = true }) => {
  const { s } = useSec(); const ph = ((Math.max(0, s - t)) % 1.2) / 1.2; const pop = interpolate(s, [t, t + 0.25], [0, 1], clamp);
  return <>{sfx ? <Sfx name="blip" t={t} gain={0.35} /> : null}
    {s >= t ? <g transform={`translate(${x},${y})`}><circle r={r * (1 + ph * 3)} fill="none" stroke={T.color.red} strokeWidth={4} opacity={(1 - ph) * pop} /><circle r={r * pop} fill={T.color.red} stroke={INK} strokeWidth={3} />
      {label ? <text x={r + 10} y={size * 0.35} fontFamily="Courier Prime, monospace" fontWeight={700} fontSize={size} fill={INK} opacity={pop} style={{ paintOrder: "stroke", stroke: "rgba(230,215,180,0.9)", strokeWidth: 6 }}>{label}</text> : null}</g> : null}</>;
};
/** rute putus-putus yang tergambar (pelarian, perjalanan, konvoi) lewat titik-titik pts (px plate), titik merah di ujungnya */
export const RouteLine: React.FC<{ pts: [number, number][]; t: number; dur: number; id: string; color?: string; width?: number; dot?: boolean; sfx?: boolean }> = ({ pts, t, dur, id, color = T.color.red, width = 6, dot = true, sfx = true }) => {
  const p = useProg(t, dur, Easing.inOut(Easing.quad));
  const seg = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1])); const total = seg.reduce((a, b) => a + b, 0) || 1;
  let left = p * total, k = 0; while (k < seg.length - 1 && left > seg[k]) { left -= seg[k]; k++; }
  const u = seg[k] ? Math.min(1, left / seg[k]) : 0; const head = [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * u, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * u];
  const d = "M" + pts.map((q) => `${q[0]},${q[1]}`).join("L");
  return <>{sfx ? <Sfx name="marker" t={t} dur={dur} gain={0.3} fade={0.1} /> : null}
    {p > 0 ? <g><defs><mask id={`rt${id}`}><path d={d} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} stroke="#fff" strokeWidth={width * 3} fill="none" strokeLinejoin="round" /></mask></defs>
      <path d={d} fill="none" stroke={color} strokeWidth={width} strokeDasharray={`${width * 3} ${width * 2}`} strokeLinecap="round" strokeLinejoin="round" mask={`url(#rt${id})`} />
      {dot ? <circle cx={head[0]} cy={head[1]} r={width * 1.7} fill={color} stroke={INK} strokeWidth={2.5} /> : null}
    </g> : null}</>;
};
const usePop = (t: number) => { const { f, fr, fps } = useSec(); return f < fr(t) ? 0 : spring({ frame: f - fr(t), fps, config: T.motion.pop }); };
const qpt = (a: number[], c: number[], b: number[], u: number) => [(1 - u) ** 2 * a[0] + 2 * (1 - u) * u * c[0] + u * u * b[0], (1 - u) ** 2 * a[1] + 2 * (1 - u) * u * c[1] + u * u * b[1]];

/** tank kartun menggelinding di rute kuadratik a-c-b dari t ke t2 */
export const TankIcon: React.FC<{ a: number[]; c: number[]; b: number[]; t: number; t2: number; u0?: number; u1?: number; size?: number; sfx?: boolean }> = ({ a, c, b, t, t2, u0 = 0.25, u1 = 0.92, size = 90, sfx = true }) => {
  const { s, f } = useSec(); const pop = usePop(t);
  const sound = sfx ? <Sfx name="tank" t={t} dur={Math.min(2.5, t2 - t)} gain={0.35} fade={0.3} /> : null;
  if (pop <= 0) return sound;
  const u = interpolate(s, [t, t2], [u0, u1], { ...clamp, easing: Easing.inOut(Easing.quad) }); const p = qpt(a, c, b, u), p2 = qpt(a, c, b, Math.min(1, u + 0.01));
  const ang = Math.atan2(p2[1] - p[1], p2[0] - p[0]) * 180 / Math.PI; const flip = Math.abs(ang) > 90 ? -1 : 1; const bob = Math.sin(f * 1.3) * 1.5;
  return <>{sound}<g transform={`translate(${p[0]},${p[1] + bob}) rotate(${flip < 0 ? ang + 180 : ang}) scale(${(size / 100) * pop * flip},${(size / 100) * pop})`}>
    <ellipse cx={0} cy={22} rx={52} ry={9} fill="rgba(0,0,0,0.25)" /><rect x={-48} y={0} width={96} height={20} rx={10} fill={INK} />
    {[-34, -17, 0, 17, 34].map((x) => <circle key={x} cx={x} cy={10} r={6} fill="#d8ccb0" />)}
    <path d="M-42,0 L-36,-14 L38,-14 L44,0 Z" fill="#5b4a36" stroke={INK} strokeWidth={3} /><rect x={-18} y={-30} width={36} height={18} rx={7} fill="#5b4a36" stroke={INK} strokeWidth={3} />
    <rect x={16} y={-25} width={44} height={7} rx={3} fill={INK} /><circle cx={-2} cy={-21} r={4} fill={T.color.red} />
  </g></>;
};
/** pesawat kartun terbang lurus a->b dengan bayangan di tanah */
export const PlaneIcon: React.FC<{ a: number[]; b: number[]; t: number; t2: number; size?: number; sfx?: boolean }> = ({ a, b, t, t2, size = 120, sfx = true }) => {
  const { s, f } = useSec(); const pop = usePop(t);
  const sound = sfx ? <Sfx name="plane" t={t} dur={Math.min(2.6, t2 - t + 0.3)} gain={0.35} fade={0.4} /> : null;
  if (pop <= 0 || s > t2 + 0.1) return sound;
  const u = interpolate(s, [t, t2], [0, 1], clamp); const x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u;
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; const fade = interpolate(s, [t2 - 0.25, t2], [1, 0], clamp);
  const body = <g><path d="M-55,0 Q-45,-9 40,-6 Q58,0 40,6 Q-45,9 -55,0 Z" fill={INK} /><path d="M-5,-6 L-20,-62 L4,-62 L22,-6 Z M-5,6 L-20,62 L4,62 L22,6 Z" fill="#4a3c2c" stroke={INK} strokeWidth={3} />
    <path d="M-50,-3 L-62,-24 L-52,-24 L-40,-3 Z M-50,3 L-62,24 L-52,24 L-40,3 Z" fill="#4a3c2c" /><circle cx={6} cy={-34} r={6} fill={T.color.red} /><circle cx={6} cy={34} r={6} fill={T.color.red} />
    <ellipse cx={58} cy={0} rx={3} ry={14 + Math.sin(f * 3) * 6} fill="rgba(216,204,176,0.8)" /></g>;
  return <>{sound}<g opacity={fade}>
    <g transform={`translate(${x + 40},${y + 60}) rotate(${ang}) scale(${(size / 120) * pop})`} opacity={0.28}>{body}</g>
    <g transform={`translate(${x},${y + Math.sin(f / 4) * 3}) rotate(${ang}) scale(${(size / 120) * pop})`}>{body}</g>
  </g></>;
};
/** ledakan kartun: bintang + kepulan asap */
export const BurstIcon: React.FC<{ x: number; y: number; t: number; size?: number; big?: boolean; sfx?: boolean }> = ({ x, y, t, size = 120, big = false, sfx = true }) => {
  const { s } = useSec(); const pop = usePop(t);
  const sound = sfx ? <Sfx name={big ? "boom" : "burst"} t={t - 0.02} gain={big ? 0.7 : 0.5} /> : null;
  if (pop <= 0) return sound; const fade = interpolate(s, [t + 0.5, t + 1.3], [1, 0], clamp); if (fade <= 0) return sound;
  const star = (R: number, r: number, n = 10) => Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * Math.PI * 2; const rr = i % 2 ? r : R; return `${(Math.cos(a) * rr).toFixed(1)},${(Math.sin(a) * rr).toFixed(1)}`; }).join(" ");
  const k = size / 100, rise = (s - t) * 40;
  return <>{sound}<g transform={`translate(${x},${y})`} opacity={fade}>
    {[[-40, -20, 26], [35, -30, 22], [0, -55, 30]].map(([dx, dy, r], i) => <circle key={i} cx={dx * k} cy={(dy - rise) * k} r={r * k * Math.min(1, pop * 1.2)} fill="rgba(70,58,46,0.55)" />)}
    <g transform={`scale(${k * pop})`}><polygon points={star(60, 30)} fill={T.color.red} stroke={INK} strokeWidth={4} strokeLinejoin="round" /><polygon points={star(34, 16, 8)} fill="#f0b45a" /><circle r={10} fill="#fff1c9" /></g>
  </g></>;
};
/** kapal perang kecil di peta */
export const ShipIcon: React.FC<{ x: number; y: number; t: number; size?: number; flip?: boolean; to?: [number, number]; t2?: number; sfx?: boolean }> = ({ x, y, t, size = 110, flip = false, to, t2, sfx = true }) => {
  const { f, s } = useSec(); const pop = usePop(t);
  const sound = sfx ? <Sfx name="horn" t={t} gain={0.3} /> : null;
  if (pop <= 0) return sound; const bob = Math.sin(f / 6) * 2;
  const u = to && t2 ? interpolate(s, [t, t2], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) }) : 0;
  const px = to ? x + (to[0] - x) * u : x, py = to ? y + (to[1] - y) * u : y;
  return <>{sound}<g transform={`translate(${px},${py + bob}) scale(${(flip ? -1 : 1) * (size / 120) * pop},${(size / 120) * pop})`}>
    <path d="M-60,0 L60,0 L48,16 L-50,16 Z" fill={INK} /><rect x={-30} y={-14} width={50} height={14} fill="#5b4a36" stroke={INK} strokeWidth={3} />
    <rect x={-8} y={-30} width={10} height={16} fill={INK} /><rect x={6} y={-26} width={10} height={12} fill={INK} /><rect x={-60} y={-6} width={30} height={5} fill={INK} transform="rotate(-8)" />
    <path d="M-70,20 Q-40,14 -10,20" stroke="rgba(240,230,200,0.7)" strokeWidth={3} fill="none" />
  </g></>;
};
/** rudal/roket kartun melengkung a->b (topik modern); taruh BurstIcon di b pada t2 */
export const MissileIcon: React.FC<{ a: number[]; b: number[]; t: number; t2: number; arc?: number; size?: number; sfx?: boolean }> = ({ a, b, t, t2, arc = 0.35, size = 90, sfx = true }) => {
  const { s } = useSec();
  const sound = sfx ? <Sfx name="whoosh" t={t} gain={0.45} /> : null;
  if (s < t || s > t2) return sound; const c = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - Math.hypot(b[0] - a[0], b[1] - a[1]) * arc];
  const u = interpolate(s, [t, t2], [0, 1], { ...clamp, easing: Easing.in(Easing.quad) }); const p = qpt(a, c, b, u), p2 = qpt(a, c, b, Math.min(1, u + 0.01));
  const ang = Math.atan2(p2[1] - p[1], p2[0] - p[0]) * 180 / Math.PI; const trail = Array.from({ length: 10 }, (_, i) => qpt(a, c, b, Math.max(0, u - i * 0.025)));
  return <>{sound}<g>{trail.map((q, i) => <circle key={i} cx={q[0]} cy={q[1]} r={6 + i * 2.2} fill={`rgba(90,78,64,${0.45 - i * 0.04})`} />)}
    <g transform={`translate(${p[0]},${p[1]}) rotate(${ang}) scale(${size / 100})`}><path d="M-45,-8 L30,-8 Q52,0 30,8 L-45,8 Z" fill="#5b4a36" stroke={INK} strokeWidth={3} /><path d="M-45,-8 L-58,-20 L-36,-8 Z M-45,8 L-58,20 L-36,8 Z" fill={T.color.red} /><path d="M-46,-5 L-70,0 L-46,5 Z" fill="#f0b45a" /></g></g></>;
};
/** api kartun berkedip (kota / gedung terbakar) */
export const FireIcon: React.FC<{ x: number; y: number; t: number; size?: number; sfx?: boolean }> = ({ x, y, t, size = 80, sfx = true }) => {
  const { s, f } = useSec();
  const sound = sfx ? <Sfx name="fire" t={t} dur={2.5} gain={0.3} fade={0.6} /> : null;
  if (s < t) return sound; const pop = interpolate(s, [t, t + 0.3], [0, 1], clamp); const fl = 1 + Math.sin(f * 1.7) * 0.08 + Math.sin(f * 2.9) * 0.05;
  return <>{sound}<g transform={`translate(${x},${y}) scale(${(size / 100) * pop},${(size / 100) * pop * fl})`}><path d="M0,0 C-40,0 -40,-45 -12,-70 C-14,-45 0,-40 4,-60 C30,-35 40,-5 0,0 Z" fill={T.color.red} stroke={INK} strokeWidth={4} /><path d="M0,-4 C-18,-4 -18,-25 -4,-38 C2,-25 18,-18 0,-4 Z" fill="#f0b45a" /></g></>;
};
/** pasukan berbaris: tiga helm bergerak a->b */
export const TroopsIcon: React.FC<{ a: number[]; b: number[]; t: number; t2: number; size?: number; sfx?: boolean }> = ({ a, b, t, t2, size = 70, sfx = true }) => {
  const { s, f } = useSec();
  const sound = sfx ? <Sfx name="march" t={t} dur={Math.min(2.5, t2 - t)} gain={0.3} fade={0.3} /> : null;
  if (s < t) return sound; const u = interpolate(s, [t, t2], [0, 1], clamp); const x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u; const k = size / 100;
  return <>{sound}<g transform={`translate(${x},${y}) scale(${k})`}>{[-36, 0, 36].map((dx, i) => <g key={i} transform={`translate(${dx},${Math.sin(f * 0.9 + i) * 4})`}><path d="M-16,0 Q-16,-22 0,-22 Q16,-22 16,0 Z" fill="#5b4a36" stroke={INK} strokeWidth={3} /><rect x={-20} y={-2} width={40} height={6} rx={3} fill={INK} /></g>)}</g></>;
};
