# PERMATA CAMAR NADI KEJAYAAN — MV lirik pensel menulis

Lagu untuk Kompleks Anak Yatim Permata Camar, Kuantan, Pahang (permatacamar.org). Satu canvas
(`style: "pencil"`) dengan identiti laman itu: maroon `#800000`, emas `#d4af37`, krim.

- Kertas krim bertekstur, sapuan cat air (maroon, emas, sage), corak bintang 8 samar di tepi, kad jurnal
  bertepi koyak dengan bingkai emas berganda, hiasan sudut dan tera kubah logo.
- **Lirik ditulis pensel** (Caveat, isian grafit) pada onset vokal setiap perkataan: hujung pensel
  bergerak mengikut huruf, debu grafit jatuh, pensel terangkat antara perkataan.
- Chorus: "PERMATA CAMAR" dan keyword lain dalam dakwat maroon bertepi emas + pop + denyut downbeat.
- Atas permintaan pengguna: **kamera statik** (`look.camera: "static"`, tiada ikut lirik/zoom/gegaran),
  **tiada lampu bingkai** (`look.rim: false`) dan **tiada lampu chorus** (`look.chorusLights: false`).
- Lakaran yang melukis sendiri di tepi halaman setiap bahagian: bulan sabit, kubah, buku, topi graduasi,
  matahari, bintang 8, ranting; burung camar terbang dalam instrumental dan chorus.
- Intro/outro: kubah logo dilakar pensel → logo berwarna, tajuk ditulis, kaligrafi Jawi laman itu.
  Logo kecil di sudut sepanjang video. Instrumental 2:41–3:06: tagline "Mendidik dengan Kasih Sayang,
  Membentuk dengan Ilmu" ditulis.

Aset jenama (`assets/brand/`) diambil dari permatacamar.org.

```bash
npm run build && npm run check
npx --yes hyperframes@0.10.23 render --start 57 --end 77 --quality looks -o renders/preview_permata-camar_57-77s.mp4
HYPERFRAMES_RENDER_DETACHED=1 npm run render:4k
```

Lagu tidak disimpan dalam repo: letak fail asal di `assets/song.mp3`.
