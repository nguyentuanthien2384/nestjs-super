#!/bin/sh
set -eu

if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  echo "[entrypoint] Running Prisma migrations..."
  prisma migrate deploy
fi

echo "[entrypoint] Starting NestJS API..."
exec "$@"
