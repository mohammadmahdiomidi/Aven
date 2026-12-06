#!/usr/bin/env bash
# =============================================================================
# Aven: remove the old WordPress/WooCommerce install from the ParsPack server.
#
#   sudo bash remove-wordpress.sh
#
# Removes ONLY what was installed for Aven's WordPress:
#   /var/www/aven, MariaDB (server + data), PHP 8.3 (FPM + modules),
#   nginx page-cache files for Aven, systemd resource drop-ins of mariadb/php,
#   old /opt/aven (theme checkout).
# Never touches rava: rava.service, postgresql@16-main, its nginx site,
#   PostgreSQL packages, its systemd drop-ins (CPU share 20%) stay as they are.
# Keeps the SSL certificate (/etc/letsencrypt) and puts a small "coming soon"
#   page on aven-collection.com until the new site is installed (install.sh).
# Safety:
#   - a backup of the WordPress DB + uploads goes to /root/aven-wp-backup-<date>/
#     (skip with --no-backup)
#   - apt is first run in simulation; if it would remove ANY package that is not
#     php/mariadb/mysql related, the script stops without changing anything.
#   - no "apt autoremove".
# =============================================================================
set -uo pipefail

DOMAIN="aven-collection.com"
BACKUP=1
YES=0
for a in "$@"; do
  case "$a" in
    --no-backup) BACKUP=0 ;;
    --yes) YES=1 ;;
    *) echo "unknown option: $a"; exit 1 ;;
  esac
done

say()  { printf '\n\033[1m== %s\033[0m\n' "$*"; }
ok()   { printf '   [ok] %s\n' "$*"; }
warn() { printf '   [!!] %s\n' "$*"; }
die()  { printf '\n[STOP] %s\n' "$*"; exit 1; }

[ "$(id -u)" -eq 0 ] || die "run as root: sudo bash $0"

say "1. Current state (rava must stay active)"
RAVA_BEFORE="$(systemctl is-active rava.service 2>/dev/null)"
PG_BEFORE="$(systemctl is-active postgresql@16-main.service 2>/dev/null)"
echo "   rava.service:              $RAVA_BEFORE"
echo "   postgresql@16-main:        $PG_BEFORE"
echo "   mariadb:                   $(systemctl is-active mariadb 2>/dev/null)"
echo "   php8.3-fpm:                $(systemctl is-active php8.3-fpm 2>/dev/null)"

# Packages to purge: everything php*/mariadb*/mysql*/galera* that is installed
PKGS="$(dpkg-query -W -f='${db:Status-Abbrev} ${Package}\n' 'php*' 'mariadb*' 'mysql*' 'galera*' 'libmariadb*' 'dbconfig-mysql' 2>/dev/null | awk '$1 ~ /^[ih]i/ {print $2}' | sort -u | tr '\n' ' ')"
echo "   packages to purge: ${PKGS:-none}"

if [ -n "$PKGS" ]; then
  say "2. Simulating package removal (nothing is changed yet)"
  # shellcheck disable=SC2086
  SIM="$(apt-get -s purge $PKGS 2>&1)" || die "apt simulation failed:
$SIM"
  OTHER="$(printf '%s\n' "$SIM" | awk '/^Purg |^Remv /{print $2}' | grep -Ev '^(php|libapache2-mod-php|mariadb|mysql|galera|libmariadb|libmysqlclient|dbconfig-mysql|libdbd-mysql|libdbd-mariadb)' || true)"
  if [ -n "$OTHER" ]; then
    die "apt would also remove packages that are not PHP/MariaDB:
$OTHER
Nothing was changed. Send this output to the developer."
  fi
  ok "only PHP/MariaDB packages would be removed"
fi

if [ "$YES" -ne 1 ]; then
  echo
  echo "This deletes the WordPress site, its database, MariaDB and PHP from this server."
  echo "rava is NOT touched. Type YES to continue:"
  read -r ANSWER
  case "$ANSWER" in YES|yes|Yes) ;; *) die "cancelled" ;; esac
fi

if [ "$BACKUP" -eq 1 ]; then
  say "3. Backup of WordPress (database + uploads)"
  B="/root/aven-wp-backup-$(date +%Y%m%d-%H%M)"
  mkdir -p "$B" && chmod 700 "$B"
  if systemctl is-active --quiet mariadb && command -v mysqldump >/dev/null; then
    if mysqldump --single-transaction --default-character-set=utf8mb4 aven_wp 2>/dev/null | gzip > "$B/aven_wp.sql.gz"; then
      ok "database -> $B/aven_wp.sql.gz ($(du -h "$B/aven_wp.sql.gz" | cut -f1))"
    else
      warn "database dump failed (continuing)"
    fi
  else
    warn "mariadb not running; no database dump"
  fi
  if [ -d /var/www/aven/wp-content/uploads ]; then
    tar -czf "$B/wp-uploads.tar.gz" -C /var/www/aven/wp-content uploads 2>/dev/null && ok "uploads -> $B/wp-uploads.tar.gz"
  fi
  [ -f /var/www/aven/wp-config.php ] && cp /var/www/aven/wp-config.php "$B/" && chmod 600 "$B/wp-config.php"
  ok "backup folder: $B (delete it later if you do not need it)"
else
  say "3. Backup skipped (--no-backup)"
fi

say "4. Nginx: temporary page for $DOMAIN (SSL kept)"
mkdir -p /var/www/aven-soon
cat > /var/www/aven-soon/index.html <<'HTML'
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Aven Collection</title><meta name="robots" content="noindex">
<style>html,body{height:100%;margin:0}body{display:grid;place-items:center;background:#1A1A1A;color:#D8C7A0;font-family:Georgia,serif;text-align:center}
h1{font-style:italic;font-weight:400;font-size:56px;margin:0}p{letter-spacing:.4em;font-size:12px;margin:8px 0 0}</style></head>
<body><div><h1>Aven</h1><p>COLLECTION</p><p style="letter-spacing:.15em;margin-top:28px;color:#8E867A">coming soon</p></div></body></html>
HTML
SITE=/etc/nginx/sites-available/aven
[ -f "$SITE" ] && cp "$SITE" "/root/aven-nginx-wordpress.conf.bak"
CERT="/etc/letsencrypt/live/$DOMAIN/fullchain.pem"
KEY="/etc/letsencrypt/live/$DOMAIN/privkey.pem"
{
  echo "# Aven - temporary page (written by remove-wordpress.sh). install.sh replaces this file."
  echo "server {"
  echo "    listen 80; listen [::]:80;"
  echo "    server_name $DOMAIN www.$DOMAIN;"
  echo "    location /.well-known/acme-challenge/ { root /var/www/aven-soon; }"
  if [ -f "$CERT" ]; then
    echo "    location / { return 301 https://$DOMAIN\$request_uri; }"
    echo "}"
    echo "server {"
    echo "    listen 443 ssl http2; listen [::]:443 ssl http2;"
    echo "    server_name $DOMAIN www.$DOMAIN;"
    echo "    ssl_certificate $CERT;"
    echo "    ssl_certificate_key $KEY;"
    [ -f /etc/letsencrypt/options-ssl-nginx.conf ] && echo "    include /etc/letsencrypt/options-ssl-nginx.conf;"
    [ -f /etc/letsencrypt/ssl-dhparams.pem ] && echo "    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;"
  fi
  echo "    root /var/www/aven-soon;"
  echo "    location / { try_files /index.html =404; add_header Cache-Control \"no-store\"; }"
  echo "}"
} > "$SITE"
ln -sf "$SITE" /etc/nginx/sites-enabled/aven
rm -f /etc/nginx/conf.d/aven-cache.conf /etc/nginx/snippets/aven-cache.conf
if nginx -t 2>/dev/null; then
  systemctl reload nginx && ok "nginx reloaded (temporary page live)"
else
  nginx -t
  cp /root/aven-nginx-wordpress.conf.bak "$SITE" 2>/dev/null
  die "nginx config test failed; old config restored. Nothing else was changed."
fi
rm -rf /var/cache/nginx/aven && ok "Aven page cache removed"

say "5. Stop and purge MariaDB and PHP"
systemctl stop php8.3-fpm mariadb 2>/dev/null
systemctl disable php8.3-fpm mariadb 2>/dev/null
if [ -n "$PKGS" ]; then
  # shellcheck disable=SC2086
  DEBIAN_FRONTEND=noninteractive apt-get purge -y $PKGS && ok "packages purged"
fi

say "6. Remove leftover files"
for d in /var/www/aven /var/lib/mysql /etc/mysql /var/log/mysql /run/mysqld /etc/php /var/lib/php /var/log/php8.3-fpm.log \
         /etc/systemd/system.control/mariadb.service.d /etc/systemd/system.control/php8.3-fpm.service.d \
         /etc/systemd/system/mariadb.service.d /etc/systemd/system/php8.3-fpm.service.d \
         /opt/aven /root/.my.cnf; do
  if [ -e "$d" ]; then rm -rf "$d" && ok "removed $d"; fi
done
# old WordPress cron lines, if any
if crontab -l 2>/dev/null | grep -q '/var/www/aven'; then
  crontab -l | grep -v '/var/www/aven' | crontab - && ok "removed WordPress cron lines"
fi
id mysql >/dev/null 2>&1 && userdel mysql 2>/dev/null && ok "removed system user mysql"
systemctl daemon-reload
systemctl reset-failed 2>/dev/null

say "7. Check"
RAVA_AFTER="$(systemctl is-active rava.service 2>/dev/null)"
PG_AFTER="$(systemctl is-active postgresql@16-main.service 2>/dev/null)"
echo "   rava.service:        $RAVA_BEFORE -> $RAVA_AFTER"
echo "   postgresql@16-main:  $PG_BEFORE -> $PG_AFTER"
echo "   nginx:               $(systemctl is-active nginx)"
echo "   https://$DOMAIN:     $(curl -s -o /dev/null -w '%{http_code}' --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN/" 2>/dev/null)"
echo "   disk free:           $(df -h / | awk 'NR==2{print $4}')"
[ "$RAVA_AFTER" = "$RAVA_BEFORE" ] || warn "rava state changed! check: systemctl status rava"
echo
echo "Done. WordPress is gone. Next: install the new site with install.sh (see docs/web/DEPLOY.md)."
