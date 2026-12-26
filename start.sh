#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
PORT="${PORT:-8765}"

open_browser() {
  local url="http://localhost:${PORT}/"
  if command -v open >/dev/null 2>&1; then
    (sleep 0.6 && open "$url") &
  elif command -v xdg-open >/dev/null 2>&1; then
    (sleep 0.6 && xdg-open "$url") &
  fi
}

if command -v python3 >/dev/null 2>&1; then
  open_browser
  exec python3 server.py "$PORT"
elif command -v python >/dev/null 2>&1; then
  open_browser
  exec python server.py "$PORT"
elif command -v npx >/dev/null 2>&1; then
  echo "Python 3 not found; falling back to static server on http://localhost:${PORT}/ ..."
  open_browser
  exec npx --yes serve -l "$PORT" .
else
  echo "Error: Python 3 not found. Install Python 3 to run GameOfFools LAN & AI Survival Server."
  exit 1
fi
