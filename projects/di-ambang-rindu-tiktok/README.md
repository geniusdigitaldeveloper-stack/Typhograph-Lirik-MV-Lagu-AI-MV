# Di Ambang Rindu — klip TikTok (menegak)

Klip TikTok daripada MV `../di-ambang-rindu` (tema cerah, gaya kod): **1080×1920, 50 fps**,
dari `// pre-chorus` (baris 18 dalam editor) hingga hujung instrumental, betul-betul sebelum
lirik "Bunga" (baris 37).

| | Masa lagu |
|---|---|
| Mula klip | 1:22.25 (downbeat sebelum "Ku pendam segala duka", 1:23.93) |
| Tamat klip | 3:04.25 (sebelum "Bunga yang gugur…", 3:04.38) |
| Durasi | 102.0 s |

- `assets/` dan `lyrics/` ialah symlink ke projek YouTube — timing, beat, fon dan latar yang sama.
- Komposisi ialah lagu penuh dalam format menegak; klip diambil dengan `render --start/--end`.
- Kamera lebih dekat daripada versi YouTube tetapi masih menunjukkan ~3 perkataan
  (`camera.shots` z lebih kecil, `camera.lead` 270, `layout` PIVOT 360/900): perkataan yang
  dinyanyi di kanan tengah, perkataan sebelumnya di kiri, baris di atas butang TikTok.
- Audio: lagu asal dipotong pada titik di atas; fade 0.03 s masuk dan 0.5 s keluar sahaja
  supaya tiada klik.

```bash
export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1
npm run build
npm run render:tiktok    # ~30–40 min pada 4 CPU
npm run fade             # → renders/di-ambang-rindu_tiktok_1080x1920_50fps.mp4
```
