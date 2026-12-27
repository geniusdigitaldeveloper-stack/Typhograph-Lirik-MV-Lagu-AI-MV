---
name: typograph-lirik-mv
description: Typograph / Tipografi lyric music video (MV lirik) in the dark 3D code-editor style, plus two saved painted styles (one-word keywords "Lukisan" = Lukisan Islamik, "Akuarel" = Cat Air Emas), built with HyperFrames. Use whenever the request says "Lukisan", "Akuarel", "Lukisan Islamik", "Cat Air Emas", or the request says "Typograph", "Typhograph", "Tipografi", "typography lyric video", "MV lirik", "lirik penuh", "lyric video" or asks for lyrics typed like code on a tilted editor (syntax colours, caret, glowing bar, reflection, bokeh), a moving camera that focuses on every word, concert stage lighting and music-reactive camera shake in every chorus, for YouTube 1920x1080 or vertical 1080x1920. Covers vocal-synced timing from a song + exact lyrics, the visual style, the preview-first workflow and the final render.
---

# Typograph / Tipografi — MV lirik gaya editor kod (HyperFrames)

Lirik ditaip baris demi baris ke dalam **editor kod gelap yang condong dalam 3D**, ikut vokal,
dengan warna syntax, kursor bercahaya, bar kaca + garis cahaya pada baseline, pantulan teks,
bokeh berwarna, popup autocomplete, minimap kod dan panel TERMINAL di outro. Chorus bertukar jadi
pentas konsert: lampu menyapu, laser, kilat dan kamera bergegar ikut dram; tepi frame bercahaya sepanjang lagu.
Gaya penuh (nombor tepat): `references/gaya-visual.md`. Aliran timing: `references/timing-lirik.md`.

## 3 gaya tersimpan — kata kunci satu perkataan

Pengguna pilih gaya dengan **satu perkataan**: **Tipografi** (atau Typograph), **Lukisan**, **Akuarel**.

| Kata kunci | Gaya | Rupa | Bina |
|---|---|---|---|
| **Tipografi** | Typograph (lalai) | editor kod gelap 3D, kamera hidup, lampu konsert + gegaran setiap chorus, lampu bingkai | `build_mv.mjs` (peraturan di bawah) |
| **Lukisan** | Lukisan Islamik | ilustrasi lukisan digital cerah (masjid, serambi, taman, babak cerita) + lirik serif Cormorant naik ikut vokal, garis emas; kad tajuk Arab, cop, ayat | `"style": "painted", "preset": "lukisan-islamik"` — contoh `projects/la-takabbur` |
| **Akuarel** | Cat Air Emas | lukisan cat air + lirik tulisan tangan dakwat emas ditulis kiri→kanan ikut vokal (kilauan mata pena), keyword maroon; kad logo/jenama | `"style": "painted", "preset": "cat-air-emas"` — contoh `projects/permata-camar` |

Dua gaya lukisan: **kamera statik, tiada lampu bingkai, tiada lampu chorus** (pilihan pengguna) — peraturan
4, 7, 7b di bawah hanya untuk Typograph. Enjin sama (`painted_stage.js`); bezanya lukisan, animasi lirik dan
fon. Preset (`presets/*.json`) beri `style`, `background`, `look` (lyrics/fx), `fonts` (disalin dari
`presets/fonts/` jika tiada) dan `imagePrompt` (model, saiz, akhiran prompt, senarai babak) — `mv.config.json`
projek hanya perlu `preset`, `images`, `look.scenes` dan kad (title/seal/captions/brand/quotes); nilai projek
mengatasi preset. Ilustrasi dijana dengan ElevenLabs (minta izin — guna kredit); watak ikut siapa yang lagu
wakili (cth. Permata Camar = semua lelaki). Butiran: bahagian "Ilustrasi lukisan" di bawah.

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
   Vokal sebelum 19.4 s: baris intro dipadatkan (≥ 9 s), tinggal baris tajuk (≥ 2.4 s) atau tiada, secara automatik.
   Penutup pendek (< 11 s selepas lirik akhir) dipadatkan juga. Tiada tetapan perlu diubah.
9. **Timing tak pasti → tandakan SEMAK** dalam `lyrics/SEMAK-TIMING.md` dan beritahu pengguna.
10. **Tunjuk dulu, render kemudian**: (a) jadual contoh timing, (b) preview 15–20 s bahagian verse
   masuk chorus (`render --start --end`). **Jangan render penuh** sehingga pengguna setuju.
11. Saiz YouTube 1920×1080 @30fps (gaya sama dengan rujukan menegak; hanya saiz berbeza).

## Gaya alternatif: lurus + cerah→gelap (`mv.config.json` → `look`)

Bila pengguna minta "jangan senget", "latar cerah", "pre-chorus gelap sikit", "chorus terus gelap",
"bass DJ" atau "smooth macam iOS" (contoh: `projects/masih-menanti`):

```json
"look": {"flat": true, "theme": "light-dusk-dark", "bassFx": true, "smooth": true, "chorusZoom": true}
```

- `flat`: tiada rotateX/Y/Z (kamera, handheld = translasi sahaja, gegaran condong ×0.35); syot beza jarak + tinggi.
- `theme`: semua warna = pemboleh ubah CSS pada `#ed-th`; verse `light`, pre-chorus/bridge `dusk`→`dusk2`
  (warna syntax lebih pekat), chorus `dark` dalam 0.2 s pada drop; latar `#bg-light` pudar di atas latar gelap.
- `chorusZoom`: label `// chorus` dibingkai luas (z −400), baris chorus pertama zoom in `expo.out`.
- `bassFx`: pam bingkai setiap beat (kick lebih kuat), glow bass, cincin pada kick kuat, EQ 16 jalur (cermin).
- `smooth`: baris masuk dari blur 9px + y 38 + skala 0.965 (`expo.out` 0.85 s), baris lama mengecil.

### Pink cerah + kelopak mawar (`look.tint` / `look.petals`)

Bila pengguna minta "warna cerah pink", "pink", "bunga mawar" atau "kelopak berterbangan"
(contoh: `projects/berbunga-kembali`):

```json
"look": {"tint": "rose", "theme": "light-dusk-dark", "petals": true, "bassFx": true, "smooth": true, "chorusZoom": true}
```

- `tint: "rose"`: palet syntax rose (nama slot kekal: `blue` = aksen utama pink, `pink` = rose merah,
  `green` = mint, …), halaman blush, chorus wine gelap, glow/kilat/cincin/bar kaca pink. Aset ikut palet:
  `make_bokeh.py $P/assets/bokeh --palette rose` dan `make_lights.py $P/assets/lights --palette rose`.
- `petals`: `python -I $SK/make_petals.py $P/assets/petals` (6 kelopak tajam + 3 kabur, PNG — tiada CSS filter).
  Lapisan jauh 22 + tengah 16 (sepanjang lagu), hujan chorus 18 (hanya dalam tetingkap chorus), depan kamera 5
  (besar, kabur), letupan 22 kelopak dari tengah bingkai pada setiap drop. Setiap kelopak: jatuh (repeat),
  berayun (yoyo), berputar + kibas 3D. Ubah bilangan: `"petals": {"far": 22, "mid": 16, "shower": 18, "front": 5, "burst": 22}`.

Label bahagian dalam `lirik.txt` boleh berbentuk `(Chorus)`, `[Chorus]`, baris biasa `Pre-Chorus` /
`Final Chorus` / `Bridge` / `Rangkap 1`, atau label dengan nota dalam kurungan (`Bridge (Breakdown)`). Rangkap tanpa label selepas chorus kekal chorus — kalau sebenarnya verse,
`build_timing.py ... "S21-28=Verse 3"`.

## Gaya alternatif: Audio Spectrum (Visualizer + Bass) — `"style": "spectrum"`

Bila pengguna minta "Audio Spectrum", "visualizer + bass" atau beri video rujukan meja hitam + spectrum pink +
muncung cecair (contoh: `projects/akhirnya-kau-mengerti`). Satu `<canvas>` dilukis dari masa (`hf-seek`):
meja berkilat perspektif 3D sudut rendah (kamera di kanan memandang kiri, hujung kanan lebih dekat),
spectrum FFT sebenar (garis nipis pink + pantulan), muncung di kiri mencetak huruf cecair (baring, diputar 180°
supaya susunan conveyor konsisten; warna bertukar setiap baris) yang pecah jadi partikel di kanan, lirik
VT323 hijau bercahaya di tepi depan meja (muncul ikut onset setiap perkataan) + pantulan. Chorus: spectrum
lebih tinggi, lebih banyak partikel, gegaran kamera ikut `hits.json`. Instrumental: titisan cecair setiap downbeat.

```bash
python -I $SK/make_spectrum.py song44.wav $P/assets/spectrum.js --fps 50   # FFT, 96 jalur log
node $SK/build_spectrum_mv.mjs $P     # index.html + assets/mvdata.js + assets/stage.js (spectrum_stage.js)
```
Fon `assets/fonts/VT323-Regular.ttf` (OFL). `mv.config.json`: `title`, `fps`, `duration`, pilihan `shots`,
`geometry`, `liquid` (warna), `repeats` (`[{"of": "L13", "words": [[s, e], ...]}]` — ulangan lirik yang
dinyanyi semula, hanya selepas pengguna setuju). Langkah timing, beat dan hits sama seperti di bawah.

## Gaya alternatif canvas: Islamik cerah (`"style": "islamic"`), pensel menulis (`"style": "pencil"`), lukisan (`"style": "painted"`)

Bila pengguna minta "bukan tipografi", "Islamic style", "cerah", "jangan mengumpat", atau "pensel
menulis lirik" / "estetik" (contoh: `projects/la-takabbur`, `projects/permata-camar`). Satu `<canvas>`
dilukis dari masa (`hf-seek`): `canvas_core.js` (kamera bertrek, beat/hits, chorus, lampu bingkai,
susun atur perkataan) + `islamic_stage.js`, `pencil_stage.js` atau `painted_stage.js`.

```bash
python -I $SK/make_spectrum.py song44.wav $P/assets/spectrum.js --fps 30 --bands 48   # rosette / tenaga bass
node $SK/build_canvas_mv.mjs $P     # index.html + assets/{mvdata,core,stage}.js
```
`mv.config.json`: `style`, `fonts` (`[{family, file, weight, style, sample}]`, woff2 OFL dari
`cdn.jsdelivr.net/npm/@fontsource/...`), `chorusKeywords`, `look`, `images` (`[{id, src}]`, cth. logo
`img-logo` + kaligrafi `img-calli`), `instrumentalGap`.
`look`: `camera: "static"` (bingkai tetap — pengguna minta "kamera statik, jangan follow lirik"),
`rim: false` (tiada lampu bingkai), `chorusLights: false` (tiada pancaran/laser/kilat/cincin chorus);
pensel: `cardTitle`, `quote`. **islamic** sentiasa statik dan tanpa lampu (pilihan pengguna).

- **islamic**: panorama pagi cerah — langit + awan + burung, mandala girih berputar di belakang kubah
  (kelopak FFT), masjid putih (kubah bawang, menara, serambi mashrabiya, iwan), kolam pantulan +
  pancutan air (menari ikut hits dalam chorus), pokok kurma, jubin zellige; lirik serif (Cormorant
  Garamond) di langit; babak "jangan mengumpat" (bisikan → awan berduri ke orang yang diumpat → cop
  merah "JANGAN MENGUMPAT" → berbaik, hati emas), kecil di tebing dalam verse dan besar dalam
  instrumental bersama petikan Al-Hujurat 49:12 / Luqman 31:18 (Amiri).
- **pencil**: kertas krim + cat air, kad jurnal bingkai emas; setiap perkataan ditulis pensel (klip
  kiri→kanan sepanjang tempoh nyanyian, hujung pensel ikut huruf); lakaran tepi melukis sendiri;
  camar terbang; kad logo intro/outro; keyword chorus dakwat maroon + pop selepas ditulis (berpaksi kiri).
### Ilustrasi lukisan (`"style": "painted"`) — pilihan bila pengguna kata grafik "buruk", mahu "cantik/estetik"

Lukisan prosedural (islamic/pencil) ditolak pengguna sebagai "buruk" (pokok, masjid "ntah ape2").
Gaya `painted`: latar = **ilustrasi penuh bingkai dijana AI** (ElevenLabs `creative_generate_image`,
`bytedance-seedream-5.5`, `{"aspect_ratio":"16:9","resolution":"3K"}` → 3840×2160; ~164 kredit/imej;
minta izin pengguna dulu kerana guna kredit), simpan sebagai JPEG di `assets/scenes/*.jpg` dan senarai
dalam `images`. Prompt: "bright, airy … painterly / watercolour …, empty sky in upper third, no text,
no watermark" — langit kosong di atas untuk lirik. Watak: tanpa wajah atau wajah lembut, bertudung/berkopiah.
Canvas (`painted_stage.js`) hanya menghidupkan: silang-pudar antara babak, debu emas, kelopak / daun emas
dalam chorus, burung putih melintas, kilauan air dalam kotak, lirik dan kad hiasan. Kamera statik, tiada lampu.

`look`:
- `scenes: [{img, from}]` — `from` = saat, nama bahagian (`"Chorus"`, `"Rangkap 2"`) atau `"L28"`.
- `lyrics: {mode: "serif"|"script", y, size, ink, ink2, kw: [atas, bawah], kwEdge, mist, wrap}` —
  `serif` (Cormorant, perkataan naik + garis emas), `script` (Dancing Script dakwat emas ditulis kiri→kanan
  dengan kilauan mata pena; keyword maroon bertepi emas). `mist` = kabus krim di belakang lirik (boleh dibaca
  atas sebarang lukisan). Baris sebelum yang berbalut dua baris ditolak ke bawah supaya tidak terkeluar.
- `fx: {dust, petals: "chorus", leaf, birds, glints: {imgId: [x0,y0,x1,y1]}}`.
- Kad bertetingkap masa: `title` (Arab + tajuk), `seal` (cop "JANGAN MENGUMPAT"), `captions` (ayat ar/ms/ref),
  `brand` (logo → tajuk → subtajuk skrip → kaligrafi; `logo`, `calli` = id imej), `quotes`; `cornerLogo`, `sectionLabel`.

- Lampu chorus dilukis **sebelum** lirik supaya teks kekal tajam; baris sebelum pudar bersama baris
  aktif bila instrumental panjang menyusul (`gapFade`).
- `backOut(0)` boleh jadi −1e-16 → `createRadialGradient` jejari negatif = `page_error` dalam `check`.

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
6. **Timing + semakan**: `python -I $SK/build_timing.py lirik.txt fa_words.json vocals16k.wav $P/lyrics [L28=246.4]`
   → `timing.json` + `SEMAK-TIMING.md`. **Tunjuk jadual ini kepada pengguna dulu.**
7. **Beat/seksyen**: `npx hyperframes audio song.mp3 --only bpm,beats,downbeats,sections --json` → `$P/lyrics/beats.json`
   (`{bpm, beats, downbeats, sections, duration}`).
8. **Bokeh + lampu**: `python -I $SK/make_bokeh.py $P/assets/bokeh` (6 PNG; jangan guna puluhan div
   radial-gradient) dan `python -I $SK/make_lights.py $P/assets/lights` (kon lampu pentas, 5 warna).
   **Hentakan muzik**: `python -I $SK/detect_hits.py inst.wav $P/lyrics/beats.json $P/lyrics/hits.json`
   (lag grid beat vs dram sebenar + kekuatan kick/snare setiap 1/8 beat — saiz gegaran & denyut lampu).
9. **Jana komposisi**: `node $SK/build_mv.mjs $P` (baca `mv.config.json`: tajuk, leksikon warna syntax,
   `chorusKeywords`, durasi). Fon: `assets/fonts/JetBrainsMono-{400,700}.woff2` (subset Latin — elak ♪ ▶ █).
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
    **2K 60fps** (`--resolution landscape-1440p --fps 60 --workers 3`): ~1.3–1.8 frame/s, lagu 4.5 min ≈ 2.5–3 jam,
    lebih panjang daripada had 2 jam tugas latar. **Sambung render yang terhenti**: frame yang sudah ditangkap
    kekal dalam `renders/work-*/captured-frames/frame_%06d.jpg` (indeks dari 0). Cari frame terakhir yang
    berturutan (N), render baki sahaja `--start N/fps --end <durasi>` (bitrate tinggi, cth. `--video-bitrate 40M`),
    kemudian cantum: `[0:v]trim=end_frame=N,zscale=matrixin=470bg:rangein=full:matrix=709:range=limited,format=yuv420p`
    + `[1:v]` → `concat`, audio terus dari `song.mp3`, `libx264 -crf 18 -maxrate 11M -bufsize 22M` (< 400 MB untuk
    4.5 min) dengan tag `bt709`/`tv`. JPG ialah BT.601 julat penuh: `scale=out_range=tv` sahaja → warna anjak
    kehijauan; guna `zscale` seperti di atas. Sahkan sambungan (PSNR frame baki vs JPG sama indeks ≈ 40 dB) sebelum
    padam `work-*` (~16 GB).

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

## Format menegak (TikTok 1080×1920)

Buat projek berasingan (video YouTube kekal). Dalam `mv.config.json`: `width` 1080, `height` 1920,
`fps` 50, `layout` `{FS:76, LH:138, BOX:96, PIVOT_X:540, PIVOT_Y:860}`, `wrapPx` 880 (baris lirik
dipecah kepada baris seimbang, utamakan pecah selepas tanda baca), `camera` `{lead:0, follow:0.2,
wideShift:0, shots:{...z lebih kecil}}`. Lampu, laser, EQ, rim dan latar ikut saiz bingkai (direka
pada 1920×1080, diskala `SX`/`SY`). Output 1920×1080 tidak berubah. Contoh: `projects/masih-menanti-tiktok`.
Klip: pre-chorus hingga habis chorus; jika ada instrumental selepas chorus, sertakan hingga habis;
jika terus masuk verse, potong di hujung chorus. Render dengan `--start/--end`.
