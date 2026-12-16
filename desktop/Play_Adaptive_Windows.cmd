@echo off
setlocal
cd /d "%~dp0\.."
where node >nul 2>nul || (echo Node.js 22 with SQLite is required.& exit /b 1)
if "%~1"=="" (echo Usage: Play_Adaptive_Windows.cmd path-to-built-expedition.html& exit /b 1)
if not exist "%~1" (echo Preview file not found.& exit /b 1)
if not exist "runtime\zone.wasm" (echo Build runtime\zone.wasm first.& exit /b 1)
set SKELL_REALM_ACCOUNTS=6
set SKELL_LARGE_PREVIEW=1
node server\start_local.cjs local-data-adaptive runtime\zone.wasm "%~1" 8789
if errorlevel 1 pause
