#!/usr/bin/env bash
# =============================================================================
# Aven: a separate TEST copy of the site at https://staging.aven-collection.com
# (own database, own uploads, password-protected, hidden from Google, no SMS jobs).
# Use it to try a new release before installing it on the real site.
#
#   sudo bash staging.sh /root/aven-web-<version>.tar.gz     install or update
#   sudo bash staging.sh --remove                            delete staging completely
#
# Needs: install.sh already run once (uses its PostgreSQL cluster 16/aven, user aven).
# DNS: the existing wildcard record (*) already points staging.* to this server.
# =============================================================================
set -uo pipefail

DOMAIN="staging.aven-collection.com"
PORT=3101
PGPORT=5433
NAME=aven-staging
DB=aven_staging
APP=/opt/$NAME
DATA=/var/lib/$NAME
ETC=/etc/$NAME

say()  { printf '\n\033[1m== %s\033[0m\n' "$*"; }
ok()   { printf '   [ok] %s\n' "$*"; }
warn() { printf '   [!!] %s\n' "$*"; }
die()  { printf '\n[STOP] %s\n' "$*"; exit 1; }
[ "$(id -u)" -eq 0 ] || die "run as root"
PSQL=(sudo -u postgres psql -p "$PGPORT" -v ON_ERROR_STOP=1 -qtA)

if [ "${1:-}" = "--remove" ]; then
  say "Removing staging"
  systemctl disable --now "$NAME" 2>/dev/null
  rm -f "/etc/systemd/system/$NAME.service" "/etc/nginx/sites-enabled/$NAME" "/etc/nginx/sites-available/$NAME"
  systemctl daemon-reload
  nginx -t 2>/dev/null && systemctl reload nginx
  "${PSQL[@]}" -c "drop database if exists $DB" -c "drop role if exists $DB" >/dev/null
  rm -rf "$APP" "$DATA" "$ETC"
  ok "staging removed (real site untouched)"
  exit 0
fi

TARBALL="${1:-}"
[ -f "$TARBALL" ] || die "usage: sudo bash $0 /root/aven-web-<version>.tar.gz | --remove"
id aven >/dev/null 2>&1 && systemctl is-active --quiet postgresql@16-aven || die "run install.sh for the real site first"

say "1. Database $DB (same PostgreSQL cluster as Aven, separate database and role)"
mkdir -p "$APP/releases" "$DATA/uploads" "$ETC"
chown aven:aven "$DATA" "$DATA/uploads"; chmod 750 "$DATA"
if [ ! -f "$ETC/aven.env" ]; then
  P="$(openssl rand -hex 24)"
  umask 027
  cat > "$ETC/aven.env" <<ENV
NODE_ENV=production
STAGING=1
SITE_URL=https://$DOMAIN
DATABASE_URL=postgres://$DB:$P@127.0.0.1:$PGPORT/$DB
APP_SECRET=$(openssl rand -hex 32)
UPLOAD_DIR=$DATA/uploads
PORT=$PORT
HOSTNAME=127.0.0.1
ENV
  umask 022
fi
chown root:aven "$ETC/aven.env"; chmod 640 "$ETC/aven.env"
P="$(sed -n 's#^DATABASE_URL=postgres://[^:]*:\([^@]*\)@.*#\1#p' "$ETC/aven.env")"
if [ "$("${PSQL[@]}" -c "select 1 from pg_roles where rolname='$DB'")" != "1" ]; then "${PSQL[@]}" -c "create role $DB login password '$P'" >/dev/null; fi
if [ "$("${PSQL[@]}" -c "select 1 from pg_database where datname='$DB'")" != "1" ]; then "${PSQL[@]}" -c "create database $DB owner $DB encoding 'UTF8' template template0" >/dev/null; fi
ok "database ready"

say "2. Release"
TMP="$(mktemp -d)"; tar -xzf "$TARBALL" -C "$TMP" || die "cannot extract"
SRC="$(find "$TMP" -mindepth 1 -maxdepth 1 -type d -name 'aven-web-*' | head -1)"
[ -n "$SRC" ] && [ -f "$SRC/server.js" ] || die "not an Aven release"
VER="$(basename "$SRC")-$(date +%Y%m%d%H%M%S)"
mv "$SRC" "$APP/releases/$VER"; rm -rf "$TMP"
ln -sfn "$APP/releases/$VER" "$APP/current"
ls -1dt "$APP"/releases/*/ | tail -n +3 | xargs -r rm -rf
cd "$APP/current" || exit 1
sudo -u aven env $(grep -v '^#' "$ETC/aven.env" | xargs) ./node/bin/node scripts/seed.mjs --demo || die "seed failed"
ok "$VER"

say "3. Service $NAME (low CPU priority, never slows the real site)"
cat > "/etc/systemd/system/$NAME.service" <<UNIT
[Unit]
Description=Aven STAGING (test copy)
After=network.target postgresql@16-aven.service
[Service]
User=aven
Group=aven
WorkingDirectory=$APP/current
EnvironmentFile=$ETC/aven.env
ExecStart=$APP/current/node/bin/node --max-old-space-size=384 server.js
Restart=on-failure
CPUWeight=50
IOWeight=50
MemoryMax=600M
NoNewPrivileges=yes
PrivateTmp=yes
ProtectSystem=strict
ProtectHome=yes
ReadWritePaths=$DATA
[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload; systemctl enable "$NAME" >/dev/null 2>&1; systemctl restart "$NAME"
for i in $(seq 1 30); do curl -sf -o /dev/null "http://127.0.0.1:$PORT/api/health" && break; sleep 1; done
curl -sf -o /dev/null "http://127.0.0.1:$PORT/api/health" || { journalctl -u "$NAME" -n 30 --no-pager; die "staging did not start"; }
ok "running on 127.0.0.1:$PORT"

say "4. Nginx + password + SSL"
HT="$ETC/htpasswd"
if [ ! -f "$HT" ]; then
  SPASS="$(openssl rand -base64 12 | tr -d '/+=' | cut -c1-12)"
  printf 'aven:%s\n' "$(openssl passwd -apr1 "$SPASS")" > "$HT"
  echo "   Staging login (browser popup):  user: aven   password: $SPASS"
  echo "   (write it down; it is shown only once. Reset: rm $HT and run this script again)"
fi
chown root:www-data "$HT"; chmod 640 "$HT"
CERT="/etc/letsencrypt/live/$DOMAIN/fullchain.pem"
write_site() {
  {
    echo "# Aven STAGING - written by staging.sh"
    echo "server {"
    echo "    listen 80; listen [::]:80;"
    echo "    server_name $DOMAIN;"
    echo "    location /.well-known/acme-challenge/ { root /var/www/aven-soon; }"
    if [ -f "$CERT" ]; then
      echo "    location / { return 301 https://$DOMAIN\$request_uri; }"
      echo "}"
      echo "server {"
      echo "    listen 443 ssl http2; listen [::]:443 ssl http2;"
      echo "    server_name $DOMAIN;"
      echo "    ssl_certificate $CERT;"
      echo "    ssl_certificate_key /etc/letsencrypt/live/$DOMAIN/privkey.pem;"
    fi
    echo "    auth_basic \"Aven staging\";"
    echo "    auth_basic_user_file $HT;"
    echo "    add_header X-Robots-Tag \"noindex, nofollow\" always;"
    echo "    client_max_body_size 200m;"
    echo "    location /media/ { alias $DATA/uploads/; try_files \$uri =404; }"
    echo "    location / {"
    echo "        proxy_pass http://127.0.0.1:$PORT;"
    echo "        proxy_set_header Host \$host;"
    echo "        proxy_set_header X-Real-IP \$remote_addr;"
    echo "        proxy_set_header X-Forwarded-Proto \$scheme;"
    echo "    }"
    echo "}"
  } > "/etc/nginx/sites-available/$NAME"
  ln -sf "/etc/nginx/sites-available/$NAME" "/etc/nginx/sites-enabled/$NAME"
  nginx -t 2>/dev/null && systemctl reload nginx
}
mkdir -p /var/www/aven-soon
write_site || die "nginx config failed"
if [ ! -f "$CERT" ] && command -v certbot >/dev/null; then
  certbot certonly --webroot -w /var/www/aven-soon -d "$DOMAIN" --non-interactive --keep-until-expiring >/dev/null 2>&1 && ok "SSL certificate issued" || warn "SSL not issued (check DNS for $DOMAIN); staging works on http for now"
  write_site
fi
ok "nginx ready"

say "5. Admin for staging"
if [ "$("${PSQL[@]}" -d "$DB" -c "select count(*) from admins")" = "0" ]; then
  read -r -p "   username for the staging panel: " U </dev/tty
  sudo -u aven env $(grep -v '^#' "$ETC/aven.env" | xargs) ./node/bin/node scripts/create-admin.mjs "$U" owner </dev/tty || warn "admin not created"
fi

echo
echo "Staging: https://$DOMAIN  (panel: /admin). Demo products included; payments: set gateway 'test' in its panel."
echo "Real site and rava are not touched. Remove anytime: sudo bash $0 --remove"
