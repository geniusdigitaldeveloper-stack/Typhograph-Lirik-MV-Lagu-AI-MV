---
name: typograph-lirik-mv
description: Typograph / Tipografi lyric music video (MV lirik) in the dark 3D code-editor style, built with HyperFrames. Use whenever the request says "Typograph", "Typhograph", "Tipografi", "typography lyric video", "MV lirik", "lirik penuh", "lyric video" or asks for lyrics typed like code on a tilted editor (syntax colours, caret, glowing bar, reflection, bokeh), a moving camera that focuses on every word, concert stage lighting and music-reactive camera shake in every chorus, for YouTube 1920x1080 or vertical 1080x1920. Covers vocal-synced timing from a song + exact lyrics, the visual style, the preview-first workflow and the final render.
---

# Typograph / Tipografi — MV lirik gaya editor kod (HyperFrames)

Lirik ditaip baris demi baris ke dalam **editor kod gelap yang condong dalam 3D**, ikut vokal,
dengan warna syntax, kursor bercahaya, bar kaca + garis cahaya pada baseline, pantulan teks,
bokeh berwarna, popup autocomplete, minimap kod dan panel TERMINAL di outro. Chorus bertukar jadi
pentas konsert: lampu menyapu, laser, kilat dan kamera bergegar ikut dram; tepi frame bercahaya sepanjang lagu.
Gaya penuh (nombor tepat): `references/gaya-visual.md`. Aliran timing: `references/timing-lirik.md`.

## Peraturan tetap (pilihan pengguna — jangan langgar)

1. **Lagu asal penuh**: mula → habis, tiada potong, tiada tukar kelajuan, tiada muzik tambahan.
   Root `data-duration` = durasi sebenar fail audio (ffprobe).
2. **Lirik tepat seperti diberi** — teks dari `lirik.txt` sahaja, tidak pernah dari ASR. Tiada
   camelCase / ejaan semula. Hiasan kod (nombor baris, `// chorus`, popup, terminal) bukan lirik
   dan hanya muncul di luar baris lirik.
3. **Ikut vokal, bukan beat**: setiap perkataan ditaip pada onset vokalnya. Beat hanya untuk
   gerakan (punch kamera, denyut keyword, kilat bar) dalam chorus.
4. **Kamera sentiasa hidup — jangan statik** (pengguna menolak "hanya lirik bergerak"): kamera
   mendarat pada **setiap perkataan** (perkataan di tengah skrin + dolly bump), syot bertukar setiap
   baris (medium / close-up / sisi / rendah / dive dari luas), push-in + roll semasa baris dinyanyi,
   tarik keluar di hujung baris, orbit luas masa instrumental, handheld sepanjang masa; bokeh latar
   bergerak parallax ikut kamera; cahaya di bawah teks ikut warna perkataan yang dinyanyi.
5. **1–2 baris dibaca pada satu masa**: baris aktif (penuh) + baris sebelum (0.42). Baris lebih lama
   0.035 + blur 4px (tekstur sahaja).
6. **Verse** = fade + slide halus (y 16→0). **Chorus** = keyword pilihan dibesarkan ×1.34 + pop +
   denyut pada downbeat; kamera punch 1.032 pada downbeat.
7. **Chorus = lampu konsert "gempak"** pada *setiap* rangkap chorus (Chorus + Final Chorus + mana-mana
   rangkap yang sama): pancaran lampu pentas menyapu, laser, wash warna bertukar setiap bar, kilat +
   cincin cahaya pada downbeat pertama chorus ("drop") dan pada onset vokal setiap baris chorus, kamera
   **bergegar ikut hentakan kick/snare sebenar** (`hits.json`). Verse/bridge kekal tenang — kontras ini
   yang menandakan chorus (di luar chorus lampu kekal pada tahap ambien). Teks aktif mesti kekal boleh dibaca (kilat besar hanya pada drop;
   kilat lain di *belakang* teks, ≤ 1.3 kali/s).
7b. **Lampu bingkai dari awal hingga akhir lagu** (`#fx-rim`, depan, tidak bergegar): garisan
   cahaya 6px + jalur lembut 140px di keempat-empat tepi frame, dua komet (warna aksen + pink, kepala
   putih) berputar mengelilingi tepi — 90°/bar di verse, 180°/bar di chorus — jalur berdenyut pada
   setiap downbeat (dan beat kuat dalam chorus), sinaran sudut bergilir (semua 4 sudut dalam chorus).
   Lebih terang dalam chorus (1.0) berbanding verse (0.85). `"rim": false` untuk matikan;
   `"rim": {"level": 0.85, "speed": 1, "band": 140}`.
8. **Instrumental**: tiada lirik; komen `// ~ instrumental ~`, minimap, popup, bokeh, kamera orbit luas perlahan atas kod.
9. **Timing tak pasti → tandakan SEMAK** dalam `lyrics/SEMAK-TIMING.md` dan beritahu pengguna.
10. **Tunjuk dulu, render kemudian**: (a) jadual contoh timing, (b) preview 15–20 s bahagian verse
   masuk chorus (`render --start --end`). **Jangan render penuh** sehingga pengguna setuju.
11. Saiz YouTube 1920×1080 @30fps (gaya sama dengan rujukan menegak; hanya saiz berbeza).
12. **Tema** (`mv.config.json` → `"theme"`): `"gelap"` (lalai: editor gelap, neon, bokeh) atau
   `"cerah"` (light mode: dakwat gelap + biru/oren/teal/hijau atas studio putih, jalur baris aktif,
   garis bawah dilukis ikut nyanyian, grid editor, kod kabur di latar; chorus: studio jadi kelabu
   keluli supaya lampu nampak). Bila pengguna minta "latar cerah" / "gaya lain" → `cerah`, tetap
   **tipografi gaya coding**. Pengguna MENOLAK: rupa feminin (pink, bunga, kelopak, pastel) dan
   **kartun/ilustrasi** (pemandangan, bukit, hujan lukisan, kilat). Lagu jiwang ≠ bunga; kekalkan
   abstrak (kod, grid, cahaya). Kalau ragu, tunjuk satu snapshot dulu.

## Aliran kerja

```bash
SK=.claude/skills/typograph-lirik-mv/scripts
P=projects/<slug>            # mv.config.json, lyrics/, assets/, compositions/
export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1
```

1. **Bahan**: muat turun lagu + lirik (Google Drive connector / pautan). Simpan lirik verbatim ke
   `$P/lyrics/lirik.txt` (baris kosong = rangkap; `(Chorus)` = tajuk bahagian; 2+ baris kosong
   sebelum rangkap tanpa tajuk = Bridge). Lagu ke `$P/assets/song.mp3` (**jangan commit** — repo public).
2. **Persekitaran Python** (sekali): `python3 -m venv venv && venv/bin/pip install -r $SK/requirements.txt`
   (torch/torchaudio CPU: `--index-url https://download.pytorch.org/whl/cpu`).
3. **Stem vokal**: `ffmpeg -i song.mp3 -ar 44100 song44.wav` → `python -I $SK/separate_vocals.py song44.wav vocals.wav inst.wav`
   → `ffmpeg -i vocals.wav -ac 1 -ar 16000 vocals16k.wav`.
4. **Apa yang dinyanyi** (ulangan/ad-lib?): `python -I $SK/transcribe.py song16k.wav wh.json` dan
   tetingkap pendek untuk bahagian yang Whisper "halusinasi" (`Terima kasih kerana menonton` = tiada vokal).
   Lirik yang tiada dalam teks diberi → tanya pengguna, jangan tambah sendiri.
5. **Forced alignment** (masa sebenar): tulis `chunks.json` (tetingkap audio + julat baris), kemudian
   `python -I $SK/force_align.py vocals16k.wav lirik.txt chunks.json $P/lyrics/fa_words.json`.
6. **Timing + semakan**: `python -I $SK/build_timing.py lirik.txt fa_words.json vocals16k.wav $P/lyrics [L28=246.4] ["21-24=Verse 3"]`
   → `timing.json` + `SEMAK-TIMING.md`. **Tunjuk jadual ini kepada pengguna dulu.**
   Rangkap tanpa tajuk selepas `(Chorus)` dikira Chorus oleh parser; kalau melodi rangkap itu
   sebenarnya verse (`python -I $SK/compare_stanzas.py lirik.txt fa_words.json vocals.wav inst.wav`:
   jurang pic ≤ ~2.5 semiton = melodi sama), tetapkan `a-b=Nama` (teks lirik tidak berubah, hanya
   label/jenis bahagian) dan beritahu pengguna.
7. **Beat/seksyen**: `npx hyperframes audio song.mp3 --only bpm,beats,downbeats,sections --json` → `$P/lyrics/beats.json`
   (`{bpm, beats, downbeats, sections, duration}`).
8. **Bokeh + lampu**: `python -I $SK/make_bokeh.py $P/assets/bokeh` (6 PNG; jangan guna puluhan div
   radial-gradient) dan `python -I $SK/make_lights.py $P/assets/lights` (kon lampu pentas, 5 warna).
   Tema `cerah`: `python -I $SK/make_codebg.py $P/assets/fonts/IBMPlexMono-500.woff2 $P/assets/codebg`
   (kod kabur 3 kedalaman, ganti bokeh) dan `make_lights.py $P/assets/lights "deepblue=#1f6fff,amber=#ff8a1f"`
   (pancaran warna pekat yang nampak atas latar terang; `white` sudah ada).
   **Hentakan muzik**: `python -I $SK/detect_hits.py inst.wav $P/lyrics/beats.json $P/lyrics/hits.json`
   (lag grid beat vs dram sebenar + kekuatan kick/snare setiap 1/8 beat — saiz gegaran & denyut lampu).
9. **Jana komposisi**: `node $SK/build_mv.mjs $P` (baca `mv.config.json`: tajuk, tema, leksikon warna syntax,
   `chorusKeywords`, durasi, `header` kod pembuka). Fon: `assets/fonts/JetBrainsMono-{400,700}.woff2` (subset Latin — elak ♪ ▶ █);
   fon lain melalui `"font"` (mesti monospace, advance 0.6 em — cth. IBM Plex Mono dari `npm pack @fontsource/ibm-plex-mono`).
10. **Semak**: `npx hyperframes lint`, `check --json` (mesti `ok: true`), `snapshot --at ...` dan lihat PNG.
11. **Preview**: `npx hyperframes render --start <a> --end <a+20> --quality looks -o renders/preview_*.mp4`
    (untuk lampu chorus: mula ~7 s sebelum chorus supaya peralihan tenang → "drop" kelihatan)
    → sahkan ffprobe (1920×1080, 30fps, durasi), `blackdetect`, korelasi audio dengan lagu asal (offset 0).
12. **Final (hanya selepas pengguna setuju)**: `npx hyperframes render --quality delivery -o renders/<slug>_final.mp4`
    (~12 s render / 1 s video pada 4 CPU; jalankan di latar dan tunggu `Render complete`).
    **4K 30fps** (YouTube 2160p): tambah `--resolution 4k --fps 30 --workers 3` (~1.6 frame/s pada 4 CPU,
    lagu 4.5 min ≈ 80 min, ~50 Mbps). Untuk render panjang yang dilepaskan dari shell, set
    `HYPERFRAMES_RENDER_DETACHED=1` — jika tidak, render batal sendiri (`render_cancelled_parent_exited`)
    bila proses induk tamat.
    **Had saiz fail** (cth. "hantar fail bawah 400 MB"): render master `--quality delivery`, kemudian
    `bash scripts/fit_size.sh master.mp4 final.mp4 400` — kod semula video 2-pass libx264 pada bitrate
    dari durasi (sasaran 95% had), audio `-c:a copy` (lagu tidak berubah). 5.6 min lagu 4K → ~8.8 Mbps.
    Sahkan semula ffprobe + korelasi audio pada fail akhir.

## TikTok / menegak (klip)

- Projek berasingan (cth. `projects/<slug>-tiktok/`) dengan `assets` dan `lyrics` sebagai symlink ke
  projek YouTube; `mv.config.json` sama tetapi `width 1080, height 1920`, `fps` ikut permintaan (cth. 50).
- Lampu, glow, rim dan sapuan cahaya ikut saiz bingkai sendiri; letak editor dengan
  `layout: {PIVOT_X: 360, PIVOT_Y: 900}` (baris di tengah atas, jauh dari butang TikTok di kanan bawah).
- "Zoom ikut perkataan tapi nampak ~3 perkataan": `camera.lead: 270` (perkataan yang dinyanyi di kanan
  tengah, perkataan sebelumnya di kiri) dan `camera.shots` lebih jauh daripada lalai
  (medium -60, close 150, side 40, low 80, label 120, title 160). Semak dengan `snapshot`.
- Klip: `render --start <a> --end <b> --fps 50`; pilih `a` pada downbeat sebelum vokal pertama
  dan `b` sebelum vokal seterusnya; kemudian fade audio 0.03 s / 0.5 s (video `-c:v copy`).

## Perangkap yang sudah ditemui

- Whisper pada lagu Melayu: halusinasi "Terima kasih kerana menonton" / "Sari kata oleh…" di bahagian
  muzik padat; masa perkataan pertama segmen tidak boleh dipercayai; dalam nota panjang Whisper boleh
  lari 1–3 s. MMS forced alignment duduk tepat pada onset tenaga vokal → guna FA untuk masa.
- faster-whisper + PyAV baru: `open() got an unexpected keyword argument 'metadata_errors'` → baca
  audio dengan `soundfile` dan hantar numpy array (skrip sudah buat begini).
- Lint `composition_heavy_overlay_count_high` (>~40 radial-gradient/filter) → render boleh jadi hitam.
- `fromTo` berulang pada elemen sama → `immediateRender: false` (kecuali yang pertama).
- `check` `canvas_covered` palsu untuk latar/vignette penuh skrin → root scene latar lutsinar,
  `data-layout-ignore` pada elemen hiasan sahaja.
- Lint `overlapping_gsap_tweens ".code i"` ialah positif palsu (setiap huruf satu tween).
- Telemetri HyperFrames: set `HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1` kecuali pengguna setuju.
- Lint `duplicate_media_discovery_risk`: beberapa `<img>` dengan `src` sama (cth. pancaran lampu
  sewarna) → guna `div` dengan `background-image` untuk imej hiasan yang berulang.
- Grid beat HyperFrames ~30 ms lewat berbanding dram; kick lagu ballad/pop selalu jatuh pada
  off-beat ("and") → kesan pada grid 1/8 (`detect_hits.py`), bukan hanya beat.
- Kamera: setiap trek (fx, fy, z, rotX/Y/Z, bump) ialah rantai tween yang **tidak bertindih** — kunci
  baru memendekkan kunci lama (`TR` dalam `build_mv.mjs`). Jangan tambah tween kamera di luar trek.
- Elemen `div` dengan `radial-gradient` + `border-radius` menampakkan tepi elips → beri saiz elips
  eksplisit (`ellipse 50% 100% at …`) supaya gradien pudar tepat di tepi kotak.
- Gegaran: setiap hentakan = jolt → lantun → reda dalam 0.18 s (muat dalam 1/8 beat, tiada tween
  bertindih); ambang kekuatan ≥ 0.42 supaya tidak menggeletar sepanjang masa (~1.4 gegaran/s).
