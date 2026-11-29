@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 24.2 or later, then run this launcher again.
  pause
  exit /b 1
)
echo ARS Site Intelligence
 echo Open http://127.0.0.1:4317 after the server starts below.
echo Keep this window open during your demonstration. Press Ctrl+C to stop.
node server.mjs
pause
