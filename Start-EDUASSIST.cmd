@echo off
cd /d "%~dp0"
start "" cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:3000"
echo EDUASSIST server is starting. Keep this window open. Close it to stop.
node backend\server.js
pause
