# نصب سایت اختصاصی روی سرور پارس‌پک

سرور: Ubuntu 24.04، IP `45.149.79.133`. سایت rava روی همین سرور است و **هیچ‌کدام از مراحل زیر به آن دست نمی‌زند**
(دیتابیس Aven یک خوشهٔ PostgreSQL جدا روی پورت 5433 است؛ rava روی 5432 می‌ماند).

## ۱. گرفتن فایل انتشار

با هر push، GitHub Actions سایت را می‌سازد، آزمایش می‌کند و فایل نهایی را منتشر می‌کند:
**GitHub › مخزن Aven › Releases › `web-v1.1.0`** → دو فایل `aven-web-1.1.0.tar.gz` و `aven-web-1.1.0.tar.gz.sha256` را دانلود کنید.
(اگر آنجا نبود: تب Actions › آخرین اجرای `web-release` › بخش Artifacts.)

این فایل همه‌چیز را دارد، حتی خود Node.js؛ سرور به اینترنت خارجی یا npm نیازی ندارد.

**راه ساده — دانلود مستقیم روی سرور** (اگر سرور به github.com دسترسی دارد):
```bash
cd /root && curl -fLO https://github.com/mohammadmahdiomidi/Aven/releases/download/web-v1.1.0/aven-web-1.1.0.tar.gz && curl -fLO https://github.com/mohammadmahdiomidi/Aven/releases/download/web-v1.1.0/aven-web-1.1.0.tar.gz.sha256 && sha256sum -c aven-web-1.1.0.tar.gz.sha256
```
باید `OK` چاپ شود. اگر دانلود نشد، روی کامپیوتر خودتان دانلود کنید و به سرور بفرستید
(در ویندوز از PowerShell یا با WinSCP):
```bash
scp aven-web-1.1.0.tar.gz aven-web-1.1.0.tar.gz.sha256 root@45.149.79.133:/root/
```

## ۲. حذف وردپرس قبلی (یک بار)

روی سرور (SSH):
```bash
cd /root && tar -xzf aven-web-1.1.0.tar.gz aven-web-1.1.0/server-scripts
```
```bash
sudo bash /root/aven-web-1.1.0/server-scripts/remove-wordpress.sh
```
اسکریپت اول فهرست کارها را نشان می‌دهد و `YES` می‌خواهد. کارهایش:
- پشتیبان از دیتابیس و عکس‌های وردپرس در `/root/aven-wp-backup-<تاریخ>/` (بعداً می‌توانید پاکش کنید)
- صفحهٔ موقت «coming soon» روی دامنه (گواهی SSL حفظ می‌شود)
- حذف کامل وردپرس، MariaDB، PHP و کش Nginx مربوط به Aven
- اگر حذف بسته‌ها بخواهد چیزی غیر از PHP/MariaDB را بردارد، **بدون هیچ تغییری متوقف می‌شود**
- در پایان وضعیت rava را قبل و بعد نشان می‌دهد

## ۳. نصب سایت تازه

```bash
sudo bash /root/aven-web-1.1.0/server-scripts/install.sh /root/aven-web-1.1.0.tar.gz
```
کارها: کاربر سیستمی `aven`، خوشهٔ PostgreSQL جدا (`postgresql@16-aven`، پورت 5433)، فایل تنظیمات `/etc/aven/aven.env`
(رمز دیتابیس و کلید محرمانه خودکار ساخته می‌شوند و جایی نمایش داده نمی‌شوند)، ساخت جدول‌ها و دادهٔ پایه
(دسته‌ها، رنگ‌ها، روش‌های ارسال، برگه‌ها)، سرویس `aven-web`، Nginx با همان گواهی SSL، پشتیبان شبانه.
در پایان **نام کاربری و رمز مالک پنل** را می‌پرسد (رمز هنگام تایپ دیده نمی‌شود؛ حداقل ۱۰ نویسه).

سهم پردازنده: Aven ۸۰۰ و rava ۲۰۰ (همان ۸۰٪/۲۰٪، فقط وقتی هر دو مشغول‌اند اعمال می‌شود).

## ۴. پس از نصب، در پنل (`https://aven-collection.com/admin`)

1. **تنظیمات › فروشگاه:** تلفن، ایمیل، نشانی، لینک مشاوره. «حالت به‌زودی» روشن است: تا روز افتتاح فقط مدیران فروشگاه را می‌بینند.
2. **تنظیمات › پیامک:** ملی پیامک، نام کاربری، **کلید API تازه** (کلید قبلی در تصویرها دیده شده بود؛ در پنل ملی پیامک عوضش کنید)، کد الگوها. «ارسال آزمایشی» را بزنید. IP سرور را در پنل ملی پیامک مجاز کنید.
3. **تنظیمات › پرداخت:** تا گرفتن درگاه، «آزمایشی» برای تست کامل خرید. بعد از قرارداد: مرچنت زرین‌پال یا زیبال.
4. **کاتالوگ › محصولات:** محصولات واقعی با عکس، فیلم، ۳۶۰ و سه‌بعدی. راهنما: [ADMIN-GUIDE.md](ADMIN-GUIDE.md).
5. **محتوا:** صفحهٔ اول، منوها، برگه‌های قوانین/حریم خصوصی/بازگشت (الان پیش‌نویس‌اند).
6. **تنظیمات › فروشگاه › کد اینماد:** پس از گرفتن نماد.
7. روز افتتاح: «حالت به‌زودی» را خاموش کنید.

## به‌روزرسانی (نسخه‌های بعدی)

فایل نسخهٔ تازه را مثل بالا به `/root` بفرستید، سپس:
```bash
cd /root && tar -xzf aven-web-1.1.0.tar.gz aven-web-1.1.0/server-scripts
```
```bash
sudo bash /root/aven-web-1.1.0/server-scripts/update.sh /root/aven-web-1.1.0.tar.gz
```
تنظیمات، دیتابیس و عکس‌ها دست نمی‌خورند؛ تغییرات دیتابیس خودکار اعمال می‌شود؛ اگر نسخهٔ تازه بالا نیاید، خودکار به نسخهٔ قبل برمی‌گردد.
۳ نسخهٔ آخر در `/opt/aven/releases` نگه داشته می‌شود.

## پس از نصب ۱.۱ (یک بار)

- **پیامک‌های تازه:** در پنل ملی پیامک این الگوها را بسازید و پس از تأیید، کدشان را در «تنظیمات › پیامک» وارد کنید
  (متن پیشنهادی زیر هر فیلد آمده): پیام به مدیر، یادآوری سبد، درخواست نظر، کارت هدیه، وضعیت مرجوعی.
- **هشدارها:** «تنظیمات › هشدار و گزارش» → موبایل خودتان.
- **پشتیبان بیرون از سرور:** در پنل پارس‌پک (یا آروان) یک «فضای ابری/Object Storage» و یک bucket بسازید، کلیدها را بگیرید و روی سرور در فایل زیر وارد کنید (کلیدها را در چت نفرستید):
  ```bash
  sudo nano /etc/aven/backup.env
  ```
  سپس آزمایش (یک پشتیبان کامل هم همان لحظه فرستاده می‌شود):
  ```bash
  sudo bash /opt/aven/current/server-scripts/offsite-test.sh
  ```
- **CDN (اختیاری):** اگر پروکسی CDN پارس‌پک را روشن کردید، محدودهٔ IP های CDN را از پارس‌پک بگیرید و:
  ```bash
  sudo bash /opt/aven/current/server-scripts/cdn-realip.sh 1.2.3.0/24 5.6.7.0/22
  ```
  (بدون این کار، همهٔ بازدیدکننده‌ها یک IP دیده می‌شوند و محدودیت تلاش ورود/پیامک زودتر فعال می‌شود.)
- **نسخهٔ آزمایشی (اختیاری):** برای امتحان نسخه‌های تازه پیش از سایت اصلی:
  ```bash
  sudo bash /opt/aven/current/server-scripts/staging.sh /root/aven-web-1.1.0.tar.gz
  ```
  نشانی: `https://staging.aven-collection.com` (نام کاربری و رمز ورود را اسکریپت یک بار نمایش می‌دهد). حذف: `staging.sh --remove`.

## کارهای روزمره

| کار | دستور |
|---|---|
| وضعیت همه‌چیز (Aven و rava) | `sudo bash /opt/aven/current/server-scripts/status.sh` |
| فراموشی رمز پنل / مدیر تازه | `sudo bash /opt/aven/current/server-scripts/admin.sh <username>` |
| گزارش خطاهای سایت | `journalctl -u aven-web -n 100 --no-pager` |
| راه‌اندازی دوبارهٔ سایت | `sudo systemctl restart aven-web` |
| پشتیبان دستی | `sudo /usr/local/sbin/aven-backup --uploads` |
| گزارش روزانه را همین حالا بفرست | `cd /opt/aven/current && sudo -u aven node/bin/node scripts/cron.mjs daily-test` |
| تایمرها (یادآوری، گزارش، ناظر، پشتیبان) | `systemctl list-timers 'aven-*'` |

## جای هر چیز

| چیز | مسیر |
|---|---|
| برنامه (فقط‌خواندنی) | `/opt/aven/current` → `/opt/aven/releases/<نسخه>` |
| تنظیمات و رمزها | `/etc/aven/aven.env` (فقط root و کاربر aven) |
| عکس‌ها، فیلم‌ها، سه‌بعدی | `/var/lib/aven/uploads` (Nginx مستقیم با کش یک‌ساله می‌دهد) |
| دیتابیس | خوشهٔ `16/aven`، داده در `/var/lib/postgresql/16/aven` |
| پشتیبان‌ها | `/var/backups/aven` |
| Nginx | `/etc/nginx/sites-available/aven` |
| سرویس‌ها | `aven-web`، `postgresql@16-aven`، `aven-backup.timer` |

**پیشنهاد:** پشتیبان‌ها را هر از گاهی به کامپیوتر خودتان هم منتقل کنید (`scp -r root@45.149.79.133:/var/backups/aven .`).
