# Aven Collection

فروشگاه اینترنتی لباس لوکس **Aven Collection** — دامنه: `aven-collection.com`

*Sewn with love, worn with confidence.*

## این مخزن چه دارد

| مسیر | چیست |
|---|---|
| [`design/`](design/) | طراحی مرجع و تأییدشدهٔ کل فروشگاه (یک فایل HTML که در مرورگر باز می‌شود) |
| [`wp-content/themes/aven/`](wp-content/themes/aven/) | قالب اختصاصی وردپرس/ووکامرس که از روی طراحی ساخته می‌شود |
| [`docs/`](docs/) | همهٔ مستندات پروژه |
| `docker-compose.yml` | اجرای سایت روی کامپیوتر خودتان برای توسعه |

## وضعیت فعلی (قالب نسخهٔ ۰.۱.۰)

- ✅ طراحی کامل همهٔ صفحه‌ها تأیید شده.
- ✅ پایهٔ قالب: سربرگ، پابرگ، صفحهٔ اول کامل، کارت محصول، سبد خرید کشویی با به‌روزرسانی زنده، جست‌وجو، خبرنامه، صفحهٔ ۴۰۴.
- 🔄 صفحه‌های محصول، سبد، تسویه‌حساب و حساب کاربری فعلاً با ظاهر پیش‌فرض ووکامرسِ هماهنگ‌شده با رنگ‌های برند کار می‌کنند؛ بازنویسی دقیق آن‌ها مطابق طراحی، گام بعد است.
- 👤 اینماد، درگاه پرداخت، مالیات و قراردادهای ارسال را صاحب برند به‌موازات پیش می‌برد.

جزئیات و کارهای مانده: [`docs/ROADMAP.md`](docs/ROADMAP.md)

## مستندات

| فایل | برای چه |
|---|---|
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | چه چیزی انجام شده و چه مانده |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | چرا این‌طور ساخته شده (ووکامرس یا Next.js، و...) |
| [`docs/SETUP.md`](docs/SETUP.md) | اجرای محلی، تنظیمات ووکامرس، انتشار روی سرور، افزونه‌های لازم |
| [`docs/THEME.md`](docs/THEME.md) | ساختار کد قالب و قراردادهای نوشتن کد |
| [`docs/BRAND.md`](docs/BRAND.md) | رنگ‌ها، فونت‌ها، شعارها |
| [`docs/CHANGELOG.md`](docs/CHANGELOG.md) | تاریخچهٔ نسخه‌ها |
| [`design/README.md`](design/README.md) | صفحه‌های طراحی و قواعد کسب‌وکاری (ارسال، تخفیف، سایز) |

## شروع سریع

```bash
git clone https://github.com/mohammadmahdiomidi/aven.git
cd aven
docker compose up -d
```

سپس `http://localhost:8080` و ادامه طبق [`docs/SETUP.md`](docs/SETUP.md).

## ادامهٔ کار در جای دیگر

هر کس (برنامه‌نویس یا دستیار هوش مصنوعی) که کار را ادامه می‌دهد، به این ترتیب بخواند:
`README.md` ← `docs/ROADMAP.md` ← `docs/DECISIONS.md` ← `docs/THEME.md` ← `design/index.html`.
پس از هر تغییر: `docs/CHANGELOG.md` و `docs/ROADMAP.md` را به‌روز کنید و تصمیم‌های مهم را به `docs/DECISIONS.md` اضافه کنید.
