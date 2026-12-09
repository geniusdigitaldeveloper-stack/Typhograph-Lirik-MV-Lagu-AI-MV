# Timing lirik ikut vokal

Matlamat: setiap perkataan lirik (teks tepat seperti diberi) mendapat masa mula/tamat dari vokal.

## Kenapa tiga alat

| Alat | Guna untuk | Jangan guna untuk |
|---|---|---|
| Demucs `htdemucs` | asingkan stem vokal (16 kHz mono untuk FA) | — |
| Whisper large-v3 | *apa* yang dinyanyi: susunan, ulangan chorus, ad-lib, outro | masa perkataan (lari 1–3 s dalam nota panjang; perkataan pertama segmen tidak tepat) |
| MMS forced alignment (`torchaudio.pipelines.MMS_FA`) | *bila* setiap perkataan bermula | mengesan lirik yang tiada dalam teks |

Ujian pada "Kau Milik Hatiku": masa FA jatuh tepat pada lembah→naik tenaga stem vokal (onset suku kata);
Whisper lebih awal 0.3–2.3 s pada kata seperti *seluruh, bahagia, sepanjang, selamanya*.

## Langkah

1. Transkripsi penuh (campuran asal) → kenal pasti julat baris kasar. Bahagian yang keluar
   "Terima kasih kerana menonton" = Whisper tak dengar; ulang dengan tetingkap 20–25 s.
2. `chunks.json`: 2–4 tetingkap ≤ 90 s, setiap satu dengan julat baris (1-based). Mula tetingkap
   sedikit sebelum vokal; tetingkap boleh bertindih.
3. `force_align.py` → `fa_words.json` (skor 0–1 setiap perkataan).
4. `build_timing.py` → `timing.json` + `SEMAK-TIMING.md`:
   - **SEMAK**: perkataan skor < 0.45 (dengar sekali), atau baris tanpa onset vokal jelas.
   - **INFO**: nota akhir dipegang (`Lnn=saat`, anggaran dari tenaga vokal).
   - `a-b=Nama` (cth. `"21-24=Verse 3"`): tetapkan bahagian rangkap yang lembaran lirik biarkan
     terbuka. Untuk tahu melodi mana, bandingkan kontur pic (librosa pyin, 60 titik/baris) antara
     rangkap: beza median < ~2.5 semiton = melodi sama. "Di Ambang Rindu": rangkap "Bunga yang
     gugur…" (selepas instrumental, bawah `(Chorus)`) = melodi verse (3.4 vs 6.8 ke chorus).
5. Tunjuk jadual kepada pengguna sebelum membina visual; terima pembetulan masa secara manual
   dengan mengedit `timing.json` (medan `words[].start`).

## Format `timing.json`

```json
{"lines": [{"id": "L13", "section": "Chorus", "kind": "chorus", "text": "Kau milik hatiku seorang,",
  "start": 106.26, "end": 111.4,
  "words": [{"text": "Kau", "start": 106.26, "end": 106.5, "score": 0.67}, "…"],
  "confidence": "SEMAK", "flags": ["'seorang,' skor rendah 0.28 (ada onset, dengar sekali)"]}]}
```

`kind`: `verse` | `pre` | `chorus` (Chorus / Final Chorus) — menentukan animasi.
