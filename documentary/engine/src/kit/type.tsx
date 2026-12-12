// DOCUMENTARY - tipografi: label mesin tik, kartu tanggal, angka besar, kartu bab, sumber, caption per kata.
import React from "react";
import { AbsoluteFill, Easing, interpolate, spring } from "remotion";
import P from "../project.json";
import { clamp, ease, Sfx, useProg, useSec } from "./core";
import { T } from "./tokens";
import { Word, WORDS } from "./words";

/** lebar kira-kira teks mono (untuk menengahkan) */
export const monoW = (n: number, size: number) => n * 0.6 * size * 1.08;

/** label mesin tik di pita hitam (bar) atau polos. Bunyi ketik + ding otomatis. variant red = pita merah (TARGET / FAKTA KUNCI) */
export const TypeLabel: React.FC<{ text: string; t: number; cps?: number; size?: number; x?: number; y?: number; bar?: boolean; variant?: "tape" | "red" | "plain"; color?: string; ding?: boolean; style?: React.CSSProperties; sfx?: boolean; center?: boolean }> =
  ({ text, t, cps = 20, size = 26, x = 0, y = 0, bar = true, variant, color, ding = false, style, sfx = true, center = false }) => {
    const { s } = useSec();
    const v = variant ?? (bar ? "tape" : "plain");
    const sound = sfx ? <>{<Sfx name="type" t={t} dur={text.replace(/ /g, "").length / cps + 0.04} gain={0.55} />}{ding ? <Sfx name="ding" t={t + text.length / cps + 0.05} gain={0.4} /> : null}</> : null;
    if (s < t) return sound;
    const n = Math.min(text.length, Math.floor((s - t) * cps) + 1); const done = n >= text.length;
    const cur = !done || (s - t - text.length / cps) < 0.6 ? (Math.floor(s * 4) % 2 === 0 || !done ? "_" : " ") : "";
    const bg = v === "tape" ? T.color.tape : v === "red" ? T.color.red : "transparent";
    const fg = color ?? (v === "plain" ? T.color.ink : v === "red" ? "#f6eee0" : T.color.tapeText);
    return <>{sound}<div style={{ position: "absolute", left: center ? x - monoW(text.length, size) / 2 : x, top: y, fontFamily: T.font.mono, fontWeight: 700, fontSize: size, letterSpacing: "0.08em", color: fg, background: bg, padding: v === "plain" ? 0 : `${size * 0.18}px ${size * 0.45}px`, whiteSpace: "pre", lineHeight: 1.15, boxShadow: v === "plain" ? undefined : "0 2px 6px rgba(0,0,0,0.5)", zIndex: 4, ...style }}>
      {text.slice(0, n)}<span>{cur}</span>
    </div></>;
  };

/** tumpukan label identitas (nama / peran / tanggal) di pojok kiri atas cetakan */
export const IdTags: React.FC<{ lines: { text: string; t: number; red?: boolean }[]; x?: number; y?: number; size?: number; cps?: number }> = ({ lines, x = -24, y = -50, size = 26, cps = 20 }) =>
  <>{lines.map((l, i) => <TypeLabel key={i} text={l.text} t={l.t} cps={cps} size={size} x={x} y={y + i * size * 1.75} variant={l.red ? "red" : "tape"} />)}</>;

/** angka bergulir */
export const Roll: React.FC<{ from: number; to: number; t: number; t2: number; fmt?: (v: number) => string }> = ({ from, to, t, t2, fmt = (v) => String(v) }) => {
  const { s } = useSec(); const v = Math.round(interpolate(s, [t, t2], [from, to], { ...clamp, easing: Easing.out(Easing.quad) }));
  const land = interpolate(s, [t2, t2 + 0.25], [1.08, 1], clamp);
  return <span style={{ display: "inline-block", transform: `scale(${s >= t2 ? land : 1})` }}>{fmt(v)}</span>;
};
export const fmtID = (v: number) => v.toLocaleString("id-ID");

/** kartu tanggal: hari/bulan diketik di atas tahun raksasa yang bergulir lalu mendarat (dentum), titik merah, garis tumbuh. (x,y) = pusat. */
export const DateCard: React.FC<{ day?: string; from: number; to: number; t: number; t2?: number; x: number; y: number; size?: number; color?: string; sfx?: boolean }> = ({ day, from, to, t, t2, x, y, size = 190, color = T.color.title, sfx = true }) => {
  const { s } = useSec(); const T2 = t2 ?? t + 0.7; const rule = useProg(T2 - 0.2, 0.45);
  const dot = interpolate(s, [T2, T2 + 0.12], [0, 1], clamp); const op = interpolate(s, [t - 0.05, t + 0.12], [0, 1], clamp);
  const wy = size * 2.9;
  return <>
    {sfx ? <><Sfx name="roll" t={t} dur={T2 - t} gain={0.4} /><Sfx name="thump" t={T2} gain={0.6} /></> : null}
    {day ? <TypeLabel text={day} t={t - 0.45} cps={22} size={size * 0.18} bar={false} color={color} x={x} y={y - size * 0.95} center /> : null}
    {op > 0 ? <div style={{ position: "absolute", left: x - wy / 2, width: wy, top: y - size * 0.62, textAlign: "center", fontFamily: T.font.serif, fontWeight: 700, fontSize: size, lineHeight: 1.1, color, opacity: op, textShadow: "0 6px 30px rgba(0,0,0,0.6)" }}>
      <Roll from={from} to={to} t={t} t2={T2} /><span style={{ color: T.color.red, opacity: dot }}>.</span>
    </div> : null}
    <div style={{ position: "absolute", top: y + size * 0.62, left: x - size * 1.45 - size * 1.4 * rule, width: size * 1.4 * rule, height: 2, background: "rgba(239,230,210,0.55)" }} />
    <div style={{ position: "absolute", top: y + size * 0.62, left: x + size * 1.45, width: size * 1.4 * rule, height: 2, background: "rgba(239,230,210,0.55)" }} />
  </>;
};

/** angka besar (korban / uang / jarak) di atas kartu kertas. (x,y) = pusat. */
export const BigNumber: React.FC<{ label?: string; from?: number; to: number; t: number; t2?: number; x: number; y: number; size?: number; prefix?: string; suffix?: string; note?: string; card?: boolean; fmt?: (v: number) => string; sfx?: boolean }> =
  ({ label, from = 0, to, t, t2, x, y, size = 170, prefix = "", suffix = "", note, card = true, fmt = fmtID, sfx = true }) => {
    const { f, fr, fps } = useSec(); const T2 = t2 ?? t + 1.0;
    const p = f < fr(t - 0.3) ? 0 : spring({ frame: f - fr(t - 0.3), fps, config: T.motion.drop });
    const w = Math.max(monoW((prefix + fmt(to) + suffix).length, size * 1.15), size * 4.2);
    const sound = sfx ? <><Sfx name="paper" t={t - 0.35} gain={0.35} /><Sfx name="roll" t={t} dur={T2 - t} gain={0.4} /><Sfx name="thump" t={T2} gain={0.6} /></> : null;
    if (p <= 0) return sound;
    return <>{sound}<div style={{ position: "absolute", left: x - w / 2, top: y - size * 1.05, width: w, padding: `${size * 0.25}px 0`, textAlign: "center", transform: `rotate(${-1.2 + (1 - p) * 6}deg) scale(${1 + 0.25 * (1 - p)})`, opacity: Math.min(1, p * 2.5), background: card ? T.color.card : "transparent", boxShadow: card ? "0 25px 60px rgba(0,0,0,0.6)" : undefined }}>
      {label ? <div style={{ fontFamily: T.font.mono, fontWeight: 700, fontSize: size * 0.2, letterSpacing: "0.2em", color: card ? T.color.inkSoft : T.color.title }}>{label}</div> : null}
      <div style={{ fontFamily: T.font.serif, fontWeight: 700, fontSize: size, lineHeight: 1.15, color: card ? T.color.ink : T.color.title, whiteSpace: "nowrap" }}>{prefix}<Roll from={from} to={to} t={t} t2={T2} fmt={fmt} />{suffix}<span style={{ color: T.color.red }}>.</span></div>
      {note ? <div style={{ fontFamily: T.font.mono, fontWeight: 700, fontSize: size * 0.17, color: T.color.red, letterSpacing: "0.1em" }}>{note}</div> : null}
    </div></>;
  };

/** kartu bab (ruang layar): layar meredup, tab berkas "BAB 02" diketik, judul serif besar, garis merah. Pakai bersama BurnFlash. */
export const ChapterCard: React.FC<{ n: number | string; title: string; t: number; dur?: number; sfx?: boolean }> = ({ n, title, t, dur = 2.4, sfx = true }) => {
  const { s, W, H, portrait } = useSec();
  const o = interpolate(s, [t, t + 0.25, t + dur - 0.3, t + dur], [0, 0.88, 0.88, 0], clamp);
  const rule = useProg(t + 0.5, 0.6);
  const ts = portrait ? W * 0.1 : H * 0.11; const tag = `BAB ${typeof n === "number" ? String(n).padStart(2, "0") : n}`;
  const out = interpolate(s, [t + dur - 0.3, t + dur], [1, 0], clamp);
  const sound = sfx ? <Sfx name="thump" t={t + 0.45} gain={0.45} /> : null;
  if (o <= 0) return sound;
  return <>{sound}<AbsoluteFill style={{ background: `rgba(8,6,4,${o})`, alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
    <div style={{ position: "relative", width: W * 0.86, opacity: out, textAlign: "center" }}>
      <TypeLabel text={tag} t={t + 0.15} cps={16} size={ts * 0.3} variant="red" x={W * 0.43} y={-ts * 0.75} center />
      <div style={{ fontFamily: T.font.serif, fontWeight: 700, fontSize: ts, lineHeight: 1.12, color: T.color.title, opacity: interpolate(s, [t + 0.35, t + 0.7], [0, 1], clamp), transform: `translateY(${interpolate(s, [t + 0.35, t + 0.8], [20, 0], { ...clamp, easing: ease })}px)`, textShadow: "0 8px 30px rgba(0,0,0,0.7)" }}>{title}</div>
      <div style={{ margin: `${ts * 0.3}px auto 0`, width: W * 0.5 * rule, height: 4, background: T.color.red }} />
    </div>
  </AbsoluteFill></>;
};

/** catatan sumber kecil (ruang layar) - kejujuran: tampilkan asal angka / klaim */
export const SourceTag: React.FC<{ text: string; t: number; dur?: number }> = ({ text, t, dur = 4 }) => {
  const { s, W, H, portrait } = useSec(); const o = interpolate(s, [t, t + 0.3, t + dur - 0.3, t + dur], [0, 0.85, 0.85, 0], clamp); if (o <= 0) return null;
  const size = portrait ? W * 0.022 : H * 0.022;
  return <div style={{ position: "absolute", left: portrait ? W * 0.07 : W * 0.04, top: portrait ? H * 0.115 : H * 0.9, fontFamily: T.font.mono, fontWeight: 700, fontSize: size, color: "rgba(239,230,210,0.85)", background: "rgba(10,8,6,0.6)", padding: `${size * 0.25}px ${size * 0.5}px`, opacity: o, letterSpacing: "0.05em" }}>SUMBER: {text}</div>;
};

// ---------------- caption per kata ----------------
type Page = { s: number; e: number; words: Word[] };
const buildPages = (words: Word[], maxW: number, maxChars: number): Page[] => {
  const pages: Page[] = []; let cur: Word[] = [];
  const flush = () => { if (cur.length) pages.push({ s: cur[0].s, e: cur[cur.length - 1].e, words: cur }); cur = []; };
  words.forEach((w, i) => {
    const prev = words[i - 1];
    const chars = cur.reduce((a, x) => a + x.w.length + 1, 0) + w.w.length;
    if (cur.length && (cur.length >= maxW || chars > maxChars || (prev && w.s - prev.e > 0.35) || /[.!?;:]$/.test(prev?.w ?? ""))) flush();
    cur.push(w);
  });
  flush();
  return pages;
};
/** caption sinkron VO gaya pita mesin tik: kata muncul saat diucapkan, kata aktif di pita merah.
 *  hide = rentang detik tanpa caption (mis. saat ChapterCard). y = posisi vertikal (0..1 tinggi layar). */
export const Captions: React.FC<{ hide?: [number, number][]; y?: number; size?: number; maxWords?: number }> = ({ hide = [], y, size, maxWords }) => {
  const { s, W, H, portrait } = useSec();
  const pages = React.useMemo(() => buildPages(WORDS, maxWords ?? (portrait ? 4 : 7), portrait ? 26 : 48), [portrait, maxWords]);
  if (!P.captions || !WORDS.length) return null;
  if (hide.some(([a, b]) => s >= a && s < b)) return null;
  const pg = pages.find((p, i) => s >= p.s - 0.05 && s < (pages[i + 1]?.s ?? p.e + 0.6) - 0.05 && s < p.e + 0.9);
  if (!pg) return null;
  const fs = size ?? (portrait ? W * 0.058 : H * 0.05);
  const top = (y ?? (portrait ? 0.72 : 0.83)) * H;
  return <div style={{ position: "absolute", left: W * 0.06, width: W * 0.88, top, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: `${fs * 0.22}px ${fs * 0.18}px`, pointerEvents: "none" }}>
    {pg.words.map((w, i) => {
      if (s < w.s - 0.02) return null;
      const active = s >= w.s - 0.02 && s < Math.max(w.e, w.s + 0.18);
      const pop = interpolate(s, [w.s - 0.02, w.s + 0.08], [0.85, 1], clamp);
      return <span key={i} style={{ fontFamily: T.font.mono, fontWeight: 700, fontSize: fs, lineHeight: 1.12, letterSpacing: "0.02em", textTransform: "uppercase", color: active ? "#fbf3e2" : T.color.tapeText, background: active ? T.color.red : "rgba(12,10,8,0.88)", padding: `${fs * 0.06}px ${fs * 0.22}px`, transform: `scale(${pop})`, boxShadow: "0 3px 10px rgba(0,0,0,0.5)" }}>{w.w.replace(/[,;]$/, "")}</span>;
    })}
  </div>;
};
