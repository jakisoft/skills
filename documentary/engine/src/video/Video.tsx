// DEMO / TEMPLATE - "Kapal yang Hilang" (fiktif, 24 detik, 9:16). Menguji seluruh kit.
// Untuk video sungguhan: GANTI isi file ini (jangan rentangkan demo). Pola yang dipertahankan:
//   1) letakkan semua benda di koordinat dunia tetap  2) daftar SHOTS kamera menempel ke kata (at("..."))
//   3) Audio VO + musik di atas  4) Lamp, ChapterCard, Captions, BurnFlash, FilmLayer di ruang layar.
import React from "react";
import { AbsoluteFill, Audio, staticFile } from "remotion";
import P from "../project.json";
import {
  BigNumber, BurnFlash, camPath, Captions, ChapterCard, Cork, CountryFocus, DateCard, Desk, Doc, Fade, FilmLayer, Foreground, Gate, IdTags, Ink, Lamp,
  Loupe, MapBase, MapData, mapWorld, mapXY, MapText, NATION, Newspaper, PenPath, Pin, Polaroid, Print, PulseMarker, RouteLine, ShipIcon, Shot, Silhouette, SourceTag,
  Stamp, StringLine, T, TypeLabel, wobblyEllipse, World,
} from "../kit";
import MAPJSON from "../maps/nusantara-1930.json";

const MAP = MAPJSON as unknown as MapData;
const MAT = { x: 2900, y: 700, s: 0.72 }; // lembar peta di dunia
const SBY = mapXY(MAP, 112.75, -7.25), MKS = mapXY(MAP, 119.42, -5.14), LAST = mapXY(MAP, 116.2, -6.1);
const CAM_MAP = mapWorld(MAP, MAT, 115.6, -5.6);

// ---------- kamera: tiba di tiap tempat pada detik kata pemicunya ----------
const SHOTS: Shot[] = [
  { t: 0, x: 540, y: 960, z: 1 },
  { t: 3.8, x: 1900, y: 1010, z: 1.0 },
  { t: 8.9, x: 1860, y: 2560, z: 1.0 },
  { t: 15.3, x: CAM_MAP[0], y: CAM_MAP[1], z: 1.15, via: "cut" }, // pindah saat kartu bab menutup layar
  { t: 19.4, x: 1450, y: 4380, z: 0.86 },
];
const SHAKES = [7.6, 22.6];

export const Video: React.FC = () => {
  const path = camPath(SHOTS, P.duration);
  const board = [{ x: 1180, y: 3930, r: -4, l: "NAKHODA" }, { x: 1730, y: 3970, r: 5, l: "SAKSI" }, { x: 1450, y: 4520, r: -2, l: "PEMILIK" }];
  const pin = (b: { x: number; y: number }): [number, number] => [b.x, b.y - 236];
  return <AbsoluteFill style={{ background: T.color.desk }}>
    {P.voice ? <Audio src={staticFile(P.voice)} /> : null}
    {P.music ? <Audio src={staticFile(P.music)} /> : null}
    <Gate shakes={SHAKES}>
      <World path={path} overlay={<Foreground items={[{ x: 1320, y: 1750, kind: "pencil", rot: 28, d: 1.6 }, { x: 2480, y: 3350, kind: "glasses", rot: -12, d: 1.8, size: 520 }]} />}>
        <Desk w={5400} h={5600} kind="wood" />
        {/* A - kartu tanggal */}
        <DateCard day="12 MARET" from={1900} to={1928} t={0.1} t2={1.0} x={540} y={960} size={210} />
        {/* B - koran + lingkaran pena + stempel */}
        <Newspaper x={1900} y={1010} w={900} t={3.5} name="HARIAN NUSANTARA" date="SURABAYA, 14 MARET 1928" headline={["Kapal Uap", "Lenyap di", "Laut Jawa"]} sub="Tidak ada sinyal sejak Selasa malam" sil="ship">
          <Ink><PenPath d={wobblyEllipse(450, 330, 430, 82, 2)} t={6.0} dur={0.55} /></Ink>
        </Newspaper>
        <Stamp text="BELUM TERPECAHKAN" t={7.6} x={1900} y={1500} size={56} rot={-7} />
        {/* C - cetakan foto kapal + label + kaca pembesar */}
        <Print sil="ship" aspect={1.45} w={880} x={1860} y={2520} rot={-2} t={8.6} caption="ARSIP PELABUHAN, 1927">
          <IdTags lines={[{ text: "KM SRI BAHARI", t: 9.4 }, { text: "BERANGKAT 12.03.1928", t: 9.9 }, { text: "TUJUAN: MAKASSAR", t: 10.6, red: true }]} />
        </Print>
        <Loupe render={<Silhouette kind="ship" w={880} h={607} seed={1860} />} imgW={880} imgH={607} u={0.55} v={0.5} x={2140} y={2700} r={175} zoom={2.6} t={11.7} />
        <Doc x={1640} y={3230} w={600} rot={3} t={10.2} head="MANIFES" lines={["PENUMPANG : 312", "MUATAN    : [[GULA]]", "NAKHODA   : [[J. TANUWIJAYA]]"]} size={26} reveal={12.4} />
        {/* D - peta 1930: wilayah menyala, rute, sinyal terakhir */}
        <MapBase map={MAP} x={MAT.x} y={MAT.y} s={MAT.s} t={13.0} svg={<>
          <CountryFocus d={MAP.shapes["Dutch East Indies"]} t={15.7} rgb={NATION.neutral} id="dei" />
          <MapText x={1269} y={1200} text="HINDIA BELANDA" size={54} t={15.9} />
          <PulseMarker x={SBY[0]} y={SBY[1]} t={16.2} label="SURABAYA" size={44} />
          <PulseMarker x={MKS[0]} y={MKS[1]} t={16.5} label="MAKASSAR" size={44} />
          <RouteLine id="r1" pts={[SBY, [SBY[0] + 90, SBY[1] - 60], LAST]} t={16.9} dur={1.5} />
          <ShipIcon x={SBY[0] + 40} y={SBY[1] - 30} to={[LAST[0], LAST[1] - 20]} t={16.9} t2={18.4} size={90} />
          <PulseMarker x={LAST[0]} y={LAST[1]} t={18.5} label="SINYAL TERAKHIR" size={40} />
        </>} />
        {/* E - papan bukti: polaroid + benang merah + angka besar + vonis */}
        <Cork x={820} y={3550} w={1260} h={1720} />
        {board.map((b, i) => <Polaroid key={i} sil="person" w={360} x={b.x} y={b.y} rot={b.r} t={19.7 + i * 0.35} label={b.l} />)}
        {board.map((b, i) => <Pin key={`p${i}`} x={pin(b)[0]} y={pin(b)[1]} />)}
        <Ink>
          <StringLine a={pin(board[0])} b={pin(board[1])} t={20.9} />
          <StringLine a={pin(board[1])} b={pin(board[2])} t={21.3} sag={40} />
        </Ink>
        <BigNumber label="PENUMPANG HILANG" to={312} t={21.4} t2={22.2} x={1450} y={5080} size={120} />
        <Stamp text="KASUS DITUTUP" sub="1929" t={22.6} x={1450} y={4250} size={86} rot={-10} />
        <TypeLabel text="TANPA JAWABAN" t={22.9} size={30} x={1450} y={4420} center variant="red" />
      </World>
    </Gate>
    <Lamp />
    <ChapterCard n={2} title="Jejak Terakhir" t={13.3} dur={2.3} />
    <BurnFlash t={13.3} />
    <SourceTag text="DEMO - DATA FIKTIF" t={15.8} dur={3} />
    <Captions hide={[[13.3, 15.6]]} />
    <Fade t={23.2} dur={0.8} out />
    <FilmLayer />
  </AbsoluteFill>;
};
