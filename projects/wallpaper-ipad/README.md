# Wallpaper iPad — gaya Typograph

Wallpaper lock screen + home screen dalam gaya MV lirik repo ini: editor kod 3D condong, warna syntax,
kursor bercahaya, bar kaca + garis cahaya, pantulan, bokeh, pancaran lampu pentas, lampu bingkai dengan
dua komet, dan kelopak mawar (dari `berbunga-kembali`).

| Fail (dalam `renders/`, tidak di-commit) | Isi |
|---|---|
| `typograph-ipad-lockscreen-4k.png` / `.jpg` | Lock screen: "Typograph" ditaip, kod di atas, ruang jam di bahagian atas |
| `typograph-ipad-homescreen-4k.png` / `.jpg` | Home screen: editor jauh + kabur (playlist 4 lagu), spectrum di bawah — tenang untuk ikon |
| `typograph-ipad-lockscreen-live-4k60.mp4` | Live lock, loop 15 s: tajuk 4 lagu ditaip bergilir (`Typograph` → `Kau Milik Hatiku` → `Masih Menanti` → `Akhirnya Kau Mengerti` → `Berbunga Kembali`), palet warna ikut projek setiap lagu |
| `typograph-ipad-homescreen-live-4k60.mp4` | Live home, loop 12 s: kamera orbit perlahan, bokeh, lampu, kelopak, spectrum |

Saiz: nisbah 1920×1080 (16:9), output 4K 3840×2160. Video: 60 fps, H.264 High, BT.709, loop
tanpa sambungan (frame terakhir bersambung terus ke frame pertama).

## Jana semula

```bash
cd projects/wallpaper-ipad
node render.mjs still lock 2.4 renders/typograph-ipad-lockscreen-4k.png 2   # 2 = 4K
node render.mjs still home 3   renders/typograph-ipad-homescreen-4k.png 2
node render.mjs live  lock renders/typograph-ipad-lockscreen-live-4k60.mp4 60 3
node render.mjs live  home renders/typograph-ipad-homescreen-live-4k60.mp4 60 3
```

`index.html?scene=lock|home&t=<saat>` — semua gerakan dikira dari masa (`renderAt(t)`), berkala dalam
tempoh loop, jadi setiap frame boleh dijana semula tepat. Live lock ≈ 12 min, live home ≈ 9 min pada 4 CPU.
