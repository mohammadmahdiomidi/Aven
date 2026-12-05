# کش صفحه با Nginx (fastcgi_cache) روی سرور Aven

**چرا:** صفحه‌ها به‌جای اجرای PHP و دیتابیس در هر بازدید، از کش آماده تحویل داده می‌شوند؛ چند برابر سریع‌تر و
با مصرف خیلی کمتر رم (روی این سرور، rava بیشتر رم را مصرف می‌کند؛ پس این کار مهم است).

**چه چیزی کش نمی‌شود:** مدیر واردشده، هر کسی که سبد خرید یا علاقه‌مندی دارد، سبد/تسویه‌حساب/حساب من
(ووکامرس برایشان هدر no-store می‌فرستد)، درخواست‌های POST، نشانی‌های دارای `?`، پیشخوان و ورود.

**پاک شدن:** قالب (inc/cache.php) با هر تغییر محصول، موجودی، برگه، منو یا سفارشی‌سازی، کش را پاک می‌کند.
دکمهٔ «پاک کردن کش» هم در نوار بالای سایت برای مدیر هست. عمر هر صفحه در کش ۱۰ دقیقه است.

## نصب (روی سرور، یکجا بچسبانید)

```bash
cat > /root/aven-cache.sh <<'SCRIPT'
#!/bin/bash
set -e
SITE=/etc/nginx/sites-available/aven
cp $SITE /root/aven-nginx-backup.conf
mkdir -p /var/cache/nginx/aven && chown www-data:www-data /var/cache/nginx/aven

cat > /etc/nginx/conf.d/aven-cache.conf <<'EOF2'
fastcgi_cache_path /var/cache/nginx/aven levels=1:2 keys_zone=AVEN:32m max_size=512m inactive=60m use_temp_path=off;
map $http_cookie $aven_cookie_skip {
    default 0;
    ~*wordpress_logged_in_ 1;
    ~*woocommerce_items_in_cart 1;
    ~*wp_woocommerce_session_ 1;
    ~*aven_wishlist 1;
    ~*comment_author_ 1;
}
EOF2

cat > /etc/nginx/snippets/aven-cache.conf <<'EOF2'
set $aven_skip $aven_cookie_skip;
if ($request_method = POST) { set $aven_skip 1; }
if ($query_string != "") { set $aven_skip 1; }
if ($request_uri ~* "/wp-admin/|/wp-login\.php|/xmlrpc\.php|/wp-cron\.php|/feed/|sitemap") { set $aven_skip 1; }
fastcgi_cache AVEN;
fastcgi_cache_key "$scheme$request_method$host$request_uri";
fastcgi_cache_valid 200 301 10m;
fastcgi_cache_bypass $aven_skip;
fastcgi_no_cache $aven_skip;
fastcgi_cache_use_stale error timeout updating http_500 http_503;
fastcgi_cache_lock on;
add_header X-Aven-Cache $upstream_cache_status;
EOF2

grep -q "snippets/aven-cache.conf" $SITE || sed -i 's|fastcgi_pass unix:/run/php/aven.sock;|fastcgi_pass unix:/run/php/aven.sock;\n        include snippets/aven-cache.conf;|' $SITE

if nginx -t; then
  systemctl reload nginx
  echo "nginx OK"
else
  cp /root/aven-nginx-backup.conf $SITE
  rm -f /etc/nginx/conf.d/aven-cache.conf /etc/nginx/snippets/aven-cache.conf
  nginx -t && systemctl reload nginx
  echo "!! failed - rolled back, nothing changed"; exit 1
fi
echo "== CHECK (first MISS, then HIT)"
for i in 1 2; do curl -s -o /dev/null -D - https://aven-collection.com/ | grep -i x-aven-cache; done
SCRIPT
bash /root/aven-cache.sh
```

نتیجهٔ درست: `nginx OK` و در بخش CHECK اول `MISS` بعد `HIT`.
(تا وقتی حالت «به‌زودی» ووکامرس روشن است، صفحهٔ «به‌زودی» کش می‌شود؛ با خاموش کردنش کش خودکار پاک می‌شود.)

## برگرداندن (اگر مشکلی دیدید)

```bash
cp /root/aven-nginx-backup.conf /etc/nginx/sites-available/aven && rm -f /etc/nginx/conf.d/aven-cache.conf /etc/nginx/snippets/aven-cache.conf && nginx -t && systemctl reload nginx
```

## بررسی وضعیت

```bash
curl -s -o /dev/null -D - https://aven-collection.com/ | grep -i x-aven-cache
du -sh /var/cache/nginx/aven
```
