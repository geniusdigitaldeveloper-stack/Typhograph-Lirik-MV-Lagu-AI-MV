# FRIENDLY MATCH — Budak Camar vs Warden Camar (poster animasi 30 s)

Poster "Friendly Match / Malam Ni" dibina semula sebagai motion graphic 30 saat, 1080×1350 (4:5)
@30fps, dengan muzik epic battle dan SFX yang disegerakkan pada setiap hentakan. Dibina dengan
HyperFrames.

Poster ini **tidak** dipotong-potong lalu digerakkan:

- Semua tulisan ditaip semula dengan font sebenar dan dianimasikan huruf demi huruf.
- Lencana pasukan, udang, VS, banner, panel jam dan ikon lane dilukis sebagai grafik vektor.
- Langit stadium, kilat, api, kabus dan bara dijana dengan kod.
- Hanya tiga perkara diambil daripada poster:
  - tanda MLBB;
  - dua gambar barisan pemain, dalam bingkai segi empat yang kemas;
  - poster penuh, yang menutup video.

## Jalan cerita (masa dalam `cues.json`)

| Masa | Babak | Bunyi |
|---|---|---|
| 0.0–1.5 | Gelap. "TONIGHT" ditaip huruf demi huruf | klik taip, dengung rendah |
| 1.5 | Kilat menyambar dan langit stadium menyala | guruh + braam |
| 1.75–2.5 | "MALAM NI" dihentak huruf demi huruf | taiko setiap huruf |
| 2.75–3.6 | "FRIENDLY CLASH" (huruf berapi) ditaip laju | klik + snare roll |
| 3.75–4.0 | Teaser terbang ke atas. Tagline atas ditaip dan tanda MLBB menghentam | whoosh, impak, ostinato strings mula |
| 4.75–5.5 | Kamera libas ke kiri. Perisai biru dilukis garisan demi garisan, duri keluar | whoosh, riser, percikan elektrik |
| 5.5 | Perisai menghentam dan udang tersusun ruas demi ruas | impak + zap + taiko |
| 6.0–7.4 | "BUDAK" ditaip, "CAMAR" dihentak, reben "EST. CAMAR SQUAD", mahkota jatuh | klik, taiko naik nada, choir |
| 7.5–8.0 | Bingkai panel dilukis, gambar pemain disapu masuk dengan imbasan cahaya | riser lalu **drop**, groove penuh masuk |
| 9.75–13.0 | Sama untuk **WARDEN CAMAR** (merah), dengan api menjilat di atas panel | whoosh, api, impak |
| 14.0–17.6 | Syot luas: dua pasukan berhadapan, kilat di garisan tengah, skrin makin gelap | zap, snare roll, riser |
| 17.6 | Senyap dramatik | — |
| 18.0 | **V** dan **S** bertembung dari kiri dan kanan, heksagon dilukis, kilat berpusar | impak terbesar + guruh |
| 19.0–20.75 | **FRIENDLY** (krom) dihentak satu huruf setiap beat | taiko naik nada |
| 21.0–21.5 | **MATCH** (api bergerak) naik huruf demi huruf, letupan api di huruf akhir | api + impak besar |
| 22.0 | Banner merah-biru menghentam. "MALAM NI" disapu berus huruf demi huruf | impak, sapuan berus |
| 23.25–24.0 | Jarum jam berpusing ke 9:00, kemudian "JAM 9:00 MALAM" ditaip | tik-tok makin laju, loceng |
| 24.75–27.0 | LIVE • SCRIM • SANTUI • SEMANGAT KESUKANAN, lima ikon lane, footer | ping + taiko |
| 27.0–28.0 | Kamera tarik keluar. Seluruh poster yang dibina semula kelihatan | riser |
| 28.0–30.0 | Poster asal penuh, kilat dan sapuan cahaya, cahaya berdenyut ikut beat | hentakan akhir |

## Fail

| Fail | Isi |
|---|---|
| `cues.json` | masa setiap hentakan, dikongsi oleh muzik dan animasi |
| `scripts/assets.py` | tanda MLBB, 2 panel pemain, poster 1080×1350, dan semua tekstur yang dijana (api, lidah api, grunge, cahaya, kabus, gelang, bintang) |
| `scripts/music.py` | muzik epic battle + SFX disintesis ikut `cues.json` |
| `scripts/build.mjs` | jana `index.html` + `compositions/poster.html` (susun atur, huruf, kamera, kilat, gegaran) |
| `assets/fonts/` | Kanit, Rajdhani, Teko (lesen OFL), Permanent Marker (lesen Apache 2.0) |

Poster asal (`assets/src/poster.jpg`) dan semua gambar yang diambil daripadanya (`assets/layers/`)
**tidak** dikongsi dalam repo, sebab ada wajah pemain dan repo ini public. Muzik
(`assets/audio/epic-battle.wav`) dijana semula.

```bash
python3 -m venv venv && venv/bin/pip install -r scripts/requirements.txt
export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1
venv/bin/python -I scripts/assets.py assets/src/poster.jpg .
venv/bin/python -I scripts/music.py cues.json assets/audio/epic-battle.wav
node scripts/build.mjs
npx --yes hyperframes@0.10.23 check      # mesti ok: true
npm run preview                           # preview draft 30 s
npm run render:final                      # HANYA selepas preview diluluskan
```

Untuk semak susun atur dengan poster asal: `LAYOUT_DEBUG=0.5 node scripts/build.mjs` (kamera 1:1,
tiada gegaran, poster ditindih 50% di hujung), lepas tu snapshot pada 29.9 s. Jalankan
`node scripts/build.mjs` semula selepas itu.
