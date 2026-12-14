/**
 * دادهٔ پایهٔ فروشگاه — فقط وقتی جدول خالی است چیزی اضافه می‌کند (اجرای دوباره بی‌خطر است).
 *   node scripts/seed.mjs          دسته‌ها، رنگ‌ها، روش‌های ارسال، کد تخفیف خوش‌آمد، برگه‌ها
 *   node scripts/seed.mjs --demo   به‌علاوهٔ ۸ محصول نمونه برای آزمایش (بعداً از پنل حذفشان کنید)
 */
import { connect } from "./_db.mjs";

const db = await connect();
const empty = async (t) => Number((await db.q(`select count(*)::int as n from ${t}`))[0].n) === 0;
const done = [];

if (await empty("categories")) {
  const cats = [
    ["party", "مجلسی", "لباس‌های شب و مهمانی از ساتن، کرپ و ابریشم.", "party", 1],
    ["daily", "روزمره", "پوشش روزانهٔ آرام و خوش‌دوخت.", "daily", 2],
    ["acc", "اکسسوری", "روسری، شال و جزئیاتی که استایل را کامل می‌کنند.", "acc", 3],
  ];
  for (const c of cats) await db.q("insert into categories (slug, name, description, icon, sort) values ($1,$2,$3,$4,$5)", c);
  done.push("categories");
}

if (await empty("colors")) {
  const colors = [
    ["black", "مشکی", "#1A1A1A"],
    ["ivory", "شیری", "#F3EEE4"],
    ["champagne", "شامپاینی", "#D9C7A3"],
    ["navy", "سرمه‌ای", "#1F2A44"],
    ["burgundy", "زرشکی", "#6E1E2B"],
    ["olive", "زیتونی", "#6B6B47"],
  ];
  let i = 0;
  for (const c of colors) await db.q("insert into colors (slug, name, hex, sort) values ($1,$2,$3,$4)", [...c, i++]);
  done.push("colors");
}

if (await empty("shipping_methods")) {
  await db.q("insert into shipping_methods (name, description, cost, provinces, free_eligible, sort, cities, cutoff_hour) values ($1,$2,$3,$4,$5,$6,$4,16)", ["پیک همان‌روز", "سفارش‌های پیش از ساعت ۱۶، همان روز", 150000, "تهران", true, 1]);
  await db.q("insert into shipping_methods (name, description, cost, provinces, free_eligible, sort, min_days, max_days) values ($1,$2,$3,$4,$5,$6,1,2)", ["تیپاکس", "۱ تا ۲ روز کاری", 180000, "all", true, 2]);
  await db.q("insert into shipping_methods (name, description, cost, provinces, free_eligible, sort, min_days, max_days) values ($1,$2,$3,$4,$5,$6,2,4)", ["پست پیشتاز", "۲ تا ۴ روز کاری", 120000, "all", true, 3]);
  done.push("shipping");
}

if (await empty("coupons")) {
  await db.q(
    "insert into coupons (code, description, type, amount, max_discount, first_order_only, per_customer_limit, is_active) values ($1,$2,$3,$4,$5,$6,$7,$8)",
    ["WELCOME", "۱۰٪ تخفیف اولین خرید اعمال شد.", "percent", 10, 2000000, true, 1, false],
  );
  done.push("coupons (WELCOME, inactive)");
}

if (await empty("pages")) {
  const P = (t) => t.trim().split("\n\n").map((x) => (x.startsWith("## ") ? `<h2>${x.slice(3)}</h2>` : `<p>${x}</p>`)).join("");
  const pages = [
    ["about", "درباره Aven", "published", P(`
Aven Collection برای زنانی ساخته شده که لوکس را در سکوت و جزئیات می‌بینند، نه در شلوغی.

هر لباس در تعداد محدود و با پارچه‌های انتخاب‌شده — ساتن، کرپ و ابریشم — دوخته می‌شود و پیش از ارسال یک‌به‌یک بازبینی می‌شود.

## Sewn with love, worn with confidence
ما باور داریم لباس خوب، اعتمادبه‌نفس را آرام و بی‌صدا با خود می‌آورد.`)],
    ["shipping", "ارسال و تحویل", "published", P(`
## روش‌های ارسال
پیک همان‌روز در تهران (سفارش‌های پیش از ساعت ۱۶)، تیپاکس و پست پیشتاز برای سایر شهرها.

## هزینه
سفارش‌های بالای ۳۰ میلیون تومان ارسال رایگان دارند. هزینهٔ دیگر سفارش‌ها هنگام خرید نمایش داده می‌شود.

## بسته‌بندی
همهٔ سفارش‌ها در جعبهٔ هدیهٔ Aven ارسال می‌شوند. اگر سفارش هدیه است، هنگام خرید گزینهٔ «ارسال به‌عنوان هدیه» را بزنید تا قیمت داخل بسته نباشد.`)],
    ["returns", "تعویض و بازگشت", "draft", P(`
تا ۷ روز کاری پس از تحویل، اگر لباس پوشیده نشده و برچسب آن سالم باشد، امکان تعویض سایز یا بازگشت وجه وجود دارد.

برای شروع، از «حساب من › سفارش‌ها» یا تماس با پشتیبانی درخواست دهید.

(این متن پیش‌نویس است؛ پیش از انتشار با شرایط نهایی خودتان جایگزین کنید.)`)],
    ["contact", "تماس با ما", "published", P(`
برای مشاورهٔ سایز، پیگیری سفارش یا هر پرسشی، از راه‌های زیر با ما در تماس باشید. شماره و نشانی را از «پنل › تنظیمات › فروشگاه» وارد کنید تا در پابرگ سایت نمایش داده شود.`)],
    ["size-guide", "راهنمای سایز", "published", P(`
## چطور اندازه بگیریم
<b>سینه:</b> دور پرترین قسمت سینه. <b>کمر:</b> باریک‌ترین قسمت کمر. <b>باسن:</b> دور پرترین قسمت باسن.

جدول سایز در صفحهٔ هر محصول نمایش داده می‌شود. اگر اندازه‌هایتان را در «حساب من › اندازه‌های من» ثبت کنید، سایز پیشنهادی را خودکار می‌بینید.`)],
    ["privacy", "حریم خصوصی", "draft", P(`
اطلاعات شما (نام، موبایل، نشانی) فقط برای پردازش و ارسال سفارش استفاده می‌شود و در اختیار دیگران قرار نمی‌گیرد.

(این متن پیش‌نویس است؛ پیش از انتشار تکمیلش کنید.)`)],
    ["terms", "قوانین و مقررات", "draft", P(`
(پیش‌نویس) شرایط خرید، پرداخت، ارسال و بازگشت را اینجا بنویسید. اینماد معمولاً وجود این صفحه را بررسی می‌کند.`)],
  ];
  for (const p of pages) await db.q("insert into pages (slug, title, status, content) values ($1,$2,$3,$4)", p);
  done.push("pages");
}

if (process.argv.includes("--demo") && (await empty("products"))) {
  const cat = Object.fromEntries((await db.q("select id, slug from categories")).map((r) => [r.slug, r.id]));
  const col = Object.fromEntries((await db.q("select id, slug from colors")).map((r) => [r.slug, r.id]));
  const demo = [
    ["satin-evening-dress", "پیراهن شب ساتن «لونا»", "party", 18500000, 22000000, ["black", "champagne"]],
    ["crepe-maxi-dress", "پیراهن ماکسی کرپ «نورا»", "party", 15900000, null, ["navy", "burgundy"]],
    ["silk-wrap-dress", "پیراهن جلوبسته ابریشم «سارا»", "party", 21000000, null, ["ivory"]],
    ["linen-shirt-dress", "پیراهن کتان روزمره «آوا»", "daily", 6900000, null, ["ivory", "olive"]],
    ["wide-leg-trousers", "شلوار پاچه‌گشاد «ترا»", "daily", 4800000, null, ["black", "navy"]],
    ["knit-cardigan", "ژاکت بافت «مهتاب»", "daily", 5600000, null, ["champagne"]],
    ["silk-scarf", "روسری ابریشم «گلاره»", "acc", 2900000, null, ["burgundy", "navy"]],
    ["satin-clutch", "کیف دستی ساتن «شب»", "acc", 3700000, null, ["black"]],
  ];
  let i = 0;
  for (const [slug, name, c, price, compare, colors] of demo) {
    const sized = c !== "acc";
    const [p] = await db.q(
      `insert into products (slug, name, category_id, status, price, compare_at_price, short_description, description, care, is_new, has_sizes, sort)
       values ($1,$2,$3,'active',$4,$5,$6,$7,$8,$9,$10,$11) returning id`,
      [slug, name, cat[c], price, compare, "محصول نمونه برای آزمایش سایت.", "<p>این یک محصول نمونه است. پس از آماده شدن عکس‌ها و اطلاعات واقعی، از پنل ویرایش یا حذفش کنید.</p>", "خشک‌شویی\nاتو با حرارت کم از پشت", i < 3, sized, i],
    );
    for (const cs of colors) {
      for (const size of sized ? ["S", "M", "L"] : [""]) {
        await db.q("insert into variants (product_id, size, color_id, stock) values ($1,$2,$3,$4)", [p.id, size, col[cs], size === "L" ? 0 : 3]);
      }
    }
    i++;
  }
  done.push("demo products");
}

await db.end();
console.log(done.length ? `OK: seeded ${done.join(", ")}` : "OK: nothing to seed (tables already have data)");
