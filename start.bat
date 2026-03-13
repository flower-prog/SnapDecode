@echo off
setlocal
cd /d %~dp0

echo [photos-agent] working dir: %cd%

where npm >nul 2>nul
if errorlevel 1 goto :npm_missing

if not exist node_modules (
  echo [photos-agent] node_modules not found, installing dependencies...
  call npm install
  if errorlevel 1 goto :fail
)

if not exist node_modules\electron (
  echo [photos-agent] Electron dependency missing, repairing install...
  call npm install
  if errorlevel 1 goto :fail
)

if not exist node_modules\electron (
  echo [photos-agent] Electron is still missing after npm install.
  echo Try: npm install electron --save-dev
  goto :fail
)

echo [photos-agent] starting Electron app...
call npm run start
if errorlevel 1 goto :fail

echo.
echo [photos-agent] app exited normally.
pause
exit /b 0

:npm_missing
echo.
echo [photos-agent] npm not found in PATH.
echo Please install Node.js 20+ for Windows, then reopen this script.
pause
exit /b 1

:fail
echo.
echo [photos-agent] startup failed. See error output above.
pause
exit /b 1
