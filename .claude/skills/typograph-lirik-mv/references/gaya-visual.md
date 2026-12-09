# Gaya visual — Typograph editor kod 3D

Diambil dari video rujukan "Typhograph lirik music" (klip TikTok menegak 576×1024, 27.7 s) dan
diterjemah ke 16:9. Semua nombor di bawah ialah nilai dalam `scripts/build_mv.mjs`; ubah di
`mv.config.json` (`layout`, `palette`, `rowAccents`, `keywordScale`) dan bukannya dalam HTML.

## Ruang & kamera — kamera TIDAK PERNAH statik

Pengguna menolak versi "hanya lirik bergerak". Rujukan: kamera menunggang kursor dan **fokus pada
setiap perkataan**, syot bertukar setiap baris, latar bergerak bersama kamera. Semua dalam blok
`camera director` di `build_mv.mjs` (ubah melalui `mv.config.json` → `camera`).

| Perkara | Nilai |
|---|---|
| Kanvas | 1920×1080, 30 fps (menegak: 1080×1920, kekalkan semua lain) |
| Perspektif | `perspective: 1700px`, origin = titik pivot (760, 560) |
| Hierarki | `#ed-stage` (gegaran) › `#ed-punch` (punch beat) › `#ed-cam` (syot: z dolly + rotateX/Y/Z) › `#ed-rig` (handheld + bump perkataan) › `#ed-paper` (fx/fy: titik fokus) |
| **Fokus perkataan** | pada onset setiap perkataan (−0.04 s): kamera "mendarat" — perkataan di tengah skrin (`LEAD` 200 px kanan pivot), 0.28–0.75 s `power3.out`; dolly bump +42 px (keyword chorus +85) 0.1 s lalu reda 0.45 s |
| Syot setiap baris | dikitar ikut jenis: verse `medium → side(dive) → close → low(dive)`; pre-chorus `side → close(dive)`; chorus `close → low(dive) → side → close(dive)` |
| Nilai syot (z, rotX/rotY/rotZ) | medium 150 (18/−14/−7) · close 470 (13/−9/−4) · side 270 (16/−25/−8.5) · low 330 (27/−17/−11) · code 60 · title 400 · label 360 (15/−12/−6) |
| Label bahagian | `// chorus`, `// bridge`, `// ~ instrumental ~`: dibingkai seperti tajuk (syot label, teks #9fb0dc + glow biru), kamera kekal dan push-in +220 hingga baris seterusnya (tiada tarik keluar jika jurang < 4 s) — elak frame kosong sebelum chorus |
| Masuk baris | `r.act` (0.4 s sebelum vokal): 0.6 s `power3.inOut` ke syot baru (baris pertama 3.2 s dari syot pembukaan luas z −560) |
| Dive | baris bertanda dive masuk dari z syot −540 dan menyelam ke syot sepanjang 3 perkataan pertama (`power2.inOut`) |
| Semasa baris dinyanyi | push-in perlahan z +90…+210 dan roll +1.8° / yaw +2.5° (`sine.inOut`) |
| Hujung baris | jika jurang ≥ 0.9 s: tarik keluar (z ≤ −170, tengah baris, lebih condong) supaya seluruh baris kelihatan |
| Instrumental (jurang > 6 s) | orbit perlahan setiap 3.2 s: z −580/−330, yaw −29/−11, roll −14/−5, naik turun 0–2 baris (minimap + popup kelihatan) |
| Handheld | `#ed-rig` berayun sentiasa: rotX ±0.9° (2.9 s), rotY ±1.3° (3.7 s), rotZ ±0.6° (4.3 s) |
| Outro | ke panel terminal 1.4 s, kemudian push-in perlahan hingga habis |
| Kedalaman (DOF) | baris sebelum 0.42 + blur 1.2px; lebih lama 0.1 + blur 3.5px (tekstur) |
| Latar ikut kamera | bokeh 3 lapisan (PNG boleh-jubin) parallax: x 0.07/0.14/0.22 × pan, y 0.03/0.06/0.10 × perjalanan baris, skala dolly 0.12/0.30/0.55 |
| Cahaya bawah perkataan | `.spill` 1240×280 di bawah baseline + kursor + garis cahaya ikut **warna perkataan yang sedang dinyanyi** (`--acc`, 0.2 s) |
| Punch chorus | pada setiap downbeat: scale 1.032 (set 30 ms awal) → 1 dalam 0.5 s; drop 1.085 |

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
- **Minimap**: 64 bar warna-warni dalam satah kertas, di kanan baris terpanjang (opacity 0.42),
  ikut baris aktif; kelihatan semasa chorus + instrumental, skrol perlahan, garis imbasan setiap downbeat.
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

Di luar chorus lampu tidak padam: tahap ambien 0.32 (`"lights": {"ambient": 0.32}`), pancaran
menyapu setiap 4 bar, berdenyut lembut pada downbeat yang kuat, wash atas ikut warna aksen baris.

Lapisan: latar `#bg-shake` > glow, wash atas (`--wc`), `#bg-lights` (screen: 7 pancaran PNG
1200×1600 berputar pada apeks — 5 di atas, 2 di sudut bawah — + 8 laser dari atas tengah), bokeh,
`#bg-flash`. Depan (editor): `#ed-stage` (gegaran) > kilauan, flare, cincin, vignette, tepi warna
(`--lc`), kilat drop, fade.

## Lampu bingkai (sepanjang lagu)

`#fx-rim` di lapisan depan editor (selepas vignette, sebelum kilat/fade; di luar `#ed-stage` jadi
ia tidak bergegar — ia "bingkai" skrin):

| Unsur | Spesifikasi |
|---|---|
| Garisan tepi | 6px, `mask: content-box exclude` (cincin tajam) |
| Jalur lembut | 140px dari setiap tepi (mask 2 gradient linear); isian `--rc` 0.5 + komet |
| Komet | `.rim-spin` 2400×2400 berpusat 960,540, `conic-gradient` 2 komet (ekor `--rc` → kepala putih; pink → putih), putar 90°/bar verse, 180°/bar chorus, ease none |
| Denyut jalur | setiap downbeat (+ beat st ≥ 0.35 dalam chorus) pada t−0.03: 0.7–1.0 → asas 0.45 (verse) / 0.62 (chorus), ≤ 1.1 s |
| Sinaran sudut | 4 `radial-gradient` 1300×950 berpusat di sudut; verse: pasangan pepenjuru bergilir setiap bar; chorus: semua 4; puncak 0.5–1 → 0 dalam ≤ 1.4 s |
| Warna `--rc` | aksen baris verse; dalam chorus ikut wash setiap bar |
| Tahap | masuk 0.4–2.6 s ke 0.85; chorus naik ke 1.0 semasa pre-roll, turun 1.6 s selepas chorus; fade keluar bersama `#ed-fade` |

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
| Sebelum | baris seterusnya aktif | 0.42 (lirik) / 0.3 (komen) + blur 1.2px |
| Lama | 2 baris kemudian | 0.1 + blur 3.5px |
| Hilang | 5 baris kemudian | 0 (filter dibuang) |

## Taipan ikut vokal

Setiap perkataan: mula = onset vokal − 0.06 s; tempoh = min(tempoh nyanyian, n/13 s), sekurang-kurangnya
n/28 s; huruf dibahagi sama rata. Verse: `opacity 0→1, y 16→0, 0.2 s power2.out`.
Chorus: `opacity 0→1, scale 1.6→1, 0.18 s` (keyword: pop back.out).

## Tema `cerah` (light mode) — `"theme": "cerah"`

Tipografi gaya coding yang sama (kamera, taipan ikut vokal, chorus, lampu bingkai), tetapi editor
**light mode** dalam studio terang. Dibuat untuk "Di Ambang Rindu" selepas pengguna menolak rupa
feminin (pink/bunga) dan kartun (pemandangan dilukis): kekal abstrak — kod, grid, cahaya.

| Perkara | Nilai |
|---|---|
| Fon | IBM Plex Mono 700 (lirik), 400 italic (komen), 500 (UI popup/terminal) — `"font"` dalam config |
| Warna | dakwat `#1b2333`; biru `#0050e6` (kata emosi); oren `#cc4a06` (kata kunci); teal `#08786f` (ganti nama); hijau `#1f7f35` (kata kerja); amber `#a85f00` (masa); tanda baca `#8a6400`. Nama peranan `amber`/`teal`/`ink` boleh guna dalam leksikon |
| Teks | bayang terapung `0 16px 18px rgba(20,40,90,.17)` + garis putih 1px; keyword chorus: glow warna sendiri 42% (`color-mix`) |
| Baris aktif | jalur biru lut sinar di **belakang** teks (−14 px, tinggi kotak+28) + penanda 6 px warna aksen di gutter |
| Garis bawah | `#ed-uline` 5 px warna perkataan, `scaleX` ikut kursor (dilukis semasa perkataan dinyanyi, tarik balik bila baris tukar) |
| Grid | `#ed-grid` dalam satah kertas: garisan antara baris (setiap 150 px) + lajur setiap 4 aksara + garis gutter biru, topeng radial; ikut baris aktif |
| Latar | `#f8fafc → #e5eaf1`; kod kabur 3 lapisan (`make_codebg.py`: 24/40/96 px, blur 2.2/4/12) parallax seperti bokeh; 4 glow lembut biru/cyan/oren/teal |
| Chorus | `#bg-tint` kelabu keluli (`#b9c4d2 → #e3e8ef`, 0.92) naik semasa pre-roll; pancaran `deepblue`/`amber`/`white` campuran normal; kilat = white-out |
| Bingkai | sama seperti gelap tetapi jalur `.rf` 0.2, sinaran sudut warna 45%, tepi warna 0.28 |
| Fade | dari/ke `#f5f7fa` (putih), bukan hitam |
