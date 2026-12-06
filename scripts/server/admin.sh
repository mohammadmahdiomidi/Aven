#!/usr/bin/env bash
# Aven: create an admin or reset an admin password (if you forget it).
#   sudo bash /opt/aven/current/server-scripts/admin.sh <username> [owner|manager|staff]
set -uo pipefail
[ "$(id -u)" -eq 0 ] || { echo "run with sudo"; exit 1; }
cd /opt/aven/current || exit 1
sudo -u aven env $(grep -v '^#' /etc/aven/aven.env | xargs) /opt/aven/current/node/bin/node scripts/create-admin.mjs "$@" </dev/tty
