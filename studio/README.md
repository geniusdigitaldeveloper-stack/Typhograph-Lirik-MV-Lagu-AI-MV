# Studio MV Lirik

Laman web + API untuk menjana MV lirik daripada lagu sendiri. Pilih gaya, masukkan lagu (tajuk + lirik + MP3, atau pautan Google Drive), semak
preview, kemudian render video penuh. Setiap gaya dibina dengan skrip skill `typograph-lirik-mv` dan tetapan projek contoh dalam repo ini.

| Gaya | Seperti MV | Kualiti asal |
|---|---|---|
| Tipografi | Anugerah Hati | 4K 30fps |
| Tipografi Mawar | Berbunga Kembali | 2K 60fps |
| Tipografi Cerah (ada pilihan TikTok 9:16) | Masih Menanti | 4K 30fps |
| Audio Spectrum | Akhirnya Kau Mengerti | 2K 50fps |
| Lukisan | La Takabbur | 4K 30fps |
| Akuarel | Permata Camar | 4K 30fps |

## Cara paling mudah: aplikasi di GitHub

Tiada pemasangan dan tiada komputer yang perlu dibiarkan hidup. Laman dibuka dari telefon, tablet atau PC; GitHub Actions menjana MV dengan enjin dan skrip
yang sama. Percuma untuk repo public.

**Sediakan sekali sahaja**

1. **Settings → Pages → Source**: pilih **GitHub Actions**. Kemudian **Actions → Studio laman → Run workflow**. Laman: `https://<pemilik>.github.io/<repo>/`
2. Buka laman dan ikut langkah pada skrin untuk membuat token GitHub (kebenaran **Contents: Read and write**, repo ini sahaja).
3. Sambungkan Claude melalui **Tetapan** dalam laman: jalankan `claude setup-token`, simpan hasilnya sebagai secret `CLAUDE_CODE_OAUTH_TOKEN`. Pilihan lain ialah secret `ANTHROPIC_API_KEY`.
4. Pada telefon, pilih **Add to Home Screen** / **Install app** dalam menu pelayar. Untuk peranti lain, guna **Tetapan → Salin link masuk**.

**Perkara penting**

- Repo public: lagu, lirik, preview dan video boleh dilihat dan dimuat turun oleh sesiapa.
- Lagu dan lirik disimpan dalam branch `studio-data`, folder `lagu/`. Video akhir berada dalam **Releases**.
- Setiap MV mempunyai had 6 jam. Kualiti lalai ialah 1080p; 2K dan 4K boleh dipilih tetapi lebih lama.
- Token dan link masuk memberi kuasa menulis ke repo. Jangan kongsi. Batalkan di **GitHub → Settings → Developer settings → Personal access tokens**.
- **Google Drive**: pilih gaya, tekan **Auto: link Google Drive** dan tampal link folder (lihat bahagian 5). Lagu yang dipilih disalin ke repo; link folder tidak disimpan.
- Aplikasi yang sudah dipasang mengemas kini dirinya sendiri selepas setiap perubahan di `main`, dan token kekal. Ikon pada skrin utama iPhone / iPad tidak bertukar sendiri; buang dan tambah semula aplikasi jika logo berubah.
- API key untuk agent hanya ada dalam studio yang dipasang sendiri (bahagian di bawah).

Fail berkaitan: `studio/awan.py` (enjin dalam Actions), `studio/web/awan.js` (laman), `.github/workflows/studio-*.yml`.

## Server sewa (VPS)

Satu arahan pada Ubuntu 24.04 memasang studio penuh dengan link HTTPS tetap. Lihat arahan di bahagian atas [pasang-server.sh](pasang-server.sh).

## 1. Pasang pada komputer sendiri

Perlu: komputer atau VPS 64-bit, RAM 16 GB, ruang kosong 20 GB, dan tiga program:

- **Python 3.11 hingga 3.13**: <https://www.python.org/downloads/>
- **Node.js 22**: <https://nodejs.org/>
- **FFmpeg**: Windows `winget install Gyan.FFmpeg`, macOS `brew install ffmpeg`, Ubuntu `sudo apt install ffmpeg`

Muat turun repo ini (butang hijau **Code**, kemudian **Download ZIP**), atau:

```bash
git clone https://github.com/geniusdigitaldeveloper-stack/Typhograph-Lirik-MV-Lagu-AI-MV.git
```

Skill sudah ada dalam repo, di `.claude/skills/typograph-lirik-mv`. Studio menggunakannya terus dari situ, jadi tiada pemasangan berasingan.

## 2. Mula

Windows: klik dua kali `studio/mula.bat`. macOS / Linux:

```bash
./studio/mula.sh
```

Kali pertama mengambil masa kerana keperluan dan model audio (beberapa GB) dimuat turun. Pelayar akan terbuka dan terus masuk. Pautan masuk juga dipaparkan
di terminal; ia mengandungi kunci pemilik, jadi jangan kongsi.

## 3. Sambungkan Claude

Claude memadankan lirik dengan vokal, memilih keyword dan warna, memilih atau menulis babak, dan menulis deskripsi YouTube. Pilih satu cara dalam **Tetapan → Claude**:

**Langganan Claude Pro atau Max (tiada bayaran API)**

1. Pasang [Claude Code](https://claude.com/claude-code) pada komputer yang menjalankan studio. Di Windows, guna pemasang rasmi, bukan npm.
2. Buka terminal, jalankan `claude auth login` dan log masuk dengan akaun langganan anda.
3. Mula semula studio. Dalam **Tetapan → Claude**, pilih **Langganan Claude Pro atau Max**, kemudian **Semak dan guna langganan**.

Penggunaan dikira dalam had langganan anda. Jika had dicapai, kerja berhenti dengan mesej jelas dan boleh disambung selepas had diset semula. Studio tidak
membaca maklumat log masuk anda dan tidak bertukar kepada API key secara senyap. Cara ini untuk kegunaan sendiri; jika studio digunakan oleh orang lain
atau dijadikan servis, guna API key. Cara ini tidak disokong dalam Docker.

**API key (bayar ikut penggunaan)**

1. Buka <https://platform.claude.com> dan daftar. Bayarannya berasingan daripada langganan Claude.
2. Menu **Billing**: tambah kredit.
3. Menu **API keys**: **Create Key**, beri nama, salin kunci `sk-ant-...`. Ia dipaparkan sekali sahaja.
4. Dalam studio: **Tetapan → Claude → API key**, tampal, **Uji dan simpan**.

Model lalai untuk API key memerlukan tempoh simpanan data 30 hari pada akaun API.

**Tanpa Claude**

MV masih boleh dijana dengan pilihan ringkas daripada MV terdahulu.

Tukar model dengan pemboleh ubah persekitaran `STUDIO_CLAUDE_MODEL`. Tanpanya, cara langganan menggunakan model lalai pelan anda.

## 4. URL + API key untuk agent AI

Agent perlu sampai ke studio melalui internet. Pilih satu:

**a) Cuba dahulu (URL sementara).** Pasang [cloudflared](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/), kemudian:

```bash
./studio/mula.sh --tunnel
```

(Windows: `studio\mula.bat --tunnel`.) URL `https://....trycloudflare.com` dipaparkan dan **berubah setiap kali studio dimulakan**.

**b) URL tetap.** Buat Cloudflare Tunnel dengan domain sendiri yang menghala ke `http://localhost:8765`, kemudian isi URL itu dalam **Tetapan**.

**c) VPS yang sentiasa hidup.** Salin `TUNNEL_TOKEN=...` dan `STUDIO_URL=https://mv.domain-anda.com` ke `studio/.env`. Dalam Cloudflare, halakan domain ke `http://studio:8765`.

```bash
docker compose -f studio/docker-compose.yml --profile tunnel up -d --build
```

Kemudian **Tetapan → Akses untuk agent AI → Buat API key agent**, dan salin arahan yang dipaparkan ke dalam agent. Panduan penuh agent:
`GET /api/panduan` (sumber: [PANDUAN-AGENT.md](PANDUAN-AGENT.md)); skema: `/openapi.json`.

| | Pemilik | Agent |
|---|---|---|
| Buat, edit, lulus, muat turun MV | ya | ya |
| Padam MV, tetapan, API key | ya | tidak |
| Guna kredit ElevenLabs | ya | hanya jika dibenarkan |

Akses agent boleh dibatalkan bila-bila masa dalam Tetapan. Semua API memerlukan kunci, dan kunci agent disimpan sebagai hash sahaja.

## 5. Google Drive

Kongsi folder atau fail sebagai **Sesiapa yang mempunyai pautan**. Dalam satu folder, letak lagu dan lirik dengan nama yang sama:

```
Lagu Saya/
  Anugerah Hati.mp3
  Anugerah Hati.txt      (.txt, .docx atau Google Doc)
```

Folder dengan beberapa lagu boleh dibuat serentak, dan gaya dipilih untuk setiap lagu.

## 6. Lirik yang memberi hasil terbaik

- Sama tepat dengan yang dinyanyi, satu baris satu ayat. Tulis chorus setiap kali ia dinyanyikan.
- Letak label `[Verse 1]`, `[Pre-Chorus]`, `[Chorus]`, `[Bridge]`. Lampu konsert, warna dan babak mengikut label ini.
- Lirik Arab ditulis dalam ejaan rumi. Tulisan Arab pada intro (gaya Lukisan) diberi oleh pengguna; studio tidak menjana ayat atau hadis.

## 7. Fail dan masalah biasa

Semua lagu, video dan kunci berada dalam `studio/data/` dan tidak masuk ke Git. Video: `studio/data/kerja/<id>/renders/video.mp4`.

| Masalah | Penyelesaian |
|---|---|
| Lirik tidak dapat diselaraskan | Lirik tidak sama dengan nyanyian. Semak ulangan chorus dan susunan rangkap. |
| Satu dua baris lari masa | Buka **Timing lirik**, betulkan baris bertanda jingga, **Simpan timing**. |
| Folder Drive tidak dapat dibuka | Tukar perkongsian kepada **Sesiapa yang mempunyai pautan**. |
| Komputer tertutup semasa render | Mula semula studio; langkah yang terhenti disambung dari awal langkah itu. |
| Render perlahan | Pilih 1080p, atau guna komputer dengan lebih banyak teras CPU. |

Ujian: `studio/.venv/bin/pip install pytest httpx`, kemudian `studio/.venv/bin/python -m pytest studio/ujian`.
