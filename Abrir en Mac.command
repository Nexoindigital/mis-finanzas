#!/bin/bash
# Abre Mis Finanzas en esta computadora (Mac). Deja esta ventana abierta mientras usas la app.
cd "$(dirname "$0")"
PORT=8484
echo "Iniciando Mis Finanzas en http://localhost:$PORT"
echo "Para cerrar: cierra esta ventana o presiona Control + C."
(sleep 1; open "http://localhost:$PORT") &
python3 -m http.server $PORT --bind 127.0.0.1
