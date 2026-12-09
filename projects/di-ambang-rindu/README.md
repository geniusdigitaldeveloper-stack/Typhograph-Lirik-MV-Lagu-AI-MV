# DI AMBANG RINDU — MV lirik Typograph, tema cerah (1920×1080)

Projek HyperFrames gaya **Typograph / Tipografi** (editor kod 3D), tema **`cerah`**: editor light
mode dalam studio terang — lirik dakwat gelap dengan warna syntax biru / oren / teal / hijau, jalur
baris aktif, garis bawah yang dilukis semasa perkataan dinyanyi, grid editor dan kod kabur di latar.
Skill & penjana: `.claude/skills/typograph-lirik-mv/` (tema diterangkan dalam
`references/gaya-visual.md`).

| Fail | Isi |
|---|---|
| `lyrics/lirik.txt` | lirik tepat seperti diberi |
| `lyrics/SEMAK-TIMING.md` | jadual timing setiap baris + tanda SEMAK |
| `lyrics/timing.json` | masa setiap perkataan (MMS forced alignment pada stem vokal) |
| `lyrics/beats.json` | beat, downbeat, seksyen (HyperFrames audio, 138 BPM) |
| `lyrics/hits.json` | kekuatan kick / snare setiap 1/8 beat — saiz gegaran & denyut lampu chorus |
| `assets/codebg/` | kod kabur 3 kedalaman (`make_codebg.py`) |
| `assets/lights/` | pancaran lampu pentas (`make_lights.py`, deepblue / amber / white) |
| `assets/fonts/` | IBM Plex Mono (OFL) |
| `mv.config.json` | tajuk, tema, fon, warna syntax, keyword chorus, durasi lagu |
| `index.html`, `compositions/` | dijana oleh `npm run build` — jangan edit tangan |

## Struktur lagu (337.5 s)

| Masa | Bahagian | Nota |
|---|---|---|
| 0:00–0:27 | intro | kod pembuka + tajuk |
| 0:27–1:21 | Verse 1–2 (L1–8) | |
| 1:23–1:53 | Pre-Chorus (L9–12) | |
| 1:53–2:50 | Chorus (L13–20) | lampu konsert |
| 2:50–3:04 | instrumental | `// ~ instrumental ~` |
| 3:04–3:29 | Verse 3 (L21–24) | lembaran lirik letak di bawah (Chorus), tetapi dinyanyi dengan melodi verse |
| 3:31–4:00 | Chorus (L25–28) | lampu konsert |
| 4:01–4:29 | Bridge (L29–32) | |
| 4:30–5:26 | Final Chorus (L33–40) | lampu konsert |
| 5:26–5:37 | outro | terminal |

## Sebelum render

Lagu **tidak** disimpan dalam repo (repo public). Letak fail asal di `assets/song.mp3`
(337.512 s, 48 kHz) — jangan tukar/encode semula.

```bash
export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1
npm run build            # jana semula selepas ubah timing/config
npm run check            # mesti ok: true
npm run preview:chorus   # preview 20 s (pre-chorus → chorus, 1:43–2:03)
npm run render:final     # HANYA selepas preview diluluskan
npm run render:4k        # master 4K 30fps (~2 j 20 min pada 4 CPU, ~2 GB)
npm run fit:400mb        # fail hantar < 400 MB: video 2-pass, audio disalin terus
```
