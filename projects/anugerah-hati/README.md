# ANUGERAH HATI — MV lirik Typograph (editor kod klasik)

Gaya asal skill: editor kod 3D condong, gelap, warna syntax, kursor, bar kaca bercahaya, bokeh,
lampu konsert + gegaran pada setiap chorus, lampu bingkai sepanjang lagu.

| Fail | Isi |
|---|---|
| `lyrics/lirik.txt` | lirik tepat seperti diberi |
| `lyrics/SEMAK-TIMING.md` | jadual timing + nota semakan |
| `lyrics/timing.json` | masa setiap perkataan (MMS forced alignment pada stem vokal) |
| `lyrics/beats.json`, `lyrics/hits.json` | beat/downbeat (142 BPM) + kekuatan kick/snare |
| `mv.config.json` | tajuk, warna syntax, keyword chorus |
| `index.html`, `compositions/` | dijana oleh `npm run build` |

Struktur (321.5 s): Verse 1 (0:20) · Verse 2 (0:46) · Pre-Chorus (1:14) · Chorus (1:40–2:33) ·
Verse 2b "Saling mendengar…" (2:35) · Bridge (3:29) · Final Chorus (4:22–5:10) · outro.

Lagu tidak disimpan dalam repo: letak fail asal di `assets/song.mp3`.

```bash
export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1
npm run build && npm run check
npx --yes hyperframes@0.10.23 render --start 92 --end 112 --quality looks -o renders/preview_anugerah-hati_92-112s.mp4
HYPERFRAMES_RENDER_DETACHED=1 npm run render:4k
```
