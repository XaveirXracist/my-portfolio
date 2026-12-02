@echo off
title Lucky Sain Portfolio — Dev Server
cd /d "%~dp0"

if not exist "node_modules" (
  echo Installing packages for the first time...
  call npm install
)

echo.
echo Starting your portfolio at http://localhost:3000 ...
echo Keep this window open while viewing the site. Press Ctrl+C to stop.
echo.

start "" cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:3000"
call npm run dev
pause
