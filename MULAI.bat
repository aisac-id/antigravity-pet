@echo off
title Teman Pet
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js belum terpasang. Ambil di https://nodejs.org & pause & exit /b 1)
if not exist node_modules\electron\dist\electron.exe call npm install
call node alat\bangun.mjs
if errorlevel 1 (pause & exit /b 1)
start "" /b node_modules\electron\dist\electron.exe .
