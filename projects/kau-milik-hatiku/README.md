# KAU MILIK HATIKU — MV lirik Typograph (1920×1080)

Projek HyperFrames gaya **Typograph / Tipografi** (editor kod 3D). Skill & penjana:
`.claude/skills/typograph-lirik-mv/`.

| Fail | Isi |
|---|---|
| `lyrics/lirik.txt` | lirik tepat seperti diberi |
| `lyrics/SEMAK-TIMING.md` | jadual timing setiap baris + tanda SEMAK |
| `lyrics/timing.json` | masa setiap perkataan (MMS forced alignment pada stem vokal) |
| `lyrics/beats.json` | beat, downbeat, seksyen (HyperFrames audio) |
| `lyrics/hits.json` | kekuatan kick / snare setiap 1/8 beat — saiz gegaran & denyut lampu chorus |
| `assets/lights/` | pancaran lampu pentas (PNG, `make_lights.py`) |
| `mv.config.json` | tajuk, warna syntax, keyword chorus, durasi lagu |
| `index.html`, `compositions/` | dijana oleh `npm run build` — jangan edit tangan |

## Sebelum render

Lagu **tidak** disimpan dalam repo (repo public). Letak fail asal di `assets/song.mp3`
(267.192 s, 48 kHz) — jangan tukar/encode semula.

```bash
export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1
npm run build            # jana semula selepas ubah timing/config
npm run check            # mesti ok: true
npm run preview:chorus   # preview 20 s (pre-chorus → chorus, kamera + lampu)
npm run preview:lighting # preview 20 s lampu chorus (pre-chorus → "Kau milik hatiku seorang")
npm run render:final     # HANYA selepas preview diluluskan (~50 min pada 4 CPU)
```

## Kamera

Kamera tidak pernah statik: ia mendarat pada setiap perkataan yang dinyanyi (perkataan di tengah
skrin), bertukar syot setiap baris (medium, close-up, sisi, rendah, menyelam dari syot luas), tarik
keluar di hujung baris, orbit luas masa instrumental dan berayun handheld sepanjang lagu. Bokeh latar
bergerak parallax ikut kamera dan cahaya di bawah baris ikut warna perkataan semasa. Tetapan:
`mv.config.json` → `camera` (`shots`, `sequence`, `lead`).

## Lampu bingkai

Dari awal hingga akhir lagu, keempat-empat tepi frame bercahaya: dua komet cahaya berputar
mengelilingi tepi (lebih laju dalam chorus), tepi berdenyut pada setiap downbeat dan sudut-sudut
menyala bergilir. Matikan dengan `"rim": false` dalam `mv.config.json`, atau ubah dengan
`"rim": {"level": 0.85, "speed": 1, "band": 140}`.

## Lampu chorus

Setiap rangkap chorus ("Kau milik hatiku seorang…" — Chorus 1:45–2:37 dan Final Chorus 3:32–4:07)
mendapat lampu konsert: pancaran lampu pentas yang menyapu, laser, wash warna bertukar setiap bar,
kilat & cincin cahaya pada "milik" (downbeat pertama chorus) dan pada setiap baris baru, serta kamera
bergegar ikut hentakan kick/snare sebenar (`lyrics/hits.json`). Matikan dengan `"lights": false`
dalam `mv.config.json`, atau kurangkan gegaran dengan `"lights": {"shake": 0.5}`.
