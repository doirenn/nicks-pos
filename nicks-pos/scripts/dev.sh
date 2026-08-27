#!/usr/bin/env bash
# Boot Postgres (Docker), apply schema, start API + POS.
# Usage: from repo root, `bash scripts/dev.sh`
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

PG_NAME="${PG_NAME:-point-sale-pg}"
PG_PORT="${PG_PORT:-5433}"
export DATABASE_URL="${DATABASE_URL:-postgresql://pos:pos@127.0.0.1:${PG_PORT}/pos}"
export SESSION_SECRET="${SESSION_SECRET:-dev-session-secret-change-me}"
API_PORT="${API_PORT:-8080}"
POS_PORT="${POS_PORT:-24730}"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is required for the default local Postgres. Install Docker or set DATABASE_URL to an existing Postgres 16 instance." >&2
  exit 1
fi

if ! docker inspect "$PG_NAME" >/dev/null 2>&1; then
  docker run -d --name "$PG_NAME" \
    -e POSTGRES_USER=pos \
    -e POSTGRES_PASSWORD=pos \
    -e POSTGRES_DB=pos \
    -p "${PG_PORT}:5432" \
    postgres:16-alpine
fi
docker start "$PG_NAME" >/dev/null

echo "Waiting for Postgres on ${PG_PORT}..."
for _ in $(seq 1 30); do
  if docker exec "$PG_NAME" pg_isready -U pos -d pos >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

pnpm --filter @workspace/db run push

cleanup() {
  kill "${API_PID:-}" "${POS_PID:-}" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

PORT="$API_PORT" NODE_ENV=development pnpm --filter @workspace/api-server run dev &
API_PID=$!

for _ in $(seq 1 40); do
  if curl -sf "http://127.0.0.1:${API_PORT}/api/healthz" >/dev/null; then
    break
  fi
  sleep 1
done

PORT="$POS_PORT" BASE_PATH=/ API_PROXY_TARGET="http://127.0.0.1:${API_PORT}" \
  pnpm --filter @workspace/pos run dev &
POS_PID=$!

echo
echo "POS  http://127.0.0.1:${POS_PORT}/"
echo "API  http://127.0.0.1:${API_PORT}/api/healthz"
echo "Login: David Goel / Sam / Kamal   PIN: 2000"
echo "Ctrl+C stops both processes (Postgres container stays up)."
echo

wait
