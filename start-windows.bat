@echo off
cd /d "%~dp0app"
where node >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js first: https://nodejs.org
  start https://nodejs.org
  pause
  exit /b
)
start http://localhost:8474
node server.js
pause
