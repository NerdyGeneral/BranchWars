@echo off
setlocal
cd /d "%~dp0" || exit /b 1
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 24 or newer to host a room on this computer.
  pause
  exit /b 1
)
node.exe server.cjs --choose-lan
if errorlevel 1 pause
