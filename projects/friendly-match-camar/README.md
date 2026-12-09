# FRIENDLY MATCH — Budak Camar vs Warden Camar (poster animasi 30 s)

Poster "Friendly Match / Malam Ni" dihidupkan jadi video 30 saat, 1080×1350 (4:5) @30fps, dengan
muzik epic battle + SFX yang disegerakkan pada setiap hentakan. Dibina dengan HyperFrames.

## Jalan cerita (masa dalam `cues.json`)

| Masa | Babak | Bunyi |
|---|---|---|
| 0.0 | Kilat menyambar langit stadium (bulan, istana terapung) | guruh + braam, jam berdetik |
| 2.0 | Logo MLBB jatuh + gelang cahaya + kilauan | impak + braam |
| 3.5 | "TONIGHT • MALAM NI • FRIENDLY CLASH" dibuka dari tengah | whoosh |
| 4.0–5.75 | **FRIENDLY** dihentak huruf demi huruf | taiko naik nada setiap huruf |
| 6.0 | **MATCH** meletup (drop) — kilat, gelang api, bara terpercik | impak besar, orkestra penuh masuk |
| 7.75 | Kamera libas ke kiri | whoosh |
| 8.5–10.0 | **BUDAK CAMAR**: logo, hero biru, pemain meluncur masuk | impak + zap elektrik |
| 11.75 | Kamera libas ke kanan | whoosh |
| 12.5–14.0 | **WARDEN CAMAR**: logo, hero + naga api, pemain meluncur masuk | impak + api |
| 16.0–17.6 | Syot luas, kilat di garis tengah, ketegangan naik | snare roll + riser |
| 17.6 | Senyap dramatik | — |
| 18.0 | **VS** menghentam — kilat berpusar, 3 gelang, gegaran besar | impak terbesar + guruh |
| 20.0 | Banner **MALAM NI** disapu masuk | impak |
| 21.0 | "JAM 9:00 MALAM" | tik-tok jam + loceng |
| 22.0 | "LIVE • SCRIM • SANTUI • SEMANGAT KESUKANAN" | shimmer |
| 24.0–26.0 | Ikon Gold / Exp / Mid / Jungle / Roam muncul satu-satu ikut beat | ping + taiko |
| 26–28 | Kamera tarik keluar ke poster penuh | riser |
| 28.0 | Poster asal penuh + kilat + sapuan cahaya, cahaya berdenyut ikut beat sampai habis | hentakan akhir |

## Fail

| Fail | Isi |
|---|---|
| `cues.json` | masa setiap hentakan — dikongsi oleh muzik dan animasi |
| `scripts/layers.py` | potong poster jadi layer (BiRefNet + kunci cahaya) + latar bersih (inpaint) |
| `scripts/fx_assets.py` | sprite bara, gelang, flare, kabus, halo cahaya |
| `scripts/music.py` | muzik epic battle + SFX disintesis ikut `cues.json` |
| `scripts/build.mjs` | jana `index.html` + `compositions/poster.html` (kamera, kilat, gegaran) |

Poster asal (`assets/src/poster.jpg`) dan layer yang dipotong (`assets/layers/`) **tidak** dikongsi
dalam repo (ada wajah pemain; repo public). Muzik (`assets/audio/epic-battle.wav`) dijana semula.

```bash
python3 -m venv venv && venv/bin/pip install -r scripts/requirements.txt
export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1
venv/bin/python -I scripts/layers.py assets/src/poster.jpg assets/layers
venv/bin/python -I scripts/fx_assets.py .
venv/bin/python -I scripts/music.py cues.json assets/audio/epic-battle.wav
node scripts/build.mjs
npx --yes hyperframes@0.10.23 check      # mesti ok: true
npm run preview                           # preview draft 30 s
npm run render:final                      # HANYA selepas preview diluluskan
```
