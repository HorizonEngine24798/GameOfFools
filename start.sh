#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
PORT="${1:-8765}"
URL="http://localhost:${PORT}/"

open_url() {
  if command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$URL" >/dev/null 2>&1 &
  elif command -v open >/dev/null 2>&1; then
    open "$URL" >/dev/null 2>&1 &
  fi
}

if command -v python3 >/dev/null 2>&1; then
  echo "Starting GameOfFools at ${URL} ..."
  open_url
  exec python3 -m http.server "$PORT"
elif command -v python >/dev/null 2>&1; then
  echo "Starting GameOfFools at ${URL} ..."
  open_url
  exec python -m http.server "$PORT"
elif command -v npx >/dev/null 2>&1; then
  echo "Starting GameOfFools via npx serve at ${URL} ..."
  open_url
  exec npx --yes serve -l "$PORT" .
else
  echo "Error: Please install Python 3 or Node.js to run a local static HTTP server." >&2
  exit 1
fi
