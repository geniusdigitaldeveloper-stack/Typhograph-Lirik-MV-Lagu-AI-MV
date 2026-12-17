# PERMATA CAMAR NADI KEJAYAAN — MV lirik cat air + tulisan tangan emas

Lagu untuk Kompleks Anak Yatim Permata Camar, Kuantan, Pahang (permatacamar.org). Satu canvas
(`style: "painted"`) dengan identiti laman itu: maroon `#800000`, emas `#d4af37`, krim.
**Kamera statik**, **tanpa lampu** — pilihan pengguna.

- Babak cat air (`assets/scenes/`, dijana AI melalui ElevenLabs, 3840×2160): pantai subuh dengan burung
  camar dan masjid (intro, instrumental, outro), anak-anak mengaji bersama ustaz (Verse 1, Verse 2), ustaz
  berjalan bersama anak-anak di tepi laut (Pre-Chorus, Bridge), pengijazahan jubah maroon (Chorus, Final Chorus).
- **Semua watak lelaki** (kanak-kanak lelaki + ustaz) — Permata Camar menjaga anak yatim lelaki;
  tiada perempuan / bertudung dalam prompt ilustrasi.
- **Lirik ditulis tangan dengan dakwat emas** (Dancing Script) terus atas lukisan: setiap perkataan
  terbentuk kiri→kanan pada onset vokal, kilauan mata pena + serpihan emas mengikut hujung tulisan.
  Chorus: "PERMATA CAMAR" dan keyword lain dakwat maroon bertepi emas + pop. Daun emas dan burung camar.
- Intro/outro: logo → "PERMATA CAMAR" → "Nadi Kejayaan" → kaligrafi Jawi laman itu. Logo kecil di sudut.
  Instrumental 2:41–3:05: tagline "Mendidik dengan Kasih Sayang, Membentuk dengan Ilmu".

Aset jenama (`assets/brand/`) diambil dari permatacamar.org.

```bash
npm run build && npm run check
npx --yes hyperframes@0.10.23 render --start 57 --end 77 --quality looks -o renders/preview_permata-camar_57-77s.mp4
HYPERFRAMES_RENDER_DETACHED=1 npm run render:4k
```

Lagu tidak disimpan dalam repo: letak fail asal di `assets/song.mp3`.
