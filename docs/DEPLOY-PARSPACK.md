# انتشار روی سرور پارس‌پک (کنار سایت دیگری که روی همان سرور است)

قاعدهٔ اصلی: Aven یک **وردپرس جدا** با **پایگاه دادهٔ جدا** و **پوشهٔ جدا** است. به سایت فعلی دست نمی‌زنیم.
پیش از هر کاری از سایت فعلی پشتیبان بگیرید.

ابتدا ببینید سرور شما کدام نوع است:
- **هاست اشتراکی/ابری با کنترل پنل** (cPanel یا DirectAdmin): بخش «الف».
- **سرور مجازی (VPS) با دسترسی root و SSH**: بخش «ب».

## مرحلهٔ مشترک: دامنه

در پنل ثبت دامنهٔ `aven-collection.com`، رکوردهای DNS را به سرور پارس‌پک بدهید:
- رکورد `A` برای `@` و `www` → IP سرور (یا Nameserverهای پارس‌پک، اگر هاست اشتراکی است و پارس‌پک می‌گوید).
- اگر از CDN ابر آروان استفاده می‌کنید، Nameserverها را به آروان بدهید و رکورد A را در آروان بسازید.
- تغییر DNS تا چند ساعت طول می‌کشد.

## الف) هاست با cPanel یا DirectAdmin

1. **افزودن دامنه:** cPanel → Domains (یا Addon Domains) → `aven-collection.com` با پوشهٔ جدا، مثلاً `aven-collection.com/`.
   در DirectAdmin: Domain Setup → Add Another Domain.
   > اگر پلن شما فقط یک دامنه اجازه می‌دهد، از پشتیبانی پارس‌پک ارتقای پلن بخواهید.
2. **پایگاه داده:** MySQL Databases → پایگاه و کاربر جدید (مثلاً `aven_wp`) با رمز قوی، همهٔ دسترسی‌ها.
3. **نصب وردپرس:** Softaculous (یا WordPress Manager) → نصب روی `aven-collection.com`، زبان فارسی، پیشوند جدول مثلاً `avn_`.
4. **SSL:** SSL/TLS Status → AutoSSL (یا Let's Encrypt در DirectAdmin) برای دامنه و www.
5. **PHP:** نسخهٔ 8.1 یا بالاتر (MultiPHP Manager یا Select PHP Version)، `memory_limit` حداقل 256M.
6. ادامه از «پ».

## ب) سرور مجازی (VPS، اوبونتو)

نمونه با Nginx؛ اگر سایت فعلی با Apache است، همان را با یک VirtualHost جدا ادامه دهید.
```bash
# پوشه و پایگاه دادهٔ جدا
sudo mkdir -p /var/www/aven && cd /var/www/aven
sudo mysql -e "CREATE DATABASE aven_wp CHARACTER SET utf8mb4; CREATE USER 'aven'@'localhost' IDENTIFIED BY 'رمز-قوی'; GRANT ALL ON aven_wp.* TO 'aven'@'localhost';"

# وردپرس
curl -O https://wordpress.org/latest.tar.gz && sudo tar xzf latest.tar.gz --strip-components=1 && rm latest.tar.gz

# قالب از گیت‌هاب
sudo git clone https://github.com/mohammadmahdiomidi/Aven.git /opt/aven
sudo ln -s /opt/aven/wp-content/themes/aven /var/www/aven/wp-content/themes/aven
sudo chown -R www-data:www-data /var/www/aven
```
- یک فایل سایت جدا در `/etc/nginx/sites-available/aven` با `server_name aven-collection.com www.aven-collection.com; root /var/www/aven;` و PHP-FPM، سپس `nginx -t && systemctl reload nginx`.
- SSL: `sudo certbot --nginx -d aven-collection.com -d www.aven-collection.com`
- به‌روزرسانی قالب در آینده: `cd /opt/aven && sudo git pull`
- پشتیبان روزانهٔ پایگاه داده و پوشهٔ `wp-content/uploads` به جای دیگر.

## پ) بعد از نصب وردپرس

1. **قالب:** اگر روش «ب» را نرفتید، فایل zip قالب (`aven-theme-X.Y.Z.zip`) را از **نمایش > پوسته‌ها > افزودن > بارگذاری** نصب و فعال کنید.
2. ادامهٔ مراحل از [`SETUP.md`](SETUP.md): افزونه‌ها، «تنظیمات اولیهٔ Aven»، سفارشی‌سازی.
3. **ملی پیامک** (تنظیمات > پیامک و ورود Aven):
   - سرویس: ملی پیامک؛ نام کاربری پنل؛ **کلید API** (پنل ملی پیامک > تنظیمات > توسعه‌دهندگان) به‌جای رمز.
   - در پنل ملی پیامک **IP سرور** را در «IPهای مجاز» وب‌سرویس ثبت کنید؛ وگرنه خطای ‎-109 می‌گیرید.
     IP سرور را از پارس‌پک یا با دستور `curl ifconfig.me` روی سرور بگیرید.
   - دو الگوی خدماتی (پترن) در پنل بسازید و منتظر تأیید بمانید:
     - کد ورود: `کد ورود شما به Aven: {0}` ← کد عددی الگو را در «الگوی کد ورود» بگذارید.
     - وضعیت سفارش: `شماره سفارش: {0}` و `وضعیت سفارش: {1}` ← در «الگوی وضعیت سفارش».
     - موجود شد: `محصول {0} در سایز/رنگ {1} موجود شد.` ← در «الگوی موجود شد».
     - ملی پیامک «آدرس سایت در عنوان» و «تعریف متغیرها در متن» را لازم می‌داند (تجربهٔ ثبت الگوهای Aven).
   - تیک «فعال» → ذخیره → «ارسال کد آزمایشی» به شمارهٔ خودتان. پیام خطا، علت را دقیق می‌گوید.
4. **کش:** اگر روی سرور LiteSpeed است، افزونهٔ LiteSpeed Cache؛ سبد، تسویه‌حساب و «حساب من» به‌طور پیش‌فرض از کش خارج‌اند.

## نکته‌های ایمنی

- رمزها و کلیدها (پایگاه داده، پنل پیامک، درگاه) را **فقط در پنل سرور یا پیشخوان وردپرس** وارد کنید؛ در چت، ایمیل یا گیت‌هاب نفرستید.
- پیشوند جدول و نام کاربری مدیر را `admin` نگذارید؛ ورود دومرحله‌ای برای مدیر (مثلاً افزونهٔ Two Factor).
- `wp-config.php` و فایل‌های پشتیبان را در گیت‌هاب نگذارید (`.gitignore` این را رعایت می‌کند).
