#!/usr/bin/env bash
# Aven: test the off-site backup settings in /etc/aven/backup.env and send one backup now.
#   sudo bash /opt/aven/current/server-scripts/offsite-test.sh
[ "$(id -u)" -eq 0 ] || { echo "run with sudo"; exit 1; }
N=/opt/aven/current/node/bin/node
O=/opt/aven/current/scripts/offsite.mjs
"$N" "$O" test || { echo "Check S3_ENDPOINT / S3_BUCKET / keys in /etc/aven/backup.env"; exit 1; }
echo "Running a full backup now (database + uploads) and copying it off-site..."
/usr/local/sbin/aven-backup --uploads && tail -n 5 /var/backups/aven/offsite.log
