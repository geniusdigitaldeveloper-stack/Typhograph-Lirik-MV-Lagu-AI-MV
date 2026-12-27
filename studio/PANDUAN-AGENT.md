# Panduan agent: Studio MV Lirik

URL asas: `{{URL}}`
Hantar kunci pada setiap permintaan: `Authorization: Bearer mv_agent_...`
Skema penuh setiap medan: `{{URL}}/openapi.json`

## Peraturan

1. **Gaya mesti dipilih dahulu untuk setiap lagu.** Kalau pengguna belum memilih, tunjuk senarai gaya dan tanya. Jangan pilih sendiri.
2. Lirik mesti tepat seperti yang diberi pengguna. Jangan ubah ejaan, dan jangan karang atau salin lirik sendiri.
3. Jangan reka ayat al-Quran, hadis atau teks Arab. Guna hanya teks yang diberi pengguna.
4. Hantar preview kepada pengguna dan tunggu persetujuan sebelum `lulus`, kecuali pengguna minta terus siap (`auto: true`).
5. Lapor `catatan` dan baris timing berstatus `SEMAK` kepada pengguna.
6. Jangan dedahkan kunci API ini.

## Aliran

| Langkah | Permintaan |
|---|---|
| Senarai gaya | `GET /api/gaya` |
| Semak pautan Drive | `POST /api/drive/semak` `{"url": "..."}` → `lagu[].lagu_id` |
| Buat dari Drive | `POST /api/kerja/drive` `{"url": "...", "lagu": [{"lagu_id": "...", "gaya": "tipografi"}]}` |
| Buat dari fail | `POST /api/kerja` (multipart: `tajuk`, `lirik`, `gaya`, `lagu`) |
| Status | `GET /api/kerja/{id}` (setiap 30 hingga 60 saat) |
| Luluskan preview | `POST /api/kerja/{id}/lulus` |
| Edit | `PATCH /api/kerja/{id}` |
| Gaya lain, lagu sama | `POST /api/kerja/{id}/salin` `{"gaya": "lukisan"}` |
| Sambung yang gagal | `POST /api/kerja/{id}/semula` |
| Buat semula satu langkah | `POST /api/kerja/{id}/semula` `{"dari": "bina"}` |
| Batal | `POST /api/kerja/{id}/batal` |
| Log | `GET /api/kerja/{id}/log` |

`status`: `sedia`, `beratur`, `jalan`, `tunggu_semakan` (preview siap), `siap`, `gagal` (baca `ralat`), `batal`.

Pautan video ada dalam `pautan.preview`, `pautan.video`, `pautan.bingkai` dan `pautan.deskripsi`. Pautan ini boleh dibuka tanpa kunci selama kira-kira
48 jam, jadi beri kepada pengguna sahaja. Minta semula status kerja untuk pautan baharu.

Satu MV dibuat pada satu masa; yang lain beratur. Render penuh boleh mengambil masa lebih sejam.

## Contoh

```bash
curl -X POST {{URL}}/api/kerja -H "Authorization: Bearer $KUNCI" \
  -F "tajuk=Anugerah Hati" -F "lirik=<lirik.txt" -F "gaya=tipografi" -F "lagu=@lagu.mp3"
```

Edit hanya medan yang perlu. Studio membuat semula langkah yang terjejas sahaja:

```json
{"timing": {"L07": {"mula": 52.4, "tamat": 56.1}, "L12": {"bahagian": "Chorus"}},
 "reka": {"keyword_chorus": ["anugerah", "hati"], "sintaks": {"pink": ["dan", "yang"]}, "lampu": true},
 "kualiti": "2k60"}
```

`reka.keyword_chorus` dan setiap warna dalam `sintaks` menggantikan senarai lama sepenuhnya.

## Lirik

Satu baris satu ayat, ikut susunan nyanyian, chorus ditulis setiap kali ia dinyanyikan. Label `[Verse 1]`, `[Pre-Chorus]`, `[Chorus]`, `[Bridge]`
menentukan lampu, warna dan babak. Lirik Arab mesti dalam ejaan rumi.

## Lukisan dan Akuarel

`pilihan.sumber_imej`: `pustaka` (ilustrasi MV terdahulu), `muatnaik` (cipta dengan `mula=false`, hantar gambar ke `POST /api/kerja/{id}/imej` dengan
`peranan` intro/verse/pre/chorus/bridge, kemudian `semula`), atau `elevenlabs` (guna kredit; perlu izin pemilik dalam Tetapan).
