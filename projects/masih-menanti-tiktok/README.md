# Masih Menanti — klip TikTok (1080×1920, 50fps)

Versi menegak bagi `../masih-menanti` (video YouTube kekal di projek itu). Gaya sama: paparan lurus,
latar cerah → pre-chorus gelap sikit → chorus gelap dengan bass DJ, lampu konsert dan gegaran.

- Klip: **1:21.9 → 2:50.6** (pre-chorus pertama hingga habis chorus pertama). Selepas chorus tiada
  bahagian instrumental; vokal terakhir habis ~2:49.4 dan Verse 3 masuk 2:52.8, jadi potongan dibuat
  pada hujung chorus (audio fade-out 1.2 s).
- Setiap baris lirik dipecah kepada 2 baris (`wrapPx` 880) supaya muat dan jelas di telefon;
  fon 76 px, kamera kekal di tengah baris (`camera.follow` 0.2) dan zoom lebih lembut.
- Timing, beat dan hits disalin dari `../masih-menanti/lyrics/`. Letak lagu di `assets/song.mp3`
  (tidak disimpan dalam repo).

```bash
export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1
npm run build && npm run check
HYPERFRAMES_RENDER_DETACHED=1 npm run render:tiktok
# audio fade in/out, video disalin terus
ffmpeg -i renders/tiktok_raw_1080x1920_50fps.mp4 -c:v copy -af "afade=t=in:d=0.15,afade=t=out:st=87.5:d=1.2" -c:a aac -b:a 256k \
  renders/masih-menanti_tiktok_1080x1920_50fps.mp4
```
