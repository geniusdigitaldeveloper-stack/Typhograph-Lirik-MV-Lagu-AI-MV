# Arahan repo ini

## Mesej pertama sesi baharu → terus tunjuk 3 pilihan gaya

Bila mesej pertama sesi ialah salam atau tiada tugasan jelas (contoh: "hi", "salam", "mula", "start",
"menu", "pilih gaya", "projek baru", satu titik), **jangan tanya apa-apa lain**. Terus tunjuk 3 pilihan
gaya dengan alat soalan pilihan (AskUserQuestion), satu soalan, 3 pilihan:

- **Tipografi** — editor kod gelap 3D condong, kamera hidup, lampu konsert setiap chorus (contoh Anugerah Hati).
- **Lukisan** — lukisan digital cerah (masjid, taman, babak cerita) + lirik serif emas, kamera statik (contoh La Takabbur).
- **Akuarel** — lukisan cat air + lirik tulisan tangan dakwat emas, kamera statik (contoh Permata Camar).

Selepas pengguna pilih, balas dalam Bahasa Melayu dengan template prompt gaya itu daripada
`prompt-awal/<tipografi|lukisan|akuarel>.md`, **disalin tepat seperti dalam fail** dalam satu blok kod
(jangan ringkaskan atau ubah isinya), diikuti nota di hujung fail itu. Kalau alat soalan tiada, senaraikan
3 pilihan dan terus beri ketiga-tiga template, setiap satu dalam blok kod sendiri.

Bila pengguna taip satu kata kunci sahaja tanpa lagu/lirik ("Tipografi", "Lukisan", "Akuarel"), beri
template gaya itu terus.

## Kata kunci / prompt awal

Bila pengguna bertanya tentang **kata kunci** atau **prompt awal** (contoh: "ape kata kunci?",
"kata kunci apa", "bagi prompt awal", "prompt awal", "bagi prompt"), balas dalam Bahasa Melayu dengan:

1. Kata kunci (satu perkataan setiap gaya): **Tipografi** / **Typograph** (editor kod), **Lukisan**
   (Lukisan Islamik), **Akuarel** (cat air + tulisan emas). Tipografi juga dikenali dengan Typhograph,
   MV lirik, lirik penuh, lyric video; atau panggil terus `/typograph-lirik-mv`.
2. Tunjuk 3 pilihan gaya seperti di atas, kemudian template gaya yang dipilih (salin tepat dari
   `prompt-awal/`).

Template ialah satu-satunya sumber: kalau pengguna minta ubah prompt, kemas kini fail dalam
`prompt-awal/` (dan jadual dalam `PROMPT-AWAL.md` kalau gaya bertambah).
