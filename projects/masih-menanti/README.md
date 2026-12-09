# MASIH MENANTI — MV lirik Typograph (1920×1080 / 4K)

Projek HyperFrames gaya **Typograph / Tipografi**, versi **lurus + tema cerah→gelap**. Skill & penjana:
`.claude/skills/typograph-lirik-mv/`.

| Fail | Isi |
|---|---|
| `lyrics/lirik.txt` | lirik tepat seperti diberi |
| `lyrics/SEMAK-TIMING.md` | jadual timing setiap baris + tanda SEMAK + nota |
| `lyrics/timing.json` | masa setiap perkataan (MMS forced alignment pada stem vokal) |
| `lyrics/beats.json`, `lyrics/hits.json` | beat/downbeat + kekuatan kick/snare setiap 1/8 beat |
| `mv.config.json` | tajuk, warna syntax, keyword chorus, `look` (gaya) |
| `index.html`, `compositions/` | dijana oleh `npm run build`, jangan edit tangan |

## Gaya (`mv.config.json` → `look`)

- `flat`: teks **lurus menghadap kamera**, tiada condong 3D. Kamera masih hidup: zoom, pan ke setiap perkataan, handheld.
- `theme`: **verse cerah**; **pre-chorus/bridge senja** (gelap sikit, makin gelap hingga chorus); **chorus terus gelap** tepat pada drop (kilat + lampu konsert); kembali cerah selepas chorus.
- `chorusZoom`: lepas pre-chorus kamera **zoom out** pada `// chorus`, kemudian **zoom in** ke lirik chorus.
- `bassFx`: chorus gaya DJ: bingkai berdenyut pada setiap beat/kick, glow bass, gelombang cincin dan spektrum EQ.
- `smooth`: peralihan baris gaya iOS (naik dari blur, `expo.out`).
- Lampu bingkai sepanjang lagu, lampu konsert + gegaran pada setiap chorus.

## Sebelum render

Lagu **tidak** disimpan dalam repo. Letak fail asal di `assets/song.mp3` (342.504 s, 48 kHz).

```bash
export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1
npm run build && npm run check
npx --yes hyperframes@0.10.23 render --start 99 --end 119 --quality looks -o renders/preview_pre-chorus-ke-chorus_99-119s.mp4
HYPERFRAMES_RENDER_DETACHED=1 npm run render:4k   # hanya selepas preview diluluskan
HYPERFRAMES_RENDER_DETACHED=1 npm run render:2k50 # 2K 2560x1440 50fps (versi yang dihantar)
```
