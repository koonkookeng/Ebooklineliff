#!/usr/bin/env bash
# SSOT Phase 142 §11.14 item 4 — PostgreSQL backup/restore drill (real Docker infra)
# Canonical: scripts/ops/db-restore-drill.sh
# - Takes a custom-format pg_dump from a live source container, restores it
#   into a throwaway pgvector container, then compares table count and an
#   exact per-table row-count fingerprint. Prints measured RTO and dump size.
# - Zero-egress/R2 is NOT involved: this drills the PITR restore step of
#   docs/operations-runbook.md §5.4 (vault upload is backup-r2-vault.sh).
# - Secrets via env only, fail-closed (:?); never echoed.
# - The restore container is removed on exit unless KEEP_RESTORE=1.
#
# Usage:
#   SOURCE_CONTAINER=ebook-postgres SOURCE_DB=ebook_liff SOURCE_USER=ebook \
#   SOURCE_PASSWORD=... bash scripts/ops/db-restore-drill.sh
set -euo pipefail

SOURCE_CONTAINER="${SOURCE_CONTAINER:?SOURCE_CONTAINER is required (running postgres container)}"
SOURCE_DB="${SOURCE_DB:?SOURCE_DB is required}"
SOURCE_USER="${SOURCE_USER:?SOURCE_USER is required}"
SOURCE_PASSWORD="${SOURCE_PASSWORD:?SOURCE_PASSWORD is required}"
RESTORE_CONTAINER="${RESTORE_CONTAINER:-drill-restore-pg}"
RESTORE_IMAGE="${RESTORE_IMAGE:-pgvector/pgvector:pg16}"
RESTORE_PORT="${RESTORE_PORT:-5434}"
DUMP_DIR="${DUMP_DIR:-/tmp/opencode/dr-drill}"
KEEP_RESTORE="${KEEP_RESTORE:-0}"

mkdir -p "$DUMP_DIR"
DUMP_FILE="${DUMP_DIR}/${SOURCE_DB}-$(date -u +%Y%m%dT%H%M%SZ).dump"
LOG_FILE="${DUMP_DIR}/restore-drill.log"

log() { echo "[drill] $*" | tee -a "$LOG_FILE"; }
fail() { echo "[drill] ERROR: $*" >&2; exit 1; }

psql_src() {
  docker exec -e "PGPASSWORD=${SOURCE_PASSWORD}" -i "$SOURCE_CONTAINER" \
    psql -v ON_ERROR_STOP=1 -U "$SOURCE_USER" -d "$SOURCE_DB" "$@"
}
psql_dst() {
  docker exec -i "$RESTORE_CONTAINER" psql -v ON_ERROR_STOP=1 -U postgres -d "$SOURCE_DB" "$@"
}

cleanup() {
  if [ "$KEEP_RESTORE" != "1" ]; then
    docker rm -f "$RESTORE_CONTAINER" >/dev/null 2>&1 || true
  else
    log "KEEP_RESTORE=1 -> container $RESTORE_CONTAINER kept on port $RESTORE_PORT"
  fi
}
trap cleanup EXIT

log "source=$SOURCE_CONTAINER db=$SOURCE_DB"
docker inspect -f '{{.State.Running}}' "$SOURCE_CONTAINER" >/dev/null 2>&1 || fail "source container not found: $SOURCE_CONTAINER"
[ "$(docker inspect -f '{{.State.Running}}' "$SOURCE_CONTAINER")" = "true" ] || fail "source container is not running"
if docker inspect "$RESTORE_CONTAINER" >/dev/null 2>&1; then
  fail "restore container already exists: $RESTORE_CONTAINER (set RESTORE_CONTAINER or remove it)"
fi

# ---------- Fingerprint: table count + exact per-table row counts ----------
fingerprint() {
  local runner="$1"
  local tables
  tables="$($runner -tAc "SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")"
  local sql=""
  while IFS= read -r t; do
    [ -n "$t" ] || continue
    [ -n "$sql" ] && sql+=" UNION ALL "
    sql+="SELECT '${t}', count(*) FROM \"${t}\""
  done <<< "$tables"
  $runner -tAc "$sql" | sort
}

# ---------- 1. Dump ----------
DUMP_START="$(date +%s)"
docker exec -e "PGPASSWORD=${SOURCE_PASSWORD}" "$SOURCE_CONTAINER" \
  pg_dump -U "$SOURCE_USER" -d "$SOURCE_DB" -Fc --no-owner --no-privileges > "$DUMP_FILE"
DUMP_SECS="$(( $(date +%s) - DUMP_START ))"
DUMP_SIZE="$(wc -c < "$DUMP_FILE")"
log "dump complete: $(basename "$DUMP_FILE") ${DUMP_SIZE}B in ${DUMP_SECS}s"

SRC_FP="$(fingerprint psql_src)"
SRC_TABLES="$(printf '%s\n' "$SRC_FP" | wc -l)"
SRC_ROWS="$(printf '%s\n' "$SRC_FP" | awk -F'|' '{s+=$2} END {print s+0}')"
log "source fingerprint: ${SRC_TABLES} tables / ${SRC_ROWS} rows"

# ---------- 2. Fresh restore target ----------
docker run -d --name "$RESTORE_CONTAINER" \
  -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=drill -e "POSTGRES_DB=${SOURCE_DB}" \
  -p "127.0.0.1:${RESTORE_PORT}:5432" "$RESTORE_IMAGE" >/dev/null
for _ in $(seq 1 60); do
  if docker exec "$RESTORE_CONTAINER" pg_isready -U postgres -d "$SOURCE_DB" >/dev/null 2>&1; then break; fi
  sleep 1
done
docker exec "$RESTORE_CONTAINER" pg_isready -U postgres -d "$SOURCE_DB" >/dev/null || fail "restore container did not become ready"

# ---------- 3. Restore (measured RTO) ----------
RESTORE_START="$(date +%s)"
docker exec -i "$RESTORE_CONTAINER" pg_restore -U postgres -d "$SOURCE_DB" --no-owner --no-privileges --exit-on-error < "$DUMP_FILE"
RESTORE_SECS="$(( $(date +%s) - RESTORE_START ))"
log "restore complete in ${RESTORE_SECS}s (RTO proxy)"

# ---------- 4. Verify ----------
DST_FP="$(fingerprint psql_dst)"
DST_TABLES="$(printf '%s\n' "$DST_FP" | wc -l)"
DST_ROWS="$(printf '%s\n' "$DST_FP" | awk -F'|' '{s+=$2} END {print s+0}')"
log "restored fingerprint: ${DST_TABLES} tables / ${DST_ROWS} rows"

[ "$SRC_TABLES" = "$DST_TABLES" ] || fail "table count mismatch: source=$SRC_TABLES restore=$DST_TABLES"
[ "$SRC_ROWS" = "$DST_ROWS" ] || fail "row count mismatch: source=$SRC_ROWS restore=$DST_ROWS"
if [ "$SRC_FP" != "$DST_FP" ]; then
  diff <(printf '%s\n' "$SRC_FP") <(printf '%s\n' "$DST_FP") | head -20 || true
  fail "per-table fingerprint mismatch"
fi

log "VERIFIED: identical per-table row fingerprint"
log "SUMMARY dumpSizeBytes=${DUMP_SIZE} dumpSecs=${DUMP_SECS} restoreSecs=${RESTORE_SECS} tables=${DST_TABLES} rows=${DST_ROWS} rtoTargetSec=300 rpoTargetSec=60"
log "RPO note: WAL archiving cadence is 60s (backup-r2-vault.sh); last restore point = last durable dump/WAL."
