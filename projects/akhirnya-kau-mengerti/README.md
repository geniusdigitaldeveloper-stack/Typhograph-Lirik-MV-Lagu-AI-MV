# AKHIRNYA KAU MENGERTI — MV lirik gaya Audio Spectrum (1920×1080, 50fps)

Projek HyperFrames gaya **Audio Spectrum (Visualizer + Bass)** ikut video rujukan pengguna:
meja hitam berkilat dalam perspektif 3D sudut rendah, spectrum FFT pink di belakang meja, muncung di kiri
yang mencetak huruf cecair bercahaya (warna bertukar setiap baris) yang bergerak ke kanan lalu pecah jadi
percikan partikel, dan lirik huruf besar gaya LCD/piksel hijau di tepi depan meja dengan pantulan.

| Fail | Isi |
|---|---|
| `lyrics/lirik.txt` | lirik tepat seperti diberi |
| `lyrics/SEMAK-TIMING.md` | jadual timing setiap baris + nota semakan |
| `lyrics/timing.json` | masa setiap perkataan (MMS forced alignment pada stem vokal) |
| `lyrics/fa_repeat_L13-16.json` | masa ulangan chorus 4:25–4:50 (teks disalin dari L13–L16, dipaparkan melalui `repeats`) |
| `lyrics/beats.json`, `lyrics/hits.json` | beat/downbeat + kekuatan kick/snare setiap 1/8 beat |
| `assets/spectrum.js` | spectrum FFT sebenar lagu (96 jalur log, 50 baris/s) + tenaga bass, dari `make_spectrum.py` |
| `mv.config.json` | tajuk, saiz, fps, `repeats` |
| `index.html`, `assets/mvdata.js`, `assets/stage.js` | dijana oleh `npm run build` — jangan edit tangan |

Semua visual dilukis dalam satu `<canvas>` daripada masa timeline (`hf-seek`), jadi setiap frame boleh dirender
secara berasingan dan deterministik. Penjana: `.claude/skills/typograph-lirik-mv/scripts/build_spectrum_mv.mjs`
+ `spectrum_stage.js`.

## Sebelum render

Lagu **tidak** disimpan dalam repo. Letak fail asal di `assets/song.mp3` (304.56 s, 48 kHz).

```bash
export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1
npm run build && npm run check
npm run render:preview   # 1:39–1:58.5, pre-chorus → chorus
npm run render:2k        # final 2560×1440 50fps, ~9.5 Mbps (< 400 MB)
```
