#!/usr/bin/env bash
# Linux / macOS / WSL: pasang (kali pertama) dan mula studio
set -e
cd "$(dirname "$0")"
for p in python3 node ffmpeg; do command -v $p >/dev/null || { echo "Pasang $p dahulu. Lihat README."; exit 1; }; done
if [ ! -f .venv/siap ] || [ requirements.txt -nt .venv/siap ]; then
  echo "Memasang keperluan (kali pertama sahaja, beberapa minit)..."
  python3 -m venv .venv
  .venv/bin/pip install -q --upgrade pip
  # Linux: PyTorch versi CPU (jauh lebih kecil). Ada GPU NVIDIA? Set TORCH_INDEX=https://download.pytorch.org/whl/cu128
  if [ "$(uname)" = Linux ]; then .venv/bin/pip install -q torch torchaudio --index-url "${TORCH_INDEX:-https://download.pytorch.org/whl/cpu}"
  else .venv/bin/pip install -q torch torchaudio; fi
  .venv/bin/pip install -q -r requirements.txt
  touch .venv/siap
fi
exec .venv/bin/python studio.py "$@"
