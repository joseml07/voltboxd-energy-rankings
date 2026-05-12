#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

HOST="${HOST:-0.0.0.0}"
PORT="${PORT:-8787}"
MAX_PORT="${MAX_PORT:-8899}"

is_port_free() {
  local check_port="$1"
  node -e "const net=require('net');const s=net.createServer();s.once('error',()=>process.exit(1));s.once('listening',()=>s.close(()=>process.exit(0)));s.listen(${check_port},'${HOST}');"
}

while ! is_port_free "$PORT"; do
  PORT=$((PORT + 1))
  if [ "$PORT" -gt "$MAX_PORT" ]; then
    echo "No free port found between 8787 and ${MAX_PORT}."
    exit 1
  fi
done

echo "Starting VoltBoxd on ${HOST}:${PORT}"
echo "Open from this server: http://127.0.0.1:${PORT}"
echo "Open from other devices: http://<your-vps-ip>:${PORT}"

exec node server.js "$HOST" "$PORT"
