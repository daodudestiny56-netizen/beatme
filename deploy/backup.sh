#!/usr/bin/env bash
# Nightly backup, run by beatme-backup.timer: the database, the API settings, and the Fiber node
# keys and state, without which channel funds cannot be recovered. Keeps 14 days in
# /var/backups/beatme. Copy that folder off the server as well (rclone, scp): one disk failure
# would take the server and its backups together.
set -euo pipefail
DEST=/var/backups/beatme
STAMP="$(date -u +%Y%m%d-%H%M)"
umask 077

sudo -u postgres pg_dump --format=custom beatme > "$DEST/db-$STAMP.dump"
tar -czf "$DEST/fiber-$STAMP.tar.gz" -C /opt/beatme/infra/fiber \
  --exclude='nodes/*/fnn.log' .env nodes
cp /etc/beatme/api.env "$DEST/api-env-$STAMP"
chown -R beatme:beatme "$DEST"
find "$DEST" -type f -mtime +14 -delete
echo "Backup $STAMP done. $(du -sh "$DEST" | cut -f1) in $DEST"
