# سرور فعلی Aven (پارس‌پک) — وضعیت نصب

آخرین به‌روزرسانی: آذر ۱۴۰۵. این فایل **هیچ رمزی ندارد**؛ رمزها فقط روی سرور هستند.

## مشخصات

| مورد | مقدار |
|---|---|
| ارائه‌دهنده | پارس‌پک، سرور مجازی Ubuntu 24.04 |
| IP | `45.149.79.133` |
| منابع | ۳٫۸ گیگ رم + ۴ گیگ swap، ۸۷ گیگ دیسک |
| سایت دیگر روی همین سرور | rava (`ravabourse.ir`؛ Python/uvicorn روی 127.0.0.1:8100 + PostgreSQL 16) — **دست نزنید** |
| DNS | CDN پارس‌پک، پروکسی خاموش («فقط DNS»)؛ رکورد A برای `@`، `www`، `*` → IP بالا |
| Nameserverهای دامنه | `alluvium.parspack.net`، `wind.parspack.net` (مخصوص حساب؛ **نه** `ns1/ns2.parspack.co`) |

## چه چیزی کجاست

| بخش | مسیر/نام |
|---|---|
| وردپرس | `/var/www/aven` (مالک `www-data`) |
| تنظیمات وردپرس | `/var/www/aven/wp-config.php` (رمز دیتابیس اینجاست؛ پیشوند جدول `avn_`) |
| دیتابیس | MariaDB، فقط `127.0.0.1:3306`، پایگاه `aven_wp`، کاربر `aven` |
| تنظیم MariaDB | `/etc/mysql/mariadb.conf.d/60-aven.cnf` (buffer 128M، حداکثر ۴۰ اتصال) |
| PHP | PHP 8.3-FPM، pool `aven` در `/etc/php/8.3/fpm/pool.d/aven.conf` (ondemand، حداکثر ۶)، سوکت `/run/php/aven.sock`؛ pool پیش‌فرض `www.conf.disabled` |
| تنظیمات PHP | `/etc/php/8.3/fpm/conf.d/99-aven.ini` (حافظه 256M، آپلود 64M) |
| Nginx | `/etc/nginx/sites-available/aven` (لینک در sites-enabled)؛ rava در `sites-enabled/rava` جداست |
| SSL | Let's Encrypt با certbot؛ تمدید خودکار؛ اعتبار فعلی تا ۲۰۲۷-۰۳-۰۵ |

## تقسیم منابع با rava (systemd، بدون ری‌استارت اعمال شد)

| سرویس | CPUWeight / IOWeight | حافظهٔ رزرو |
|---|---|---|
| mariadb، php8.3-fpm (Aven) | 800 | 700M و 300M (MemoryLow) |
| rava، postgresql@16-main | 200 | — (بدون سقف؛ rava حدود ۳ گیگ مصرف دارد و سقف آن را از کار می‌اندازد) |

سهم پردازنده فقط هنگام رقابت اعمال می‌شود. برگرداندن:
```bash
rm -rf /etc/systemd/system.control/{mariadb,php8.3-fpm,rava,postgresql@16-main}.service.d && systemctl daemon-reload
```
**پیشنهاد:** با شروع فروش، رم سرور به ۸ گیگ ارتقا یابد.

## درس‌هایی که در نصب گرفته شد

- آینهٔ مخزن پارس‌پک (`repo.abrha.net`) گاهی وسط همگام‌سازی است؛ `apt-get update` را با غیرفعال کردن DEP-11 اجرا کنید (فایل‌های فهرست اپ لازم نیست).
- در ترمینال SSH از `set -e` مستقیم استفاده نکنید؛ اسکریپت را در فایل بنویسید و با `bash` اجرا کنید.
- متن فارسی را داخل اسکریپت‌های چسباندنی نگذارید؛ PowerShell آن را به‌هم می‌ریزد.
- `dns.google` و بعضی سرویس‌های خارجی از سرور ایران در دسترس نیستند؛ برای بررسی DNS از `dig` (بستهٔ dnsutils) استفاده کنید.
- پارس‌پک برای هر حساب Nameserver مخصوص می‌دهد (صفحهٔ «بررسی اجمالی» CDN). با Nameserver عمومی، جواب `REFUSED` و در نتیجه `SERVFAIL` می‌گیرید.

## بررسی سریع سلامت
```bash
systemctl is-active nginx mariadb php8.3-fpm rava.service postgresql@16-main.service
curl -sI https://aven-collection.com | head -1
for u in rava postgresql@16-main mariadb php8.3-fpm; do echo "$u $(( $(systemctl show -p MemoryCurrent --value $u.service) / 1048576 )) MB"; done
```

## کش صفحه

نصب و برگرداندن: [`server/nginx-cache.md`](server/nginx-cache.md). پوشهٔ کش: `/var/cache/nginx/aven`.

## به‌روزرسانی قالب روی سرور
از پیشخوان: نمایش > پوسته‌ها > افزودن > بارگذاری فایل zip نسخهٔ جدید (وردپرس می‌پرسد جایگزین شود؛ «جایگزینی» را بزنید).
