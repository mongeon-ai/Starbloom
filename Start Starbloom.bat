@echo off
title Starbloom server - keep this window open
cd /d "%~dp0"
echo Keep this window open while you play. Close it to stop the game.
start "" cmd /c "timeout /t 4 /nobreak >nul & start http://localhost:8080/"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1" -Port 8080
echo.
echo The server stopped. If it says the address is already in use, the game is already running.
pause
