@echo off
setlocal
cd /d "%~dp0"
set PORT=8765

where python >nul 2>nul
if %ERRORLEVEL%==0 (
  echo Starting GameOfFools at http://localhost:%PORT%/ ...
  start "" "http://localhost:%PORT%/"
  python -m http.server %PORT%
  goto :eof
)

where py >nul 2>nul
if %ERRORLEVEL%==0 (
  echo Starting GameOfFools at http://localhost:%PORT%/ ...
  start "" "http://localhost:%PORT%/"
  py -3 -m http.server %PORT%
  goto :eof
)

where npx >nul 2>nul
if %ERRORLEVEL%==0 (
  echo Starting GameOfFools via npx serve at http://localhost:%PORT%/ ...
  start "" "http://localhost:%PORT%/"
  npx --yes serve -l %PORT% .
  goto :eof
)

echo Could not find Python 3 or Node.js (npx) on PATH.
echo Install Python 3 (https://python.org) or Node.js (https://nodejs.org), or serve this folder with any static HTTP server.
pause
