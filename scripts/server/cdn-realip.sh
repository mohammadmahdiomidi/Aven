#!/usr/bin/env bash
# Aven: tell nginx which IPs belong to the CDN, so the site sees the real visitor IP
# (needed for login/SMS rate limits once the CDN proxy is turned on).
# Applies ONLY to Aven's nginx site (rava is not affected).
#
#   sudo bash cdn-realip.sh <CIDR> [CIDR ...]     e.g. 185.143.232.0/22 2a02:...::/32
#   sudo bash cdn-realip.sh --off                 back to "no CDN"
#
# Get the CDN edge IP ranges from your CDN provider (ParsPack / ArvanCloud docs or support).
set -uo pipefail
[ "$(id -u)" -eq 0 ] || { echo "run with sudo"; exit 1; }
F=/etc/nginx/snippets/aven-realip.conf
[ $# -ge 1 ] || { echo "usage: sudo bash $0 <CIDR>... | --off"; exit 1; }
cp "$F" "$F.bak" 2>/dev/null
if [ "$1" = "--off" ]; then
  echo "# no CDN (see cdn-realip.sh)" > "$F"
else
  {
    echo "# CDN edge ranges (written by cdn-realip.sh $(date +%F))"
    for c in "$@"; do
      if ! echo "$c" | grep -Eq '^[0-9a-fA-F:.]+/[0-9]{1,3}$'; then echo "not a CIDR: $c" >&2; exit 1; fi
      echo "set_real_ip_from $c;"
    done
    echo "real_ip_header X-Forwarded-For;"
    echo "real_ip_recursive on;"
  } > "$F.new" || exit 1
  mv "$F.new" "$F"
fi
if nginx -t 2>/dev/null; then
  systemctl reload nginx && echo "OK: nginx reloaded"; cat "$F"
else
  nginx -t; cp "$F.bak" "$F" 2>/dev/null; echo "nginx test failed; previous settings restored"; exit 1
fi
