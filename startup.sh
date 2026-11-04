#!/usr/bin/env bash
# Startup script for TouchDesk app
# Ensures the dev server binds to the first free port >= 8080 and runs in background.

set -euo pipefail

# Base port to start searching from (can be overridden via PORT env before invoking script)
BASE_PORT=${PORT:-8080}
PORT=$BASE_PORT

# Function to test if a port is open (i.e., something is listening)
port_in_use() {
  # nc (netcat) is usually available; fall back to curl on failure.
  if command -v nc >/dev/null 2>&1; then
    nc -z 127.0.0.1 $1 >/dev/null 2>&1 && return 0 || return 1
  else
    curl -s "http://127.0.0.1:$1" >/dev/null 2>&1 && return 0 || return 1
  fi
}

# Find the first free port starting at BASE_PORT
while port_in_use $PORT; do
  PORT=$((PORT + 1))
done

export PORT

# If a dev server is already healthy on the selected port, exit successfully.
if curl -s "http://127.0.0.1:$PORT" >/dev/null 2>&1; then
  exit 0
fi

# Start the Vite dev server in background; it respects the $PORT env var via the npm script.
# Use '&' to background; disown so the script can exit immediately.

nohup npm run dev > /dev/null 2>&1 &

exit 0
