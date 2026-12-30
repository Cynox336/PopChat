@echo off
cd /d "%~dp0"
if exist "node_modules\electron\dist\electron.exe" goto run
where node >nul 2>nul || (echo Instala Node.js desde https://nodejs.org y vuelve a abrir este archivo. & pause & exit /b 1)
echo Instalando por primera vez, espera un momento...
call npm install || (pause & exit /b 1)
if not exist "node_modules\electron\dist\electron.exe" call npx --no-install install-electron
if not exist "node_modules\electron\dist\electron.exe" (echo No se pudo instalar Electron. Revisa tu internet. & pause & exit /b 1)
:run
start "" "node_modules\electron\dist\electron.exe" .
