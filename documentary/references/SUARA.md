# DEPARTEMEN SUARA (wajib di setiap video ber-VO)

Lima peran, dikerjakan berurutan oleh sesi yang sama. Tidak ada yang dilewati.

1. **Sutradara suara**: pecah VO menjadi fase cerita: hook → latar → eskalasi → twist/pengungkapan → akibat → penutup. Tentukan mood tiap fase dan momen yang layak diberi hentakan, riser, atau keheningan sengaja (0.3–0.8 dt sebelum fakta besar).
2. **Penata musik**: musik **orisinal** dari `tools/score.py` (disintesis, tanpa sampel pihak ketiga), atau musik milik user yang jelas haknya (salin ke `public/audio/`, set `music` di project.json, lalu lewati score.py). Jangan pernah mengambil musik dari video referensi.
3. **Foley & SFX**: suara menempel pada aksi yang **terlihat**, sudah otomatis di komponen kit. Hindari menambah SFX acak; 1 suara kertas per stasiun + stempel + ketikan biasanya cukup. Ikon perang memakai suaranya sendiri (tank, pesawat, ledakan).
4. **Mixing**: VO paling keras. Musik ±13 dB di bawah VO lalu diredam −8 dB saat bicara (otomatis di score.py). SFX global `sfxGain` 0.35 (SFX kode harus diredam ±8 dB supaya tidak menutupi VO). Render menormalkan campuran akhir ke −14 LUFS, true peak ≤ −1.5 dBTP.
5. **QA audio**: `python tools/qc.py video <mp4>` membaca loudness, true peak, dan celah sunyi > 0.4 dt. Celah yang bukan bagian `silence` di plan harus diperbaiki. Kamu tidak bisa mendengar: catat itu di catatan produksi, lalu undang user mengoreksi.

## `src/audio-plan.json`
```json
{ "seed": 7, "key": "D",
  "sections": [
    {"start": 0,    "end": 9.5,  "mood": "mystery",       "energy": 0.4},
    {"start": 9.5,  "end": 20.0, "mood": "investigative", "energy": 0.55},
    {"start": 20.0, "end": 20.8, "mood": "silence",       "energy": 0},
    {"start": 20.8, "end": 31.0, "mood": "revelation",    "energy": 0.7},
    {"start": 31.0, "end": 39.3, "mood": "hopeful",       "energy": 0.45}
  ],
  "hits": [ {"time": 20.0, "type": "riser", "duration": 1.6}, {"time": 20.8, "type": "boom"}, {"time": 27.1, "type": "drop"} ] }
```
- Batas bagian diambil dari `at()`/words.json (awal kalimat), bukan tebakan. Bagian harus menutup seluruh durasi tanpa lubang.
- Mood: `mystery` (misteri, piano jarang) · `tension` (tegang, denyut bII) · `investigative` (penyelidikan, jam berdetak + arpeggio) · `somber` (duka, string pelan) · `war` (perang, drum rendah tiap ketuk) · `revelation` (pengungkapan, string naik) · `hopeful` (harapan, mayor) · `nostalgia` (hangat, era 70–90an) · `neutral` · `silence`.
- `energy` 0–1 mengatur kepadatan piano, drum, dan string. `key` mengganti nada dasar (variasi antar video: D, E, C, A, G…).
- `hits`: `boom` (dentum besar untuk vonis/ledakan), `riser` (naik menuju momen; `time` = puncak), `drop` (musik jatuh sejenak untuk kalimat kunci).
- Lalu: `python tools/score.py` (opsi `--level -16` lebih pelan, `-10` lebih keras, `--no-duck`).

## Pemetaan SFX otomatis
Print/Doc/IndexCard → paper/paper2 · Polaroid → shutter · Newspaper → newspaper · Folder → paper2 + folder (buka) · TypeLabel/Doc ketik → type (+ding) · Telegram → teletype · PenPath → pen · Arrow/Highlighter/RouteLine → marker · StringLine → string · Stamp → stamp · EvidenceMarker → pin · Redact off / reveal → tear · Loupe → glass · DateCard/BigNumber → roll + thump · ChapterCard → thump · BurnFlash → flash · luncuran kamera → whoosh/whoosh2/whip · MapBase(t) → mapopen · CountryFocus → glow · PulseMarker → blip · Tank → tank · Plane → plane · Ship → horn · Burst → burst / boom (big) · Fire → fire · Troops → march.
Suasana opsional: `<Sfx name="projector" t={0} dur={P.duration} loop gain={0.25} />` atau `clock` saat bagian investigasi.
