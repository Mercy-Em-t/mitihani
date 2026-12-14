#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/mtihani}"
CONTAINER_NAME="${POSTGRES_CONTAINER:-mtihani-postgres}"
DB_USER="${POSTGRES_USER:-mtihani}"
DB_NAME="${POSTGRES_DB:-mtihani}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%d_%H%M%S)"
OUT_FILE="$BACKUP_DIR/mtihani_${STAMP}.sql.gz"

echo "[Mtihani Backup] Dumping ${DB_NAME} from ${CONTAINER_NAME} -> ${OUT_FILE}"
docker exec "$CONTAINER_NAME" pg_dump -U "$DB_USER" -d "$DB_NAME" | gzip -9 > "$OUT_FILE"

if [ ! -s "$OUT_FILE" ]; then
  echo "[Mtihani Backup] ERROR: Backup file is empty!" >&2
  rm -f "$OUT_FILE"
  exit 1
fi

find "$BACKUP_DIR" -type f -name "mtihani_*.sql.gz" -mtime +"$RETENTION_DAYS" -delete
echo "[Mtihani Backup] Complete ($(du -h "$OUT_FILE" | cut -f1)). Retained last ${RETENTION_DAYS} days."
