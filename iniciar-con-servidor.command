#!/bin/bash
# Doble clic en Mac (o ./iniciar-con-servidor.command en Linux): levanta la web en
# http://localhost:3000. Por defecto usa la API local (http://localhost:8080); para una API
# publicada: API_URL=https://... ./iniciar-con-servidor.command (usa la base REAL).
cd "$(dirname "$0")/frontend" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Falta Node.js. Instala la versión LTS desde https://nodejs.org/ y vuelve a abrir este archivo."
  read -r -p "Presiona Enter para cerrar."
  exit 1
fi
if [ ! -d node_modules ]; then
  echo "Instalando dependencias, la primera vez tarda unos minutos..."
  npm install || { read -r -p "Presiona Enter para cerrar."; exit 1; }
fi
( sleep 8; open http://localhost:3000 2>/dev/null || xdg-open http://localhost:3000 2>/dev/null ) &
npm run servidor
