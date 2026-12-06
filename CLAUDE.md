# راهنمای ادامهٔ کار روی Aven (برای دستیار هوش مصنوعی و برنامه‌نویس)

فروشگاه لباس لوکس Aven Collection: سایت **اختصاصی** Next.js 16 + PostgreSQL در `web/` (فروشگاه + پنل مدیریت).
فارسی و راست‌چین، قیمت‌ها به تومان و شامل مالیات. وردپرس کنار گذاشته شد (docs/DECISIONS.md تصمیم ۱۱).

## پیش از هر کاری بخوانید
1. `docs/ROADMAP.md` — وضعیت و کار بعدی
2. `docs/DECISIONS.md` — تصمیم‌ها؛ بدون دلیل جدی و ثبت تصمیم تازه عوضشان نکنید
3. `docs/web/ARCHITECTURE.md` — ساختار کد و قراردادها
4. `design/index.html` — منبع درست ظاهر فروشگاه؛ `web/src/styles/shop.css` باید با آن یکی بماند

## قواعد
- هر متن یا گزینه‌ای که صاحب فروشگاه ممکن است بخواهد عوض کند، در پنل باشد: `DEFAULTS` در `web/src/lib/settings.ts` + فیلد در `web/src/app/admin/(panel)/settings/fields.ts`.
- قیمت و موجودی فقط روی سرور حساب می‌شوند (`lib/pricing.ts`، `lib/orders.ts`). HTML ورودی پنل با `cleanHtml` پاک می‌شود.
- هر server action پنل با `adminFor(area)` و هر صفحه با `requireAdmin(area)` شروع شود.
- در `sql\`...\`` خام، `${schema.x.id}` در کوئری تک‌جدولی بدون نام جدول چاپ می‌شود: در زیرکوئری‌ها `"table"."column"` بنویسید. Date را مستقیم در sql خام نگذارید (`toISOString()` + `::timestamptz`).
- بعد از هر تغییر: `npx tsc --noEmit`، `npm test`، و برای تغییرهای مهم `node tests/e2e.mjs` روی سایت در حال اجرا. تغییر schema → `npm run db:generate`.
- نسخه را در `web/package.json` بالا ببرید؛ `docs/CHANGELOG.md` و `docs/ROADMAP.md` را به‌روز کنید.
- اسکریپت‌های `scripts/server/` فقط ASCII (کاربر در PowerShell می‌چسباند) و هرگز نباید به rava دست بزنند (`rava.service`، `postgresql@16-main`، سایت nginx آن).
- هیچ رمز یا کلیدی در مخزن یا گفتگو نیست؛ رمزها فقط در `/etc/aven/aven.env` و پنل.
- پیام کامیت‌ها فارسی و کامل باشد: چه تغییر کرد، چرا، و قدم بعد.
- کارهای حقوقی، مالیاتی و درگاه با صاحب برند است (👤 در ROADMAP)؛ کد فقط جای اتصالشان را آماده می‌کند. قالب ایمیل سفارش لازم نیست.
