# سرور Aven (پارس‌پک)

آخرین به‌روزرسانی: آذر ۱۴۰۵. این فایل **هیچ رمزی ندارد**؛ رمزها فقط روی سرور (`/etc/aven/aven.env`) هستند.
نصب و به‌روزرسانی: [`web/DEPLOY.md`](web/DEPLOY.md).

## مشخصات

| مورد | مقدار |
|---|---|
| ارائه‌دهنده | پارس‌پک، سرور مجازی Ubuntu 24.04 |
| IP | `45.149.79.133` |
| منابع | ۳٫۸ گیگ رم + ۴ گیگ swap، ۸۷ گیگ دیسک |
| سایت دیگر روی همین سرور | rava (`ravabourse.ir`؛ Python/uvicorn روی 127.0.0.1:8100 + PostgreSQL 16 خوشهٔ `main` روی 5432) — **دست نزنید** |
| DNS | CDN پارس‌پک، پروکسی خاموش («فقط DNS»)؛ رکورد A برای `@`، `www`، `*` → IP بالا |
| Nameserverهای دامنه | `alluvium.parspack.net`، `wind.parspack.net` (مخصوص حساب؛ **نه** `ns1/ns2.parspack.co`) |
| SSL | Let's Encrypt با certbot؛ تمدید خودکار؛ اعتبار فعلی تا ۲۰۲۷-۰۳-۰۵ |

## Aven (سایت اختصاصی ۱.۰.۱ — نصب شد، آذر ۱۴۰۵)

| بخش | مسیر/نام |
|---|---|
| سرویس سایت | `aven-web` (Node.js روی 127.0.0.1:3100، کاربر `aven`) |
| دیتابیس | خوشهٔ جدای PostgreSQL `16/aven` روی 127.0.0.1:5433 (`postgresql@16-aven`)، پایگاه و کاربر `aven` |
| کد | `/opt/aven/current` → `/opt/aven/releases/<نسخه>` |
| تنظیمات و رمزها | `/etc/aven/aven.env` |
| عکس/فیلم/سه‌بعدی | `/var/lib/aven/uploads` |
| پشتیبان | `/var/backups/aven` (تایمر `aven-backup.timer`، ۳:۴۰ بامداد)؛ کپی بیرون از سرور با `/etc/aven/backup.env` |
| کارهای زمان‌بندی‌شده (۱.۱) | `aven-cron-every15.timer` (یادآوری سبد/نظر)، `aven-cron-daily.timer` (گزارش ۲۲:۰۰)، `aven-watchdog.timer` (سلامت هر ۲ دقیقه) |
| CDN | `/etc/nginx/snippets/aven-realip.conf` (با `cdn-realip.sh`) |
| نسخهٔ آزمایشی (اختیاری) | `staging.sh` → `aven-staging` روی 127.0.0.1:3101، دیتابیس `aven_staging`، `/opt/aven-staging` |
| Nginx | `/etc/nginx/sites-available/aven`؛ rava در `sites-enabled/rava` جداست |

وردپرس قبلی (MariaDB، PHP 8.3، `/var/www/aven`، کش Nginx) با `remove-wordpress.sh` حذف شد؛ پشتیبانش در `/root/aven-wp-backup-*`.

## تقسیم منابع با rava

| سرویس | CPUWeight / IOWeight |
|---|---|
| `aven-web`، `postgresql@16-aven` | 800 |
| `rava`، `postgresql@16-main` | 200 (از قبل با `systemctl set-property` تنظیم شده؛ دست نمی‌خورد) |

سهم پردازنده فقط هنگام رقابت اعمال می‌شود. `aven-web` حداکثر ۱٫۲ گیگ رم (MemoryMax) و ۳۰۰ مگ رزرو دارد؛ rava سقفی ندارد.
**پیشنهاد:** با شروع فروش، رم سرور به ۸ گیگ ارتقا یابد.

## بررسی سریع سلامت
```bash
sudo bash /opt/aven/current/server-scripts/status.sh
```

## درس‌هایی که در نصب گرفته شد

- آینهٔ مخزن پارس‌پک (`repo.abrha.net`) گاهی وسط همگام‌سازی است؛ برای همین فایل انتشار Aven همه‌چیز (حتی Node.js) را دارد و به apt/npm نیازی نیست.
- در ترمینال SSH از `set -e` مستقیم استفاده نکنید؛ اسکریپت را در فایل بنویسید و با `bash` اجرا کنید.
- متن فارسی را داخل اسکریپت‌های چسباندنی نگذارید؛ PowerShell آن را به‌هم می‌ریزد (اسکریپت‌های `scripts/server` فقط ASCII‌اند).
- `dns.google` و بعضی سرویس‌های خارجی از سرور ایران در دسترس نیستند؛ برای بررسی DNS از `dig` استفاده کنید.
- پارس‌پک برای هر حساب Nameserver مخصوص می‌دهد (صفحهٔ «بررسی اجمالی» CDN). با Nameserver عمومی، جواب `REFUSED` و `SERVFAIL` می‌گیرید.
