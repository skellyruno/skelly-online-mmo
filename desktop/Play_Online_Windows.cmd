@echo off
setlocal
cd /d "%~dp0\.."
where node >nul 2>nul || (echo Install Node.js 22 or newer from nodejs.org first.& pause & exit /b 1)
node -e "require('node:sqlite');if(Number(process.versions.node.split('.')[0])<22)process.exit(1)" || (echo Node.js with built-in SQLite is required.& pause & exit /b 1)
node server\start_local.cjs local-data runtime\zone.wasm Skelly_Online_R28.html
if errorlevel 1 pause
