@echo off
cd /d "%~dp0"
echo Menjalankan SIG Kebencanaan pada http://localhost:8000
echo Tekan Ctrl+C pada jendela ini untuk menghentikan server.
start "" http://localhost:8000
python -m http.server 8000
pause
