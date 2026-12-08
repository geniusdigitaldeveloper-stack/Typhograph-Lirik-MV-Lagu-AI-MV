# Gaya visual — Typograph editor kod 3D

Diambil dari video rujukan "Typhograph lirik music" (klip TikTok menegak 576×1024, 27.7 s) dan
diterjemah ke 16:9. Semua nombor di bawah ialah nilai dalam `scripts/build_mv.mjs`; ubah di
`mv.config.json` (`layout`, `palette`, `rowAccents`, `keywordScale`) dan bukannya dalam HTML.

## Ruang & kamera

| Perkara | Nilai |
|---|---|
| Kanvas | 1920×1080, 30 fps (menegak: 1080×1920, kekalkan semua lain) |
| Perspektif | `perspective: 1700px`, origin = titik pivot |
| Pivot (titik fokus baris aktif) | x 760, y 560 |
| Condongan satah | rotateX 19°, rotateY −15°, rotateZ −7° — bernafas ±1.2°/±2° setiap 7.5 s (sine.inOut) |
| Masuk intro | punch scale 0.86 → 1 dalam 6 s (power2.out) |
| Ikut baris | kertas (paper) skrol ke baris baru 0.55 s `power3.inOut`, mula 0.4 s sebelum vokal |
| Ikut kursor | kamera X = max(560, hujungKursor − 900): pan hanya bila baris panjang (sine.inOut) |
| Punch chorus | pada setiap downbeat: scale 1.032 (set 30 ms awal) → 1 dalam 0.5 s |

## Tipografi

- Fon: **JetBrains Mono Bold 700** (`assets/fonts`, OFL), ligatur dimatikan; komen pakai 400.
- Saiz baris: 80 px (dalam satah); kotak baris 100 px; jarak baris 150 px.
- Keyword chorus: ×1.34 saiz, glow lebih kuat, masuk dengan pop `scale 0.2→1 back.out(2.6)`.
- Glow teks: `0 0 2px rgba(255,255,255,.25), 0 0 22px currentColor`.
- Nombor baris: 37 px, #46506b (aktif #a9b8de), di kiri −150 px.

## Warna (syntax + accent biru)

| Peranan | Warna | Contoh perkataan |
|---|---|---|
| Teks asas | putih `#eef3ff` | mula, redup, lagi, milik, masih … |
| Accent utama (kata emosi) | biru `#4fb8ff` | hatiku, cinta, kasih, bahagia, setia, selamanya |
| Kata kunci (keyword) | pink `#ff5fa2` | yang, tiada, takkan, selagi, kerana, untuk |
| Ganti nama | ungu `#b78cff` | kau, engkau, kaulah, kita |
| Kata kerja (fungsi) | hijau `#5ff0a2` | menyapa, percaya, kutemui, menjaga |
| Bilangan / masa | oren `#ffa552` | pertama, hari-hari, satu-satunya, sepanjang |
| Tanda baca | kuning `#ffd54f` | , . |
| Komen | `#5d6a8c` | `// chorus` |
| Accent baris (kursor + garis cahaya) | kitar: biru, pink, hijau, ungu, oren, cyan | |

Leksikon penuh ada dalam `mv.config.json` → `syntax`. Perkataan yang tiada dalam leksikon = putih.

## Elemen editor

- **Bar kaca**: lebar penuh, atas = baseline + 4 px (garis cahaya duduk di kaki huruf seperti rujukan),
  gradien kaca biru 20%→0, sempadan atas 2 px `rgba(165,195,255,.55)` + glow.
- **Garis cahaya (streak)**: elips 840×8 px putih→accent pada bar, mengikut kursor; halo 520×92 px;
  dalam chorus halo berdenyut setiap 2 beat.
- **Pantulan**: `-webkit-box-reflect: below -34px` dengan topeng 42% lutsinar → 30%.
- **Kursor**: 9 px × 0.98 em, warna accent baris + glow; berkelip 0.5 s bila tiada taipan.
- **Popup autocomplete**: 360 px, 5 item (`map() filter() length toString() replace()`, `then() value
  join() slice() play()`, `load() play() tempo …`), ikon ƒ ungu / v biru, pilihan bergerak ikut beat.
  Muncul pada perkataan ke-2 setiap baris ke-3, sentiasa **di bawah** baris aktif (tidak tutup lirik).
- **Minimap**: 64 bar warna-warni di tepi kanan (opacity 0.42) semasa chorus + instrumental,
  skrol perlahan, garis imbasan pada setiap downbeat.
- **Bokeh**: 3 lapisan PNG (jauh/tengah/dekat) × 2 varian A/B yang bertukar (twinkle), parallax drift;
  4 glow besar (biru, cyan, pink, ungu) ikut mood: verse sejuk, chorus biru+pink+ungu, bridge ungu.
  Chorus: medan cahaya berdenyut pada downbeat.
- **Vignette** radial gelap + fade dari/ke hitam (1.6 s) di awal & akhir.

## Lampu chorus (konsert) + gegaran muzik

Semua nilai dalam `build_mv.mjs` (blok `chorus: concert lighting`). Berlaku pada setiap tetingkap
chorus (baris `kind: chorus` yang jaraknya < 8 s digabung; mula 0.9 s sebelum vokal, tamat 1.2 s
selepas baris terakhir). `mv.config.json`: `"lights": false` (matikan) atau `{"shake": 0.5}`.

| Fasa | Bila | Apa |
|---|---|---|
| Pre-roll | mula tetingkap → drop | lampu naik ke 0.4, semua pancaran menghala ke tengah, kilat depan "riser" 0→0.14, vignette 1→0.6 |
| **Drop** | downbeat pertama pada/selepas vokal chorus pertama (Kau → **milik**) | kilat depan 0.85→0 (1.2 s), kilat belakang 0.9, cincin + flare ×1.25, punch 1.085 (1.1 s), gegaran ×1.6, pancaran "buka" 0.45 s `power3.out`, laser kipas penuh |
| Badan chorus | drop → tamat | pancaran menyapu antara 2 sudut setiap 2 bar (`sine.inOut`, bersilang); laser kipas sempit/lebar ±9° setiap 2 bar; wash + tepi skrin tukar warna setiap bar (biru → pink → ungu → cyan); kilauan pepenjuru setiap 2 bar |
| Baris chorus baru | onset vokal − 0.06 s | cincin cahaya (0.2→2.6, 0.85 s) + flare mendatar, pancaran tukar warna A↔B (0.35 s) |
| Tamat | hujung tetingkap | semua pudar 1.6 s, pancaran kembali ke tengah, vignette → 1 |

Reaktif muzik (`lyrics/hits.json`, grid 1/8 beat, kick 35–150 Hz, snare 3–10 kHz, 0..1):

| Kesan | Syarat | Nilai |
|---|---|---|
| Pancaran berdenyut | `max(kick, 0.7·snare, downbeat 0.45) ≥ 0.3` | opacity 0.55+0.45·s → 0.55 (0.32 s) |
| Laser berkelip | snare ≥ 0.45 | 0.45+0.55·snare → 0.1 (0.3 s) |
| Kilat belakang teks | s ≥ 0.6, jarak ≥ 0.75 s | 0.14+0.3·s → 0 (0.4 s) |
| Gegaran kamera | s ≥ 0.42 | kick: hentak ke bawah y 3+13·s^1.5 px; snare: sentak sisi x 3+11·s^1.5 px + condong ≤0.48°; jolt→lantun(−50%)→(+20%)→0 dalam 0.18 s; latar ×0.45 (paralaks) |

Lapisan: latar `#bg-shake` > glow, wash atas (`--wc`), `#bg-lights` (screen: 7 pancaran PNG
1200×1600 berputar pada apeks — 5 di atas, 2 di sudut bawah — + 8 laser dari atas tengah), bokeh,
`#bg-flash`. Depan (editor): `#ed-stage` (gegaran) > kilauan, flare, cincin, vignette, tepi warna
(`--lc`), kilat drop, fade.

## Struktur "kod"

```
1  import { beat } from "./beat";          ← intro, ditaip 17 aksara/s
2  // lirik.ts — mula
3  const tajuk = "TAJUK LAGU";              ← tajuk, berdenyut pada downbeat intro
4  const lagu = await beat.load();          ← popup autocomplete pada "beat."
5
6  // verse 1                                ← label bahagian (bukan lirik), dalam ruang sebelum vokal
7  <lirik baris 1>
…
   // ~ instrumental ~                       ← rehat panjang (>10 s)
…
   // ~ outro ~
   [TERMINAL]  ~/lagu $ npm run play         ← panel outro, bar progres → 100% di hujung lagu
               > slug@1.0.0 play
               tajuk · 267.2 dtk · 48 kHz
```

## Keadaan baris

| Keadaan | Bila | Opacity |
|---|---|---|
| Aktif | 0.4 s sebelum vokal → baris seterusnya bermula | 1 (huruf muncul ikut vokal) |
| Sebelum | baris seterusnya aktif | 0.42 (lirik) / 0.3 (komen) |
| Lama | 2 baris kemudian | 0.035 + blur 4px |
| Hilang | 5 baris kemudian | 0 (filter dibuang) |

## Taipan ikut vokal

Setiap perkataan: mula = onset vokal − 0.06 s; tempoh = min(tempoh nyanyian, n/13 s), sekurang-kurangnya
n/28 s; huruf dibahagi sama rata. Verse: `opacity 0→1, y 16→0, 0.2 s power2.out`.
Chorus: `opacity 0→1, scale 1.6→1, 0.18 s` (keyword: pop back.out).
