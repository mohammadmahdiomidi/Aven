#!/usr/bin/env bash
# Aven: install a new release (code update). Database changes run automatically.
#   sudo bash update.sh /root/aven-web-1.0.1.tar.gz
# Same as install.sh (which is safe to re-run): keeps settings, database and uploads,
# switches /opt/aven/current, restarts, and rolls back automatically if it fails.
exec bash "$(dirname "$0")/install.sh" "$@"
