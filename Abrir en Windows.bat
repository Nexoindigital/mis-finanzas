@echo off
REM Abre Mis Finanzas en esta computadora (Windows). Deja esta ventana abierta.
cd /d "%~dp0"
set PORT=8484
start "" http://localhost:%PORT%
py -m http.server %PORT% --bind 127.0.0.1 || python -m http.server %PORT% --bind 127.0.0.1
pause
