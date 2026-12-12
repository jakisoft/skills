// DOCUMENTARY - design tokens (gaya "Arsip Noir"). Satu sumber warna, font dan angka gerak.
import "@fontsource/courier-prime/400.css";
import "@fontsource/courier-prime/700.css";
import "@fontsource/libre-baskerville/400.css";
import "@fontsource/libre-baskerville/700.css";
import "@fontsource/playfair-display/700.css";
import "@fontsource/playfair-display/900.css";

export const T = {
  color: {
    desk: "#15120f",
    paper: "#e6dcc6",
    paperEdge: "#f1e9d6",
    card: "#f4eee0",
    manila: "#cfae6e",
    ink: "#1d1914",
    inkSoft: "rgba(40,31,22,0.78)",
    tape: "#0e0c0a", // pita redaksi (label mesin tik)
    tapeText: "#efe6d2",
    red: "#b8262b", // SATU-SATUNYA aksen: pena, benang, panah, stempel, titik
    redSoft: "rgba(184,38,43,0.85)",
    title: "#efe6d2",
    lamp: "255,214,150", // cahaya lampu meja (rgb)
  },
  font: {
    mono: "'Courier Prime', 'Courier New', monospace",
    serif: "'Libre Baskerville', Georgia, serif",
    news: "'Playfair Display', 'Libre Baskerville', Georgia, serif",
  },
  shape: { printBorder: 0.045, pin: 9 },
  motion: {
    drop: { damping: 15, stiffness: 140, mass: 0.9 }, // cetakan jatuh ke meja
    pop: { damping: 9, stiffness: 220, mass: 0.6 }, // ikon peta
    stamp: { damping: 14, stiffness: 420, mass: 0.5 },
    snappy: { damping: 20, stiffness: 260, mass: 0.6 },
  },
};

/** warna bangsa di peta: agresor merah, bertahan biru, sekutu hijau, netral oker */
export const NATION = { aggressor: "168,44,40", defender: "58,108,168", ally: "64,138,84", neutral: "196,160,70" };
