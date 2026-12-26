@echo off
setlocal
cd /d "%~dp0"
set PORT=8765

where python >nul 2>nul
if %ERRORLEVEL%==0 (
  echo Starting GameOfFools LAN ^& AI Server at http://localhost:%PORT%/ ...
  start "" "http://localhost:%PORT%/"
  python server.py %PORT%
  goto :eof
)

where py >nul 2>nul
if %ERRORLEVEL%==0 (
  echo Starting GameOfFools LAN ^& AI Server at http://localhost:%PORT%/ ...
  start "" "http://localhost:%PORT%/"
  py -3 server.py %PORT%
  goto :eof
)

where npx >nul 2>nul
if %ERRORLEVEL%==0 (
  echo Python 3 not found; falling back to static npx serve at http://localhost:%PORT%/ ...
  start "" "http://localhost:%PORT%/"
  npx --yes serve -l %PORT% .
  goto :eof
)

echo Could not find Python 3 or Node.js (npx) on PATH.
echo Install Python 3 (https://python.org) to enable full LAN multiplayer and AI Survival Lab.
pause
