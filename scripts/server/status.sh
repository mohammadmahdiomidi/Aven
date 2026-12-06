#!/usr/bin/env bash
# Aven + rava health check (read-only).
#   sudo bash /opt/aven/current/server-scripts/status.sh
for u in aven-web postgresql@16-aven nginx rava postgresql@16-main; do
  printf '%-22s %-10s %6s MB\n' "$u" "$(systemctl is-active $u 2>/dev/null)" "$(( $(systemctl show -p MemoryCurrent --value $u 2>/dev/null | grep -E '^[0-9]+$' || echo 0) / 1048576 ))"
done
echo "release:  $(readlink -f /opt/aven/current | xargs basename)"
echo "local:    $(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3100/admin/login)"
echo "public:   $(curl -s -o /dev/null -w '%{http_code}' https://aven-collection.com/)"
echo "backups:  $(ls -1t /var/backups/aven 2>/dev/null | head -1)"
echo "offsite:  $(grep -h 'uploaded\|FAILED\|not configured' /var/backups/aven/offsite.log 2>/dev/null | tail -1 || echo 'not configured')"
echo "timers:   $(systemctl list-timers 'aven-*' --no-legend 2>/dev/null | wc -l) active"
echo "uploads:  $(du -sh /var/lib/aven/uploads 2>/dev/null | cut -f1)"
echo "disk:     $(df -h / | awk 'NR==2{print $4" free"}')"
echo "memory:   $(free -m | awk '/Mem:/{print $7" MB available"}')"
