# KOMPONEN KIT (`src/kit`, impor: `import { ... } from "../kit";`)

Semua waktu dalam **detik**. Koordinat benda = **px dunia** (di dalam `<World>`). Komponen membunyikan SFX-nya sendiri (`sfx={false}` untuk membisukan). Volume SFX global = `sfxGain` di `src/project.json` (default 0.35, sudah diredam supaya tidak menutupi VO).

## Waktu dari ucapan (`words.ts`)
- `at("frasa", {n?, after?, offset?})` → detik mulai frasa (kemunculan ke-n / setelah detik tertentu). Melempar error bila tidak ditemukan: perbaiki frasanya, jangan ganti angka tebakan.
- `end("frasa")` → detik selesai frasa. `WORDS`, `WORD_METHOD`, `wordsBetween(a,b)`.

## Dunia, kamera, lapisan (`core.tsx`)
- `camPath(shots, P.duration)` → jalur kamera. `Shot = {t, x, y, z?=1, r?, lead?=0.65, push?=0.05, pull?, roll?, via?: "glide"|"cut"|"whip", whoosh?}`. `t` = detik kamera **tiba**. Luncuran ease-in-out + tarik mundur otomatis + whoosh otomatis.
- `<World path overlay?>`: wadah dunia (blur gerak + goyang tangan halus). `overlay` = benda ruang layar yang ikut kamera (mis. `<Foreground>`).
- `<Desk w h kind="desk|wood|cork">`: permukaan meja menutupi dunia. `<Cork x y w h>`: area papan gabus berbingkai.
- `<Foreground items=[{x,y,kind:"pencil|clip|glasses|cup",rot,d=1.6,size}]>`: benda latar depan yang kabur dengan paralaks.
- `<Gate shakes={[t,...]}>`: bungkus World; goyang gerbang film + guncangan benturan.
- `<Lamp x? y? power?>` cahaya lampu hangat · `<FilmLayer vignette? grain?>` paling atas · `<BurnFlash t>` kilat bab (+SFX) · `<LightLeak t side>` · `<Shutter t>` · `<Fade t dur out?>`.
- `<Sfx name t gain? dur? loop? fade?/>`: SFX manual. Nama tersedia: type ding teletype paper paper2 newspaper mapopen folder tear pin shutter pen marker string stamp thump roll blip glow glass whoosh whoosh2 whip flash boom burst plane tank horn fire march projector clock.
- `useSec()` → `{f, s, fps, fr, W, H, portrait}` · `useProg(t,dur)` · `useCam()`.

## Kertas (`paper.tsx`)
- `<Print src? sil? aspect w x y rot? t keys? from? pin? tape? kb? caption?>`: cetakan foto. `src` = path di `public/` (hasil `prints.py`, mis. `prints/kapal.jpg`); tanpa src → `sil` (siluet). `kb=[1,1.07]` Ken Burns di dalam foto. `keys` untuk gerak lanjutan; pola menyingkir: `keys={aside({t,x,y,s:1,r}, tNext, dx)}`. Children = koordinat lokal cetakan (label, tanda pena).
- `Silhouette kind`: person · crowd · soldiers · ship · building · city · car · plane · landscape · factory · train · document (generik, sepia halftone).
- `<Polaroid src? sil? w x y rot t label?>` · `<IndexCard x y w t title lines?>` · `<Pin x y>` · `<Tape x y w rot>`.
- `<Doc x y w t head lines size? reveal? typeAt? cps?>`: dokumen ketik; `[[teks]]` = disensor; `reveal` = detik bar terkelupas; `typeAt` = mulai diketik.
- `<Telegram x y w t from? date? strips=[{text, at}]>`: pita teks ditempel satu per satu (gunakan "STOP").
- `<Newspaper x y w t name? date? headline=[baris] sub? photo? sil?>`: judul muncul baris demi baris; children = koordinat lokal (lingkaran pena di judul).
- `<Folder x y w h t open? tab? title?>`: map manila; sampul terbuka pada `open`, children tampak di dalam.
- `<Footage src aspect w x y t dur startFrom? sepia?>`: video arsip milik user di bingkai proyektor (bisu).
- `printBox(w,aspect)`, `pinAt(w,aspect,keys,s)` (titik pin untuk benang), `kf(keys,s,prop)`.

## Tanda (`marks.tsx`)
- `<Ink>`: kanvas SVG untuk tanda di dunia/di dalam cetakan. Di dalamnya:
  - `<PenPath d t dur width?>` + `wobblyEllipse(cx,cy,rx,ry,seed)`, `wobblyLine(x1,y1,x2,y2)`, `crossPath(cx,cy,r)`.
  - `<Arrow a c b t dur width?>` (panah kuadratik berkepala) · `<StringLine a b t dur? sag?>` (benang merah).
- `<Stamp text t x y rot? size? sub?>`: tambahkan `t` ke `Gate shakes`. Taruh di kertas, jangan menutupi kata yang divonis.
- `<Highlighter x y w h t>` · `<Redact x y w h t mode="on|off">` · `<EvidenceMarker n x y t>`.
- `<Loupe src|render imgW imgH u v x y r? zoom? t out?>`: kaca pembesar ke titik (u,v) gambar.

## Tipografi (`type.tsx`)
- `<TypeLabel text t cps? size? x y variant="tape|red|plain" center? ding?>` · `<IdTags lines=[{text,t,red?}]>` (tumpukan di kiri atas cetakan).
- `<DateCard day? from to t t2? x y size?>` (tahun bergulir + dentum) · `<BigNumber label? from? to t t2? x y prefix? suffix? note? fmt?>` (format id-ID).
- `<ChapterCard n title t dur?>` (ruang layar) · `<SourceTag text t dur?>` (sumber klaim) · `<Captions hide=[[a,b]] y? size? maxWords?>` (caption per kata; aktif bila `captions: true`).
- `Roll`, `fmtID`, `monoW(n,size)`.

## Peta (`map.tsx`)
- `MapData` dari `tools/map.py`; `mapXY(map,lon,lat)` → px plate; `mapWorld(map,{x,y,s},lon,lat)` → px dunia (untuk Shot kamera).
- `<MapBase map x y s t? land? labels? svg={...}>`: lembar peta tua di meja (SFX buka peta bila `t`). Di `svg` (px plate):
  `<CountryFocus d={map.shapes["Nama"]} t rgb={NATION.aggressor} id>` · `<MapText x y text size t?>` · `<PulseMarker x y t label?>` · `<RouteLine id pts=[[x,y],...] t dur>` ·
  `<TankIcon a c b t t2>` · `<PlaneIcon a b t t2>` · `<ShipIcon x y t to? t2?>` · `<BurstIcon x y t big?>` · `<MissileIcon a b t t2>` · `<FireIcon x y t>` · `<TroopsIcon a b t t2>`.

## Kerangka Video.tsx
```tsx
const SHOTS: Shot[] = [{ t: 0, x: 540, y: 960 }, { t: at("Surabaya"), x: 1900, y: 1000 }, ...];
export const Video: React.FC = () => {
  const path = camPath(SHOTS, P.duration);
  return <AbsoluteFill style={{ background: T.color.desk }}>
    {P.voice ? <Audio src={staticFile(P.voice)} /> : null}
    {P.music ? <Audio src={staticFile(P.music)} /> : null}
    <Gate shakes={[at("DITUTUP")]}>
      <World path={path} overlay={<Foreground items={[...]} />}>
        <Desk w={6000} h={6000} kind="desk" />
        {/* benda-benda di posisi dunia tetap */}
      </World>
    </Gate>
    <Lamp /><ChapterCard .../><BurnFlash .../><Captions hide={[...]} /><FilmLayer />
  </AbsoluteFill>;
};
```
