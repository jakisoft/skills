# GAYA: ARSIP NOIR (terkunci)

Tiga hal yang harus terasa sama di setiap video:
1. **Satu dunia per bab.** Semua benda tergeletak di meja pada posisi dunia tetap; kamera **meluncur** (tarik mundur di tengah, roll 1–2°, blur gerak) dan tidak memotong. Cetakan lama mengecil dan menyingkir ±1 dt sebelum cetakan baru mendarat.
2. **Taktil arsip.** Cetakan berbingkai + pin + bayangan, label mesin tik di pita hitam, pena merah, benang, stempel, kertas bertekstur, grain film, lampu meja hangat.
3. **Peta hidup.** Batas wilayah sesuai tahunnya; negara yang disebut menyala dengan warna bangsa; panah, rute, dan ikon kartun yang memeragakan kejadian.

## Palet & huruf
- Meja: arang `#15120f` (desk), kayu gelap (wood), papan gabus (cork). Kertas krem `#e6dcc6`/`#f1e9d6`, tinta `#1d1914`.
- **Satu aksen: merah `#b8262b`** untuk pena, benang, panah, stempel, titik, dan kata aktif caption. Kuning hanya untuk stabilo & penanda bukti forensik.
- Peta (NATION): agresor `168,44,40` · bertahan `58,108,168` · sekutu `64,138,84` · netral `196,160,70`. Hanya bangsa yang sedang dibahas yang diwarnai.
- Huruf: Courier Prime bold (label, caption, dokumen), Libre Baskerville bold (tahun, judul bab, angka), Playfair Display 900 (kop & judul koran). Tidak ada font lain.
- Larangan: neon, gradien modern, emoji, transisi "glitch", slideshow foto layar penuh tanpa perlakuan cetakan, tokoh kartun manusia (ikon = kendaraan/benda/helm saja), wajah orang nyata buatan AI, gore.

## Angka gerak
- Cetakan jatuh: spring `{damping 15, stiffness 140, mass .9}`, skala 1.28 → 1, putaran menetap, bayangan mengencang.
- Luncuran kamera 0.5–0.9 dt ease-in-out; tarik mundur otomatis sesuai jarak (6–42%); whip 0.35 dt; dorongan pelan 5% selama diam.
- Pena elips 0.5 dt · coret 0.3 dt · benang 0.45 dt · stempel spring `{14,420,.5}` + guncang 0.45 dt (masukkan t ke `Gate shakes`) · tahun bergulir 0.7–0.9 dt · ketik 18–24 karakter/dt.
- Tempo: peristiwa visual baru tiap 1.5–3 dt; gerak kamera tiap 4–8 dt; peta minimal sekali per menit bila geografi penting; bab 30–120 dt.

## Tata letak dunia
- **9:16 (1080×1920)**: satu "stasiun" kira-kira 1080×1920 dunia pada z=1. Isi penting antara y layar 180 dan 1350 (caption di ±0.72 H). Cetakan lebar 780–900, koran 860–940, Doc 560–700, Polaroid 340–420. Susun stasiun **vertikal dan diagonal** (luncuran turun/menyamping terasa seperti menjelajah meja).
- **16:9 (1920×1080)**: stasiun ±1920×1080; cetakan 900–1100; tumpukan label di kiri atas cetakan; peta lebar.
- Jarak antar-stasiun 1200–2600 px dunia supaya luncuran terasa sebagai perjalanan. Lembar peta ≥ 600 px dari benda lain.
- Kamera tiba **saat kata pemicu**; benda stasiun berikutnya mendarat 0.1–0.4 dt **setelah** kamera tiba atau tepat saat kata (jangan sebelum kamera terlihat ke sana tanpa alasan).
- Pergantian bab: `ChapterCard` + `BurnFlash` pada t, dan bidikan berikutnya `via: "cut"` di tengah kartu (layar tertutup) atau luncuran panjang menyeberangi meja.

## Bank komposisi (rotasi; jangan sama dua kali berturut-turut)
1 Kartu tanggal di meja kosong · 2 Satu cetakan pahlawan + tumpukan label · 3 Dua cetakan berdampingan (bandingkan) · 4 Cetakan menyingkir, cetakan baru mendarat (urutan) · 5 Peta lebar → dorong ke wilayah menyala · 6 Peta + panah + ikon (gerakan/pertempuran) · 7 Papan bukti: cetakan/polaroid + benang ke kartu pusat · 8 Papan disematkan di peta (orang ↔ tempat) · 9 Telegram / dokumen dengan garis bawah merah (kutipan) · 10 Angka besar bergulir (korban/uang) · 11 Garis waktu: cetakan kecil berurutan di sepanjang benang · 12 Stempel vonis · 13 Peta rute (pelarian/perjalanan) dengan titik bergerak · 14 Kaca pembesar di detail cetakan (detail tersembunyi) · 15 Coretan "BUKAN X. TAPI Y." · 16 Koran: judul baris demi baris + lingkaran pena · 17 Map berkas manila terbuka menampakkan isi · 18 Dokumen bersensor yang terkelupas (rahasia terungkap) · 19 Penanda bukti kuning bernomor di atas foto TKP · 20 Cuplikan film arsip (video user) di bingkai proyektor.

## Resep per jenis cerita
- **Kriminal / kasus**: Folder "BERKAS NO. …" terbuka → polaroid korban/tersangka (siluet) + label pita → papan bukti dengan benang → peta kota + RouteLine pelarian + PulseMarker → Doc bersensor yang terkelupas → penanda bukti → stempel DITUTUP / BELUM TERPECAHKAN / BERSALAH.
- **Asal-usul perang**: DateCard → cetakan pemicu (label nama/peran/tanggal) → lingkaran pena di detail → menyingkir → cetakan reaksi → luncur ke peta tahun itu: agresor menyala, panah + tank/pesawat, bertahan menyala, ledakan di kota → tarik mundur: potret pemimpin disematkan di tepi peta, benang ke ibu kota → stempel PERANG.
- **Kolonial / Hindia Belanda / Nusantara**: peta 1880/1900/1914/1930 (`nusantara-1930.json` bawaan) → wilayah kolonial netral/agresor → kota peristiwa PulseMarker → telegram & koran berbahasa zaman itu → kartu tanggal.
- **Bencana / insiden**: BigNumber korban bergulir → peta PulseMarker + FireIcon/Burst → urutan cetakan di benang waktu (grammar 11) → coretan mitos (15).
- **Era 70–90an / Orde Baru / tokoh modern**: foto `--color` (warna pudar), label tanggal persis, peta basemap 1960/1994/2000, koran berwarna kertas lebih terang.
- **Misteri / tak terpecahkan**: kaca pembesar, dokumen bersensor, sinyal terakhir di peta, stempel BELUM TERPECAHKAN, akhiri dengan pertanyaan.
- **Mata-mata / kudeta**: telegram bersandi, Doc RAHASIA, papan tokoh dengan benang, peta rute rahasia putus-putus, stempel TOP SECRET → DIBUKA.

## Anti-template
Per video ubah: seed meja (`textures.py --seed`), jenis meja (desk/wood/cork), tata letak dunia, jalur kamera, wilayah & era peta, set ikon, urutan mekanik. Catat di `documentary-ledger.md`:
`video | bab/ketukan | grammar# | mekanik khas | entrance/transisi | lingkungan (seed, peta) | jalur kamera`.
