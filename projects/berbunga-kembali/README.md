# BERBUNGA KEMBALI — MV lirik Typograph (pink + kelopak mawar)

Projek HyperFrames gaya **Typograph / Tipografi**: editor kod 3D condong, versi **pink cerah** dengan
**kelopak mawar berterbangan**. Skill & penjana: `.claude/skills/typograph-lirik-mv/`.

| Fail | Isi |
|---|---|
| `lyrics/lirik.txt` | lirik tepat seperti diberi |
| `lyrics/SEMAK-TIMING.md` | jadual timing setiap baris + nota semakan |
| `lyrics/timing.json` | masa setiap perkataan (MMS forced alignment pada stem vokal) |
| `lyrics/chunks.json`, `lyrics/fa_words.json` | tetingkap alignment + hasil mentah |
| `lyrics/beats.json`, `lyrics/hits.json` | beat/downbeat (145.8 BPM) + kekuatan kick/snare setiap 1/8 beat |
| `assets/petals/` | sprite kelopak mawar (`make_petals.py`) |
| `assets/bokeh/`, `assets/lights/` | bokeh + pancaran lampu palet rose (`--palette rose`) |
| `mv.config.json` | tajuk, warna syntax, keyword chorus, `look` (gaya) |
| `index.html`, `compositions/` | dijana oleh `npm run build`, jangan edit tangan |

## Gaya (`mv.config.json` → `look`)

- `tint: "rose"`: semua warna jadi pink — halaman blush di verse, teks plum + syntax rose/orkid,
  chorus wine gelap dengan lampu pentas pink/lilac, bokeh rose, bingkai bercahaya pink.
- `theme`: verse cerah → pre-chorus senja rose → chorus gelap tepat pada drop.
- `petals`: kelopak mawar jatuh sepanjang lagu (lapisan jauh + tengah di belakang, beberapa kelopak
  besar kabur di depan kamera), hujan kelopak lebih lebat dalam chorus, letupan kelopak dari tengah
  bingkai pada setiap drop chorus.
- `bassFx`, `smooth`, `chorusZoom`: seperti `masih-menanti` (pam bass + EQ, peralihan iOS, zoom chorus).
- Kamera condong 3D (bukan `flat`), lampu bingkai sepanjang lagu, lampu konsert + gegaran setiap chorus.

## Struktur lagu (272.47 s)

Verse 1 (0:26) · Verse 2 (0:56) · Pre-Chorus (1:25) · Chorus (1:55–2:49) · instrumental (2:50–3:20) ·
Chorus 2 "Bukan sekadar…" (3:21) · Final Chorus (3:47–4:14) · outro.

## Sebelum render

Lagu **tidak** disimpan dalam repo. Letak fail asal di `assets/song.mp3` (272.472 s, 48 kHz).

```bash
export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1
npm run build && npm run check
npx --yes hyperframes@0.10.23 render --start 104 --end 124 --quality looks -o renders/preview_104-124.mp4
HYPERFRAMES_RENDER_DETACHED=1 npm run render:2k60 # 2K 2560x1440 60fps, ~10 Mbps (< 400 MB) — versi yang dihantar
HYPERFRAMES_RENDER_DETACHED=1 npm run render:4k   # 4K 30fps
```
