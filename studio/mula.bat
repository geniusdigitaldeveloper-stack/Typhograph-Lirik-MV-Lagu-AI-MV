@echo off
rem Windows: pasang (kali pertama) dan mula studio
chcp 65001 >nul
cd /d "%~dp0"
where py >nul 2>nul || (echo Pasang Python 3.12 dahulu. Lihat README. & pause & exit /b 1)
where node >nul 2>nul || (echo Pasang Node.js 22 dahulu. Lihat README. & pause & exit /b 1)
where ffmpeg >nul 2>nul || (echo Pasang FFmpeg dahulu. Lihat README. & pause & exit /b 1)
if not exist .venv\siap (
  echo Memasang keperluan, kali pertama sahaja, beberapa minit...
  py -3 -m venv .venv || goto gagal
  .venv\Scripts\python -m pip install -q torch torchaudio || goto gagal
  .venv\Scripts\python -m pip install -q -r requirements.txt || goto gagal
  echo ok> .venv\siap
)
.venv\Scripts\python -X utf8 studio.py %*
pause
exit /b
:gagal
echo Pemasangan gagal. Baca mesej di atas.
pause
exit /b 1
