# LA TAKABBUR — MV lirik gaya Islamik cerah

Bukan tipografi editor kod. Satu canvas (`style: "islamic"`) dilukis dari masa lagu, **kamera statik**
(bingkai tetap; hanya latar dan watak yang bergerak), **tanpa lampu** (tiada lampu bingkai / lampu chorus):

- Panorama pagi yang cerah: langit biru lembut → krim, awan berarak, kawanan burung melintas, mandala
  girih 12 lipatan emas-putih berputar perlahan sebagai lingkaran di belakang kubah, dikelilingi kelopak
  yang digerakkan spektrum FFT sebenar.
- Masjid putih: kubah bawang berjalur emas dengan bulan sabit, dua kubah sisi, dua menara, serambi
  gerbang runcing berkisi mashrabiya, pintu utama (iwan) bermuqarnas, friz bintang; bandar kubah jauh
  dalam kabus; kolam pantulan yang memantulkan masjid (beralun ikut bass) dengan pancutan air;
  pokok kurma berayun; jubin zellige bintang 8 di tebing depan; debu emas.
- Lirik: serif Cormorant Garamond di langit, setiap perkataan muncul pada onset vokal; garis emas di
  bawah perkataan yang dinyanyi; chorus: keyword emas ×1.34 + pop + denyut downbeat, pancutan air
  menari ikut kick/snare, mandala berputar lebih laju; 1–2 baris sahaja; nama bahagian di atas.
- **Jangan mengumpat**: watak tanpa wajah (bertudung / berkopiah + sampin) — seorang berbisik kepada
  kawannya, awan gelap berduri meluncur ke arah orang yang diumpat (tunduk, menitis air mata), cop merah
  bulat berpalang + reben "JANGAN MENGUMPAT", awan pecah, mereka berbaik (hati emas). Besar dalam
  instrumental (dengan Al-Hujurat 49:12 / Luqman 31:18), kecil di tebing sepanjang verse/pre-chorus/bridge.

```bash
npm run build && npm run check
npx --yes hyperframes@0.10.23 render --start 80 --end 100 --quality looks -o renders/preview_la-takabbur_80-100s.mp4
HYPERFRAMES_RENDER_DETACHED=1 npm run render:4k
```

Lagu tidak disimpan dalam repo: letak fail asal di `assets/song.mp3`.
