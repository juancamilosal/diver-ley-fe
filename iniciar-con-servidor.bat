@echo off
rem Doble clic: levanta la web en http://localhost:3000. Por defecto usa la API local
rem (http://localhost:8080). Para una API publicada: set API_URL=https://... (usa la base REAL).
cd /d "%~dp0frontend"
where node >nul 2>nul
if errorlevel 1 (
  echo Falta Node.js. Instala la version LTS desde https://nodejs.org/ y vuelve a abrir este archivo.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Instalando dependencias, la primera vez tarda unos minutos...
  call npm install || (pause & exit /b 1)
)
start "" cmd /c "timeout /t 8 >nul & start http://localhost:3000"
call npm run servidor
pause
