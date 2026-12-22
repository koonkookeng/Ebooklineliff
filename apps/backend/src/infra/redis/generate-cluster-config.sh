#!/bin/sh
# SSOT Phase 002 §5 — render per-node redis.conf from redis-cluster.tmpl
# Usage: REDIS_PASSWORD=... sh generate-cluster-config.sh [output-dir]
# Fails closed when REDIS_PASSWORD is unset (no hard-coded fallback secret).
set -eu
OUT_DIR="${1:-./redis-cluster-conf}"
PASSWORD="${REDIS_PASSWORD:?REDIS_PASSWORD is required}"
BASE_PORT="${REDIS_BASE_PORT:-7000}"
TEMPLATE="$(dirname "$0")/redis-cluster.tmpl"
# Escape sed replacement metacharacters so a password containing &, | or \
# cannot corrupt the rendered config (or inject lines).
PASSWORD_SED="$(printf '%s' "$PASSWORD" | sed -e 's/[\\&|]/\\&/g')"
mkdir -p "$OUT_DIR"
i=0
while [ "$i" -lt 6 ]; do
  PORT=$((BASE_PORT + i))
  DIR="$OUT_DIR/node-$((i + 1))"
  mkdir -p "$DIR"
  sed -e "s/{{PORT}}/$PORT/g" -e "s|{{DIR}}|$DIR|g" -e "s|{{PASSWORD}}|$PASSWORD_SED|g" "$TEMPLATE" > "$DIR/redis.conf"
  chmod 600 "$DIR/redis.conf"
  echo "wrote $DIR/redis.conf"
  i=$((i + 1))
done
