# FRIENDLY MATCH v2 — barisan 5 vs 5 (poster animasi 30 s)

Poster kedua "Friendly Match / Malam Ni" (Team Budak Camar vs Team Warden Camar), dengan senarai
pemain, dibina semula sebagai motion graphic 30 saat, 1080×1350 (4:5) @30fps. Gaya, muzik dan
cara kerja sama seperti [v1](../friendly-match-camar/README.md). Dibina dengan HyperFrames.

- Semua tulisan ditaip semula dengan font dan dianimasikan huruf demi huruf.
- Plat nombor, panel nama, gelang avatar, VS, kristal, ikon lane dan bar info dilukis sebagai vektor.
- Nama pemain masuk **satu demi satu ikut baris**, biru dulu kemudian merah, dari baris 1 hingga 5.
  Setiap nama masuk dengan libasan pedang: whoosh, dentingan bilah, impak dan taiko.
- Slot biru ke-5 ialah **"Who's"**: si misteri berhud, mata bercahaya dan mahkota kecil
  (someone special). Slot ini ditindih atas poster akhir juga.
- Diambil daripada poster: tanda MLBB, dua logo pasukan, sembilan avatar hero (bulatan), dan poster
  penuh di hujung video (slot ke-5 dikosongkan).

## Jalan cerita (masa dalam `cues.json`)

| Masa | Babak | Bunyi |
|---|---|---|
| 0.0–1.5 | Gelap. "TONIGHT" ditaip | klik taip, dengung rendah |
| 1.5 | Kilat menyambar, langit stadium menyala | guruh + braam |
| 1.75–3.6 | "MALAM NI" dihentak, "SQUAD VS SQUAD" berapi ditaip | taiko setiap huruf, snare roll |
| 4.0 | Tanda MLBB menghentam, blok tepi ditaip, pedang bersilang | impak, ostinato strings mula |
| 5.0–6.5 | **FRIENDLY MATCH** (krom) dihentak huruf demi huruf | taiko naik nada |
| 7.0–8.0 | **MALAM NI** (api) naik huruf demi huruf, letupan pada 8.0 | api, riser, **drop** |
| 8.6–11.0 | Kamera libas ke kiri. Logo Budak Camar dilukis lalu menghentam, TEAM / BUDAK / CAMAR | whoosh, zap, impak, taiko |
| 11.35–13.75 | Sama untuk **Warden Camar** (merah, api) | whoosh, api, impak |
| 14.0–15.6 | Dua pasukan berhadapan, kilat di tengah, skrin makin gelap | zap, snare roll, riser |
| 15.6 | Senyap dramatik | — |
| 16.0 | **V** dan **S** bertembung, kilat berpusar | impak terbesar + dentingan pedang |
| 17.0–22.0 | Nama masuk ikut baris: biru, merah, setiap 0.5 s | **pedang** + whoosh + impak setiap nama |
| 21.0–21.5 | Slot ke-5 biru: gangguan statik, degupan jantung, lalu "Who's" muncul | glitch, heartbeat, loceng + choir |
| 22.5 | Kesemua sepuluh lengkap, kedua-dua lajur menyala | impak besar |
| 23.0–26.0 | Ikon lane, kristal, bar info, tiga item, footer | ping + taiko, klik taip |
| 26.0–28.0 | Kamera tarik keluar, seluruh poster yang dibina semula kelihatan | riser |
| 28.0–30.0 | Poster asal penuh (dengan slot "Who's"), sapuan cahaya | hentakan akhir |

## Fail

| Fail | Isi |
|---|---|
| `cues.json` | masa setiap hentakan, dikongsi oleh muzik dan animasi |
| `scripts/assets.py` | tanda MLBB, logo pasukan, avatar, poster akhir, dan tekstur yang dijana |
| `scripts/music.py` | muzik epic battle + SFX (pedang, heartbeat, glitch) disintesis ikut `cues.json` |
| `scripts/build.mjs` | jana `index.html` + `compositions/poster.html` (susun atur, huruf, kamera, kilat, gegaran) |
| `assets/fonts/` | Kanit, Rajdhani, Teko, Barlow Condensed (lesen OFL), Permanent Marker (lesen Apache 2.0) |

Tidak dikongsi dalam repo (repo ini public): poster asal (`assets/src/poster.jpg`), semua gambar
yang diambil daripadanya (`assets/layers/`), senarai nama `assets/src/roster.json`, dan
`compositions/poster.html` yang dijana daripadanya. Muzik dijana semula.

`assets/src/roster.json`:

```json
{"blue": [["Nama 1", "(K)"], ["Nama 2"], ["Nama 3"], ["Nama 4"], ["Who's"]],
 "red":  [["Nama 1"], ["Nama 2", "(AI)"], ["Nama 3"], ["Nama 4"], ["Nama 5"]]}
```

```bash
python3 -m venv venv && venv/bin/pip install -r scripts/requirements.txt
export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1
venv/bin/python -I scripts/assets.py assets/src/poster.jpg .
venv/bin/python -I scripts/music.py cues.json assets/audio/epic-battle.wav
node scripts/build.mjs
npx --yes hyperframes@0.10.23 check      # mesti ok: true
npm run render:final
```

Untuk semak susun atur dengan poster asal: `LAYOUT_DEBUG=0.5 node scripts/build.mjs`, lepas tu
snapshot pada 29.9 s. Jalankan `node scripts/build.mjs` semula selepas itu.
