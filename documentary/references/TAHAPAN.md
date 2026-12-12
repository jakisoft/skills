# MODE B: dari topik sampai build (gerbang tahap)

**Satu tahap per giliran, tampilkan hasilnya, lalu BERHENTI.** Lanjut hanya bila user menjawab lanjut / ok / gas / nomor pilihan. Kalau user minta perubahan, ulangi tahap yang sama. Akhiri tiap pesan tahap dengan satu baris:
`👉 Berikutnya: <apa> (balas "lanjut" atau sebutkan perubahan)`
Simpan hasil tiap tahap di `<folder kerja>/<slug>/notes/` (`STATUS.md` berisi tahap sekarang) supaya bisa dilanjutkan di chat baru.

| # | Tahap | User memberi | Kamu menyerahkan, lalu BERHENTI |
|---|---|---|---|
| 1 | Topik | niche (opsional) | 10 ide bernomor |
| 2 | Riset | nomor / topik sendiri | ringkasan + linimasa + tokoh + angka bersumber + yang diperdebatkan + sumber |
| 3 | Durasi & format | – | menu durasi + format + perkiraan waktu render |
| 4 | Naskah | pilihan durasi | naskah narasi + `naskah_ucap.txt` + petunjuk rekaman |
| 5 | Daftar aset | "lanjut" | A dibuat Claude / B unduh (kueri) / C AI (prompt suasana) / D VO |
| 6 | Kumpulkan bahan | VO + gambar (bertahap) | checklist ✅ diterima / ❌ kurang. Jangan build. |
| 7 | Build | kata **mulai** | MP4 jadi (§2 SKILL.md), satu baris kabar per tonggak |
| 8 | Revisi | menit:detik + perubahan | MP4 versi baru, update ledger |

## 1 Topik
Niche: kisah nyata seperti berkas kasus, yaitu kriminal, insiden & bencana, Hindia Belanda/kolonial, era 1950–1990an Indonesia, asal-usul perang, mata-mata, perampokan, pembunuhan politik, kudeta, misteri. Beri **10** ide campuran era & wilayah (minimal 3 Nusantara, 2 kriminal, 2 asal-usul perang). Format per baris:
`N. Judul (pertanyaan hook) | era | kenapa memikat | ramah peta? ya/tidak`
Rumus judul: "Hari Ketika …", "Bagaimana [peristiwa kecil] Memicu [perang besar]", "[Kasus] yang Tak Pernah Terpecahkan", "Kenapa [kekuasaan] Sebenarnya [jatuh/pergi]". Cek `documentary-ledger.md` agar tidak mengulang.

## 2 Riset
4–8 pencarian web (topik + linimasa, penyebab, biografi tokoh, korban/angka, peta, kontroversi). Utamakan ensiklopedia, museum, arsip, universitas, media besar (Kompas, Tempo, BBC, Britannica, ANRI, Delpher, KITLV). Tulis `riset.md`: ringkasan 6–12 baris; **linimasa** (tanggal | peristiwa | tempat lon/lat); tokoh (nama, peran, pihak); tempat (kandidat peta); **angka + sumbernya**; **fakta yang diperdebatkan** (tulis kedua versi); daftar sumber (tautan). Tanpa web: katakan terus terang dan tandai semua fakta "verifikasi".

## 3 Durasi & format
Narasi ±140 kata/menit (bahasa Indonesia). Menu:
`1) 45 dt (~105 kata)  2) 1 mnt (~140)  3) 2 mnt (~280)  4) 3 mnt (~420)  5) 5 mnt (~700)  6) 8 mnt (~1120)  7) 10 mnt (~1400)  8) 15 mnt (~2100)`
≤ 3 mnt → 9:16 (Shorts/Reels/TikTok); lebih → 16:9 (YouTube); user boleh memilih lain. Perkiraan render: ±7× durasi video untuk hasil final di PC ini (1 menit video ≈ 7 menit).

## 4 Naskah (`naskah.md` + `naskah_ucap.txt`)
- Cold open ≤ 10 dt: masuk ke momen paling dramatis, lalu "Tapi untuk memahami kenapa, kita harus mundur ke …".
- Kalimat 6–16 kata, satu ide per kalimat, kata benda konkret (tanggal, tempat, nama, angka), yang nantinya menjadi label, peta, dan angka besar.
- Tiap 20–30 dt ada "kata pengait visual": tanggal → kartu tanggal, tempat → peta, orang → cetakan, angka → angka besar, dokumen → telegram/koran, vonis → stempel.
- Judul bab `## Bab 2 - Pemicu` tiap 60–120 dt (tidak dibacakan).
- Netral & faktual, kedua sisi untuk fakta yang diperdebatkan, tanpa gore, hormat pada korban. Penutup menjawab pertanyaan pembuka + satu kalimat yang membekas. Tanpa "like & subscribe" kecuali diminta. Jumlah kata ±5% dari target.
- `naskah_ucap.txt`: kata yang sama dengan angka ditulis sesuai ucapan ("1928" → "seribu sembilan ratus dua puluh delapan", "Rp5 juta" → "lima juta rupiah").
- Petunjuk VO: baca **persis** naskah ucap (TTS apa pun atau suara sendiri), nada narator dokumenter tenang dan serius, tempo normal, **tanpa musik**, ekspor mp3/wav, satu file (kalau dipecah: `vo_01`, `vo_02` berurutan).

## 5 Daftar aset (`aset.md`)
Pecah naskah jadi ketukan (`mm:ss perkiraan | kata | visual | sumber A/B/C`).
- **A. Dibuat Claude (user tidak perlu apa-apa):** peta tahun itu, sorotan negara, panah, rute, ikon, kartu tanggal, label, pena, benang, stempel, koran, telegram, dokumen, map berkas, siluet pengganti foto, meja, grain, semua SFX & musik.
- **B. Diunduh (foto arsip nyata)**: per item `nama_file` | apa | **kueri pencarian dalam blok kode** | tempat (Wikimedia Commons, KITLV/Leiden Digital Collections, Nationaal Archief, Delpher, ANRI, Library of Congress) | min. 1000 px, tanpa watermark. Claude juga bisa mencarinya sendiri di Commons (`tools/wiki.mjs`) bila user setuju.
- **C. AI (hanya suasana, bukan orang/peristiwa nyata)**: prompt dalam blok kode, mis. *"Authentic 1930s black-and-white press photograph of an empty colonial harbour at dawn, grainy film, soft focus, light scratches, documentary realism, natural light, no text, no watermark, 3:2"*. Varian era: 1940-an newsreel still / 1970-an Kodachrome pudar / 1980-an foto pers 35mm / 1990-an foto berita era VHS.
- **D. VO**: ulangi petunjuk tahap 4.
Beban user kecil: ±1 gambar per 15–25 dt video. Sebutkan total dan aturan nama zip.

## 6 Kumpulkan bahan
Minta semua gambar dalam **satu zip** (nama sesuai daftar) + VO. Setiap kiriman: ekstrak ke `<slug>/input/`, cek nama/ukuran (peringatan < 800 px), balas checklist ✅/❌. Terima pengganti atau "skip" (ketukan itu memakai siluet / dokumen). **Jangan build** sampai user menulis **mulai**; setelah itu langsung tahap 7 tanpa pertanyaan.
