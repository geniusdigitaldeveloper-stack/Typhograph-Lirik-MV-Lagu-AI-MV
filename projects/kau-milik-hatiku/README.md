# KAU MILIK HATIKU — MV lirik Typograph (1920×1080)

Projek HyperFrames gaya **Typograph / Tipografi** (editor kod 3D). Skill & penjana:
`.claude/skills/typograph-lirik-mv/`.

| Fail | Isi |
|---|---|
| `lyrics/lirik.txt` | lirik tepat seperti diberi |
| `lyrics/SEMAK-TIMING.md` | jadual timing setiap baris + tanda SEMAK |
| `lyrics/timing.json` | masa setiap perkataan (MMS forced alignment pada stem vokal) |
| `lyrics/beats.json` | beat, downbeat, seksyen (HyperFrames audio) |
| `mv.config.json` | tajuk, warna syntax, keyword chorus, durasi lagu |
| `index.html`, `compositions/` | dijana oleh `npm run build` — jangan edit tangan |

## Sebelum render

Lagu **tidak** disimpan dalam repo (repo public). Letak fail asal di `assets/song.mp3`
(267.192 s, 48 kHz) — jangan tukar/encode semula.

```bash
export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1
npm run build            # jana semula selepas ubah timing/config
npm run check            # mesti ok: true
npm run preview:chorus   # preview 20 s (verse → chorus)
npm run render:final     # HANYA selepas preview diluluskan (~50 min pada 4 CPU)
```
