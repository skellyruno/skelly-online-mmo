@echo off
setlocal
cd /d "%~dp0\.."
where python >nul 2>nul || (echo Install Python 3 and add it to PATH.& pause & exit /b 1)
where cmake >nul 2>nul || (echo Install CMake and Visual Studio C++ Build Tools first.& pause & exit /b 1)
cmake -S . -B build-action -A x64 -DCMAKE_BUILD_TYPE=Release || goto failed
cmake --build build-action --config Release --target action_zone --parallel 2 || goto failed
python web\build_action_trial.py Skelly_Online_R28_Cooperative_Trial.html || goto failed
echo Open http://127.0.0.1:8788/play in two browser profiles.
echo Use a different token printed below for each player. Tokens are private.
python server\action_zone.py build-action\Release\action_zone.dll --preview Skelly_Online_R28_Cooperative_Trial.html --port 8788
if errorlevel 1 goto failed
exit /b 0
:failed
echo Build or server failed. Review the errors above; no native executable is claimed.
pause
exit /b 1
