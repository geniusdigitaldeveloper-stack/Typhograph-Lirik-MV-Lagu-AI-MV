# LA TAKABBUR — MV lirik gaya Islamik cerah (ilustrasi lukisan)

Bukan tipografi editor kod. Satu canvas (`style: "painted"`) di atas ilustrasi lukisan yang cerah,
**kamera statik**, **tanpa lampu** (tiada lampu bingkai / lampu chorus) — pilihan pengguna.

- Babak (`assets/scenes/`, dijana AI melalui ElevenLabs, 3840×2160): masjid putih dengan kolam pantulan
  (intro, Rangkap 1, Bridge), serambi gerbang (Pre-Chorus), taman Andalusia dengan pancutan air (Chorus,
  Final Chorus), babak mengumpat (Rangkap 2) dan berbaik semula (dari L28). Silang-pudar antara babak.
- Hidupan: debu emas, burung putih melintas, kilauan air di kolam, kelopak mawar dalam chorus.
- Lirik: serif Cormorant Garamond di langit, setiap perkataan naik pada onset vokal; garis emas di bawah
  perkataan yang dinyanyi; chorus: keyword emas dibesarkan + pop; 1–2 baris; nama bahagian di atas.
- Intro: tajuk "لَا تَكَبُّر · LA TAKABBUR" (12.6–20 s), babak bisikan + cop merah **JANGAN MENGUMPAT**
  (20–27 s), berbaik + Al-Hujurat 49:12 dan terjemahan (27–33 s).

```bash
npm run build && npm run check
npx --yes hyperframes@0.10.23 render --start 80 --end 100 --quality looks -o renders/preview_la-takabbur_80-100s.mp4
HYPERFRAMES_RENDER_DETACHED=1 npm run render:4k
```

Lagu tidak disimpan dalam repo: letak fail asal di `assets/song.mp3`.
