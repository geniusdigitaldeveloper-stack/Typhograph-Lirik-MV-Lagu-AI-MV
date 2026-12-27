# Typhograph Lirik MV — Lagu AI MV

MV lirik gaya **Typograph / Tipografi**: lirik ditaip ikut vokal ke dalam editor kod gelap yang
condong 3D (warna syntax, kursor, bar kaca bercahaya, pantulan, bokeh), dibina dengan
[HyperFrames](https://hyperframes.heygen.com).

- Skill Claude Code: [`.claude/skills/typograph-lirik-mv/`](.claude/skills/typograph-lirik-mv/SKILL.md)
  — sebut "Typograph" atau "Tipografi" untuk guna gaya ini.
- **Studio (laman web + API)**: [`studio/`](studio/README.md) — pilih gaya, masukkan lagu (tajuk + lirik + MP3 atau
  pautan Google Drive), semak preview, render. Ada API key + URL untuk agent AI.
- **Mula projek baru**: buka sesi baharu dengan repo ini dan taip "mula" — Claude tunjuk 3 pilihan gaya dan
  beri template prompt. Template: [`prompt-awal/`](prompt-awal/) (senarai: [`PROMPT-AWAL.md`](PROMPT-AWAL.md)).
- **3 gaya tersimpan** (kata kunci satu perkataan):
  1. **Tipografi** (Typograph) — editor kod gelap 3D, kamera hidup, lampu konsert setiap chorus.
  2. **Lukisan** (Lukisan Islamik) — ilustrasi lukisan digital cerah (masjid, serambi, taman) + lirik serif emas;
     kamera statik, tanpa lampu (`"preset": "lukisan-islamik"`, contoh `projects/la-takabbur`).
  3. **Akuarel** (Cat Air Emas) — lukisan cat air + lirik tulisan tangan dakwat emas; kamera statik, tanpa lampu
     (`"preset": "cat-air-emas"`, contoh `projects/permata-camar`).
- Projek: [`projects/kau-milik-hatiku/`](projects/kau-milik-hatiku/README.md),
  [`projects/berbunga-kembali/`](projects/berbunga-kembali/README.md) (pink + kelopak mawar),
  [`projects/anugerah-hati/`](projects/anugerah-hati/README.md) (editor kod klasik),
  [`projects/la-takabbur/`](projects/la-takabbur/README.md) (Lukisan Islamik, jangan mengumpat),
  [`projects/permata-camar/`](projects/permata-camar/README.md) (Cat Air Emas)
