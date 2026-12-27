#!/usr/bin/env bash
# Pasang studio pada server sewa (VPS) Ubuntu 24.04 sebagai satu link HTTPS tetap. Jalankan sebagai root:
#   curl -fsSL https://raw.githubusercontent.com/geniusdigitaldeveloper-stack/Typhograph-Lirik-MV-Lagu-AI-MV/main/studio/pasang-server.sh | bash
# Domain sendiri (pilihan):  ... | bash -s -- mv.domain-anda.com
# Jalankan semula arahan yang sama untuk kemas kini. Lagu, video dan kunci dalam /srv/studio-mv tidak disentuh.
set -euo pipefail

utama() {
  local repo=${STUDIO_REPO:-https://github.com/geniusdigitaldeveloper-stack/Typhograph-Lirik-MV-Lagu-AI-MV.git}
  local app=/opt/studio-mv data=/srv/studio-mv rumah=/home/studio domain=${1:-} ip nod unit=/etc/systemd/system/studio-mv.service
  local tanda="# Studio MV Lirik (pasang-server.sh)"
  gagal() { echo "GAGAL: $*" >&2; exit 1; }
  langkah() { echo; echo "== $*"; }
  sebagai() { runuser -u studio -- env HOME=$rumah PATH="$rumah/.local/bin:$nod:/usr/local/bin:/usr/bin:/bin" "$@"; }

  [ "$(id -u)" = 0 ] || gagal "jalankan sebagai root."
  command -v apt-get >/dev/null || gagal "perlu Ubuntu 24.04."
  /usr/bin/python3 -c 'import sys; sys.exit(not (3, 11) <= sys.version_info[:2] <= (3, 13))' || gagal "perlu Python 3.11 hingga 3.13. Pilih Ubuntu 24.04."
  [ "$(awk '/MemTotal/ {print int($2 / 1048576)}' /proc/meminfo)" -ge 14 ] || echo "Amaran: RAM kurang daripada 16 GB. Render mungkin gagal."
  [ -d $app/studio/.venv ] || [ "$(df --output=avail -BG / | tail -1 | tr -dc 0-9)" -ge 20 ] || gagal "perlu ruang kosong 20 GB."
  # Jangan ganggu laman lain: Caddyfile yang bukan milik studio atau bukan lalai tidak ditulis ganti
  if [ -s /etc/caddy/Caddyfile ] && ! grep -qF "$tanda" /etc/caddy/Caddyfile && ! grep -q "Hello, world\|/usr/share/caddy" /etc/caddy/Caddyfile; then
    gagal "server ini sudah ada laman lain (Caddy). Guna server kosong."
  fi

  langkah "1/5 Program asas"
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -q
  apt-get install -y -q --no-install-recommends ca-certificates curl git ffmpeg python3-venv fonts-liberation caddy \
    libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 \
    libgbm1 libasound2t64 libpango-1.0-0 libcairo2
  if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
    apt-get install -y -q nodejs
  fi
  nod=$(dirname "$(readlink -f "$(command -v node)")")

  langkah "2/5 Studio"
  id studio >/dev/null 2>&1 || useradd --create-home --shell /bin/bash studio
  install -d -o studio -g studio -m 700 $data
  install -d -o studio -g studio $app
  if [ -d $app/.git ]; then sebagai git -C $app pull --ff-only -q; else sebagai git clone -q --depth 1 --branch main "$repo" $app; fi

  langkah "3/5 Keperluan AI (beberapa GB, ambil masa)"
  if [ ! -f $app/studio/.venv/siap ] || [ $app/studio/requirements.txt -nt $app/studio/.venv/siap ]; then
    sebagai /usr/bin/python3 -m venv $app/studio/.venv
    sebagai $app/studio/.venv/bin/pip install -q torch torchaudio --index-url https://download.pytorch.org/whl/cpu
    sebagai $app/studio/.venv/bin/pip install -q -r $app/studio/requirements.txt
    sebagai touch $app/studio/.venv/siap
  fi
  (cd $rumah && sebagai npx --yes "$(sed -n 's/^HYPERFRAMES = "\([^"]*\)".*/\1/p' $app/studio/app/tetapan.py)" browser ensure)

  langkah "4/5 Claude Code"
  [ -x $rumah/.local/bin/claude ] || (cd $rumah && sebagai bash -c 'curl -fsSL https://claude.ai/install.sh | bash') ||
    echo "Amaran: Claude Code tidak dapat dipasang. Studio masih boleh diguna dengan API key atau tanpa Claude."

  langkah "5/5 Link"
  if [ -z "$domain" ]; then
    ip=$(curl -4fsS https://api.ipify.org) || gagal "IP server tidak dapat dikesan."
    domain=studio.${ip//./-}.sslip.io
  fi
  printf '%s\n' "$tanda" "$domain {" "    reverse_proxy 127.0.0.1:8765" "}" > /etc/caddy/Caddyfile
  # StandardOutput=null: pautan yang mengandungi kunci pemilik tidak masuk ke log sistem
  cat > $unit <<UNIT
[Unit]
Description=Studio MV Lirik
After=network-online.target
Wants=network-online.target

[Service]
User=studio
WorkingDirectory=$app/studio
Environment=PATH=$rumah/.local/bin:$nod:/usr/local/bin:/usr/bin:/bin
Environment=STUDIO_DATA=$data STUDIO_URL=https://$domain HYPERFRAMES_NO_TELEMETRY=1 PYTHONUTF8=1
ExecStart=$app/studio/.venv/bin/python studio.py --tanpa-pelayar
StandardOutput=null
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
UNIT
  if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then ufw allow 80,443/tcp >/dev/null; fi
  systemctl daemon-reload
  systemctl enable -q studio-mv caddy
  systemctl restart studio-mv caddy
  for _ in $(seq 60); do curl -fsS -o /dev/null http://127.0.0.1:8765/sihat 2>/dev/null && break; sleep 1; done
  curl -fsS -o /dev/null http://127.0.0.1:8765/sihat || gagal "studio tidak bermula. Lihat: journalctl -u studio-mv"

  echo
  echo "SIAP. Buka link ini sekali pada setiap telefon / komputer (jangan kongsi, ini kunci pemilik):"
  echo
  echo "  https://$domain/#kunci=$(cat $data/kunci-pemilik.txt)"
  echo
  echo "Claude dengan langganan Pro/Max:  sudo -iu studio .local/bin/claude auth login"
}
utama "$@"  # dalam fungsi: 'curl | bash' yang terputus tidak menjalankan skrip separuh
