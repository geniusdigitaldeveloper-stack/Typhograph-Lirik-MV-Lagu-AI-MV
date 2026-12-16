# LA TAKABBUR — MV lirik gaya Islamik cerah

Bukan tipografi editor kod. Satu canvas (`style: "islamic"`) dilukis dari masa lagu:

- Latar gading cerah, corak bintang 8 (khatam) emas berputar perlahan, gerbang mihrab emas dengan
  jalur bintang, tiang, medalion, arabesque di sudut, friz jubin teal di lantai, skyline masjid
  dilihat melalui gerbang, tanglung tergantung berayun (cahaya ikut bass), debu emas.
- Rosette 16 kelopak di puncak gerbang digerakkan oleh spektrum FFT sebenar; nama bahagian di tengahnya.
- Lirik: serif Cormorant Garamond, setiap perkataan muncul pada onset vokal; bar cahaya emas di bawah
  perkataan yang dinyanyi; chorus: keyword emas ×1.34 + pop + denyut downbeat; 1–2 baris sahaja.
- **Jangan mengumpat**: watak siluet tanpa wajah berbisik, belon cakap berconteng merah, tanda larangan
  merah, belon pecah, bintang emas (kebaikan). Besar dalam instrumental (dengan Al-Hujurat 49:12 /
  Luqman 31:18), kecil di bawah lirik sepanjang verse/pre-chorus/bridge.
- Chorus: langit keemasan, sinar dari medalion, pancaran cahaya dari atas, garis cahaya dari sudut
  bawah, kilat pada drop, cincin bintang 8 pada setiap baris chorus, gegaran kamera ikut `hits.json`.
- Lampu bingkai emas + komet sepanjang lagu. Kamera fokus pada setiap perkataan.

```bash
npm run build && npm run check
npx --yes hyperframes@0.10.23 render --start 80 --end 100 --quality looks -o renders/preview_la-takabbur_80-100s.mp4
HYPERFRAMES_RENDER_DETACHED=1 npm run render:4k
```

Lagu tidak disimpan dalam repo: letak fail asal di `assets/song.mp3`.
