# Prompt awal — MV lirik Typograph

Kata kunci: **Typograph** atau **Tipografi** (juga: Typhograph, MV lirik, lirik penuh, lyric video,
typography lyric video). Panggil terus: `/typograph-lirik-mv`.

Salin prompt di bawah dan tukar bahagian dalam [kurungan] sahaja:

```
Typograph — buat MV lirik penuh guna HyperFrames untuk YouTube.

Lagu: [tajuk lagu] — fail dalam Google Drive folder [nama folder / link].
Video rujukan gaya: [link atau nama video rujukan, kalau ada]

Lirik (kekalkan tepat seperti di bawah, jangan ubah ejaan atau tanda baca):
[Verse 1]
...
[Chorus]
...
[Bridge]
...

Format: 4K 3840x2160, 30fps (preview boleh 1920x1080).

Gaya:
- Dark cinematic, editor kod 3D condong: teks putih, aksen biru + warna syntax lain.
- Guna lagu asal dari mula sampai habis. Jangan ubah kelajuan, potong lagu atau tambah muzik lain.
- Setiap baris lirik ikut timestamp vokal. Kalau timing tak pasti, tandakan SEMAK untuk aku semak.
- Verse: fade/slide halus. Chorus: keyword dibesarkan, pergerakan ikut beat.
- 1–2 baris sahaja di skrin pada satu masa. Instrumental: tiada lirik, latar terus bergerak.
- Kamera sentiasa hidup: fokus pada setiap perkataan, latar bergerak, ada lighting. Jangan statik.
- Setiap chorus: lighting konsert gempak (beam, laser, kilat) + gegaran ikut muzik.
- Lighting keliling bingkai dari awal sampai habis lagu.

Aliran kerja:
1. Tunjuk contoh jadual timing dulu.
2. Lepas tu preview 15–20 saat (bahagian verse masuk chorus).
3. Jangan render final sebelum aku setuju.
4. Lepas aku setuju, render 4K 30fps dan hantar fail bawah 400 MB untuk aku muat turun.

Merge dan push ke main terus, jangan tanya kebenaran.
```

Nota:
- Tampal lirik dengan label bahagian ([Verse 1], [Chorus], [Bridge]) — label ini menentukan
  bahagian mana dapat lighting konsert.
- Buka sesi dengan repo ini supaya skill Typograph (`.claude/skills/typograph-lirik-mv/`) digunakan.
- 3 gaya tersimpan, pilih dengan satu perkataan (ganti "Typograph" di baris pertama dan bahagian "Gaya:"):
  **Tipografi** (editor kod gelap 3D + lampu konsert — gaya dalam prompt di atas),
  **Lukisan** (lukisan digital cerah masjid/taman + lirik serif emas, kamera statik, tanpa lampu —
  contoh La Takabbur), **Akuarel** (lukisan cat air + lirik tulisan tangan dakwat emas, kamera statik,
  tanpa lampu — contoh Permata Camar). Lukisan dan Akuarel guna ilustrasi AI (kredit ElevenLabs).
