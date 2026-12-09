#!/usr/bin/env bash
# Muatkan MV ke bawah had saiz fail (cth. "hantar fail bawah 400 MB") tanpa usik audio.
#
#   bash fit_size.sh <master.mp4> <keluaran.mp4> [had_MB=400]
#   FIT_PASS=1 bash fit_size.sh ...   # pantas: satu laluan (CRF 18 berhad), ~2.5x lebih cepat
#
# Video dikod semula 2-pass libx264 (preset slow, aq-mode 3 supaya gradien cerah tidak berjalur)
# pada bitrate yang dikira daripada durasi; audio disalin terus (-c:a copy), jadi lagu,
# kelajuan dan timing tidak berubah. Sasaran = 95% daripada had (MB = 1000^2 bait), jadi fail
# juga di bawah had walaupun dibaca sebagai MiB. Gagal dengan kuat jika hasil masih melebihi had.
set -euo pipefail

IN=${1:?master.mp4}
OUT=${2:?keluaran.mp4}
LIMIT_MB=${3:-400}

probe() { ffprobe -v error -select_streams "$1" -show_entries "$2" -of default=nw=1:nk=1 "$IN" | head -1; }
DUR=$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$IN")
ABPS=$(probe a:0 stream=bit_rate); [[ "$ABPS" =~ ^[0-9]+$ ]] || ABPS=192000
FPS=$(probe v:0 stream=r_frame_rate)
LIMIT_B=$(( LIMIT_MB * 1000000 ))
IN_B=$(stat -c %s "$IN")

if (( IN_B * 100 <= LIMIT_B * 95 )); then
  echo "fit_size: master sudah ${IN_B} bait (< 95% had) — salin terus"
  cp "$IN" "$OUT"; exit 0
fi

# bitrate video (kbps) = (95% had dalam bit / durasi - audio) * 0.98 (overhead mux)
VK=$(awk -v l="$LIMIT_B" -v d="$DUR" -v a="$ABPS" 'BEGIN { printf "%d", ((l*0.95*8/d) - a) * 0.98 / 1000 }')
GOP=$(awk -v f="$FPS" 'BEGIN { split(f, p, "/"); printf "%d", 2 * p[1] / (p[2] ? p[2] : 1) }')
echo "fit_size: durasi ${DUR}s, audio $((ABPS/1000)) kbps, video sasaran ${VK} kbps, GOP ${GOP}"

TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
if [[ "${FIT_PASS:-2}" == 1 ]]; then
  # CRF berhad: VBV maxrate=VK, bufsize=2*VK → jumlah video <= VK*durasi + bufsize (masih bawah had)
  echo "fit_size: mod pantas satu laluan (crf 18, maxrate ${VK}k)"
  ffmpeg -hide_banner -loglevel error -stats -y -i "$IN" -c:v libx264 -preset medium -crf 18 \
    -maxrate "${VK}k" -bufsize "$((VK*2))k" -pix_fmt yuv420p -profile:v high -g "$GOP" \
    -x264-params aq-mode=3 -c:a copy -movflags +faststart "$OUT"
else
  X264=(-c:v libx264 -preset slow -b:v "${VK}k" -maxrate "$((VK*2))k" -bufsize "$((VK*4))k"
        -pix_fmt yuv420p -profile:v high -g "$GOP" -x264-params aq-mode=3)
  ffmpeg -hide_banner -loglevel error -stats -y -i "$IN" "${X264[@]}" -pass 1 -passlogfile "$TMP/x264" -an -f mp4 /dev/null
  ffmpeg -hide_banner -loglevel error -stats -y -i "$IN" "${X264[@]}" -pass 2 -passlogfile "$TMP/x264" \
    -c:a copy -movflags +faststart "$OUT"
fi

OUT_B=$(stat -c %s "$OUT")
echo "fit_size: ${OUT} = ${OUT_B} bait ($(awk -v b="$OUT_B" 'BEGIN { printf "%.1f", b/1e6 }') MB)"
if (( OUT_B > LIMIT_B )); then echo "fit_size: MELEBIHI had ${LIMIT_MB} MB" >&2; exit 1; fi
