@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  start "" "dist\didan-notzach.html"
  exit /b
)
start "" http://localhost:5747
node tools\serve.mjs 5747
pause
