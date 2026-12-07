# دیتابیس Aven

PostgreSQL 16. تعریف دقیق: `web/src/lib/db/schema.ts`. پول همه‌جا **تومان** و عدد صحیح است.

| جدول | چه چیزی |
|---|---|
| `settings` | تنظیمات پنل (کلید → JSON): store، announcement، home، menu، shop، invoice، loyalty، sms، payment، seo |
| `admins` | مدیران: نام کاربری، هش Argon2id، نقش (owner/manager/staff)، فعال |
| `customers` | مشتری‌ها با موبایل؛ اندازه‌ها (`sizes`)، علاقه‌مندی‌ها (`wishlist`)، یادداشت داخلی |
| `addresses` | نشانی‌های ذخیره‌شدهٔ مشتری |
| `sessions` | نشست‌های ورود (فقط هش توکن) |
| `otp_codes` | کد ورود پیامکی (هش، ۲ دقیقه، ۵ تلاش) |
| `rate_limits` | شمارندهٔ محدودیت تلاش |
| `media` | فایل‌های آپلودی (عکس/فیلم/سه‌بعدی)؛ `variants` = نسخه‌های WebP |
| `categories` | دسته‌ها: نامک، آیکون، بنر، ترتیب، سئو |
| `colors` | رنگ‌ها (نام و کد رنگ) |
| `products` | محصول: قیمت، قیمت قبل از تخفیف، توضیحات، عکس‌ها (`images`)، فریم‌های ۳۶۰ (`spin`)، فیلم، مدل GLB/USDZ، مرتبط‌ها، وضعیت (draft/active/archived) |
| `variants` | تنوع = سایز × رنگ؛ موجودی، قیمت جدا (اختیاری)، کد انبار |
| `pages` | برگه‌های متنی (درباره، ارسال، قوانین…) |
| `coupons` | کد تخفیف: درصد/مبلغ، سقف، حداقل خرید، بازهٔ زمانی، سقف استفاده، هر نفر، خرید اول، ارسال رایگان |
| `shipping_methods` | روش ارسال: هزینه، استان‌ها، مشمول ارسال رایگان |
| `orders` | سفارش (`AVN-10001`…): گیرنده، مبالغ، مالیات داخل مبلغ، درگاه، کد پیگیری، کد رهگیری پست، شمارهٔ مالیاتی، `stock_reduced` |
| `order_items` | اقلام سفارش (کپی نام/قیمت لحظهٔ خرید) |
| `order_events` | تاریخچهٔ سفارش (چه کسی، چه وقت، چه کاری) |
| `restock_requests` | «موجود شد، خبرم کن» |
| `subscribers` | خبرنامه |
| `sms_log` | گزارش پیامک‌ها |
| `carts` | سبد ذخیره‌شده با موبایل برای یادآوری؛ `token` در لینک `/r/`، `reminded_at`، `recovered_order_id` |
| `reviews` | نظر خریدار: امتیاز، متن، اندازه (`fit`)، عکس‌ها، وضعیت (pending/approved/rejected)، پاسخ |
| `looks` | لوک‌بوک: عکس‌ها و نقطه‌های محصول (`images` = `[{mediaId, spots:[{x,y,productId}]}]`) |
| `gift_cards`، `gift_card_uses` | کارت هدیه (کد، مبلغ، موجودی، گیرنده، انقضا) و ریز استفاده/برگشت |
| `return_requests` | مرجوعی/تعویض: اقلام، دلیل، سایز جدید، وضعیت، مبلغ بازپرداخت، `restocked` |

| `appointments` | رزرو مشاورهٔ تصویری |
| `posts` | مقاله‌های ژورنال |
| `promotions` | تخفیف خودکار (درصدی/هدیه، بازه، شمارش معکوس) |
| `search_log` | جست‌وجوها و دفعات بی‌نتیجه |
| `analytics_daily`، `analytics_visitors` | آمار روزانه (بدون کوکی؛ هش روزانهٔ بازدیدکننده) |
| `admin_log` | تاریخچهٔ کارهای مدیران |

ستون‌های تازه در ۱.۲: `products.model_info/measurements/detail_images`، `customers.birthday/birthday_sent_year/ref_code`،
`orders.source/campaign/referrer_id/promotion`، `admins.totp_secret/totp_last_step` (رمزگذاری‌شده).

ستون‌های تازه در ۱.۱: `products.exclusive_until/exclusive_tier` (فروش خصوصی)، `orders.channel` (web/instagram/phone/store)،
`orders.gift_card_code/gift_card_amount`، `orders.review_token`، `order_items.meta` (اطلاعات کارت هدیه)، `shipping_methods.tracking_url`.

## پشتیبان
روی سرور هر شب ساعت ۳:۴۰ در `/var/backups/aven` (۱۴ نسخهٔ دیتابیس، ۴ نسخهٔ هفتگی فایل‌ها). پشتیبان دستی: `sudo /usr/local/sbin/aven-backup --uploads`.

بازگردانی دیتابیس از پشتیبان (سایت چند ثانیه می‌خوابد):
```bash
sudo systemctl stop aven-web
sudo -u postgres dropdb -p 5433 aven && sudo -u postgres createdb -p 5433 -O aven aven
sudo -u postgres pg_restore -p 5433 -d aven --no-owner --role=aven /var/backups/aven/db-YYYYMMDD-HHMM.dump
sudo systemctl start aven-web
```
