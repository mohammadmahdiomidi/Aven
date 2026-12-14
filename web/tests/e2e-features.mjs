/**
 * آزمون سرتاسری امکانات ۱.۱: کارت هدیه، سبد رهاشده، سفارش دستی و لینک پرداخت، نظرها، مرجوعی/تعویض،
 * فروش خصوصی، لوک‌بوک، گزارش‌ها، برچسب‌ها، کارهای زمان‌بندی‌شده و هشدارها.
 *   BASE=http://localhost:3100 ADMIN_PASS=... APP_SECRET=<همان سرور> node tests/e2e-features.mjs
 * پیش‌نیاز: دیتابیس تازه با seed:demo و یک مدیر owner؛ آزمون e2e.mjs قبلاً اجرا شده (درگاه آزمایشی روشن).
 */
import crypto from "node:crypto";
import { createRequire } from "node:module";
const req = createRequire(import.meta.url);
const { chromium } = req(process.env.PLAYWRIGHT_PATH || "playwright");
const sharp = req("sharp");

const BASE = process.env.BASE || "http://localhost:3100";
const errors = [];
let step = "";
const ok = (m) => console.log(`  ✓ ${m}`);
const must = (c, m) => { if (!c) throw new Error(`${step}: ${m}`); };
const token = crypto.createHmac("sha256", process.env.APP_SECRET || "").update("aven-cron-v1").digest("hex");
const cron = async (task, extra = "") => (await fetch(`${BASE}/api/internal/cron?task=${task}${extra}`, { method: "POST", headers: { "x-aven-cron": token } })).json();
/** کار زمان‌بندی‌شده را تا وقتی نتیجه بدهد تکرار می‌کند (ساعت سرور ممکن است کند/تند باشد). */
async function cronUntil(task, key) {
  let r;
  for (let i = 0; i < 15; i++) {
    r = await cron(task);
    if (r[key] >= 1) return r;
    await new Promise((s) => setTimeout(s, 1000));
  }
  return r;
}
const jpg = (w, h, c) => sharp({ create: { width: w, height: h, channels: 3, background: c } }).jpeg().toBuffer();

const browser = await chromium.launch();
const watch = (p) => {
  p.on("pageerror", (e) => errors.push(`[pageerror] ${p.url()} ${e.message}`));
  p.on("response", (r) => r.status() >= 500 && errors.push(`[${r.status()}] ${r.url()}`));
  return p;
};
const admin = watch(await (await browser.newContext()).newPage());
const guestCtx = await browser.newContext();
const guest = watch(await guestCtx.newPage());

async function saveSettings(path, fill) {
  await admin.goto(`${BASE}${path}`);
  await fill();
  await admin.getByRole("button", { name: "ذخیره" }).first().click();
  await admin.getByText("ذخیره شد.").first().waitFor();
}
async function testPay(page) {
  await page.waitForURL(/test-gateway/);
  await page.getByRole("link", { name: "پرداخت موفق" }).click();
  await page.waitForURL(/\/order\//);
}
async function fillCheckout(page, mobile) {
  await page.getByLabel("نام و نام خانوادگی").fill("مریم آزمایشی");
  await page.getByLabel("موبایل", { exact: true }).fill(mobile);
  await page.getByLabel("شهر", { exact: true }).fill("تهران");
  await page.getByLabel("نشانی کامل").fill("خیابان ولیعصر، پلاک ۱۰");
  await page.getByLabel("کد پستی").fill("1234567890");
}
async function addToCart(page, slug, color, size) {
  await page.goto(`${BASE}/p/${slug}`);
  if (color) await page.locator(`.sw button[aria-label="${color}"]`).click();
  if (size) await page.locator(".sizes button", { hasText: size }).click();
  await page.getByRole("button", { name: "افزودن به سبد خرید" }).first().click();
  await page.waitForTimeout(400);
}

try {
  step = "health & cron auth";
  must((await fetch(`${BASE}/api/health`)).status === 200, "health 200");
  must((await fetch(`${BASE}/api/internal/cron?task=daily`, { method: "POST" })).status === 403, "cron without token is 403");
  ok("health ok, cron protected");

  step = "admin login + settings";
  await admin.goto(`${BASE}/admin/login`);
  await admin.fill('input[name="username"]', "owner");
  await admin.fill('input[name="password"]', process.env.ADMIN_PASS || "");
  await Promise.all([admin.waitForURL(/\/admin$/), admin.click('button[type="submit"]')]);
  await saveSettings("/admin/settings/sms", async () => {
    await admin.getByLabel("سرویس").selectOption("log");
    const en = admin.getByLabel("پیامک فعال");
    if (!(await en.isChecked())) await en.check();
    for (const l of ["الگوی کد ورود", "الگوی وضعیت سفارش", "الگوی «موجود شد»", "الگوی پیام به مدیر", "الگوی یادآوری سبد", "الگوی درخواست نظر", "الگوی کارت هدیه", "الگوی وضعیت مرجوعی"]) {
      await admin.getByLabel(new RegExp(`^${l}`)).fill("100");
    }
  });
  await saveSettings("/admin/settings/alerts", () => admin.getByLabel(/موبایل مدیران/).fill("09120000001"));
  await saveSettings("/admin/settings/marketing", async () => {
    await admin.getByLabel("چند ساعت پس از رها شدن سبد").fill("0");
    await admin.getByLabel("چند روز پس از «تحویل شد»").fill("0");
  });
  ok("sms (test provider), alerts and reminder settings saved");

  step = "gift card purchase";
  await guest.goto(`${BASE}/gift-card`);
  await guest.locator(".gift-form .chip").first().click();
  await guest.getByLabel("نام گیرنده").fill("سارا");
  await guest.getByLabel("موبایل گیرنده").fill("09121110000");
  await guest.getByLabel("نام شما").fill("مریم آزمایشی");
  await guest.getByLabel("موبایل شما").fill("09125550000");
  await guest.getByRole("button", { name: /پرداخت/ }).click();
  await testPay(guest);
  const code = (await guest.locator(".gift-code").first().textContent())?.trim();
  must(/^AVEN-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code || ""), `gift code shown (${code})`);
  ok(`gift card bought → ${code}`);

  step = "abandoned cart";
  await addToCart(guest, "crepe-maxi-dress", "سرمه‌ای", "S");
  await guest.goto(`${BASE}/checkout`);
  const saved = guest.waitForResponse((r) => r.url().includes("/api/cart/save") && r.status() === 200, { timeout: 15000 });
  await fillCheckout(guest, "09125550000");
  await guest.getByRole("button", { name: /اگر خرید را کامل نکردم/ }).click();
  await saved;
  await guest.waitForTimeout(300);
  const r1 = await cronUntil("every15", "carts");
  must(r1.ok && r1.carts >= 1, `reminder sent (${JSON.stringify(r1)})`);
  await admin.goto(`${BASE}/admin/carts`);
  must(/یادآوری/.test(await admin.textContent("table")), "cart marked reminded");
  const link = await admin.locator('a[href^="/r/"]').first().getAttribute("href");
  const g2 = watch(await (await browser.newContext()).newPage());
  await g2.goto(`${BASE}${link}`);
  await g2.waitForURL(/\/checkout/);
  await g2.locator(".sum").getByText(/نورا/).first().waitFor();
  ok("cart saved, reminder sent, restore link works");

  step = "redeem gift card";
  await guest.getByText("کارت هدیه دارید؟").click();
  await guest.getByLabel("کد کارت هدیه").fill(code.toLowerCase().replace(/-/g, " "));
  await guest.getByRole("button", { name: "اعمال" }).last().click();
  await guest.getByText(/از کارت هدیه کم شد/).waitFor();
  await guest.locator('button[type="submit"].btn.full').click();
  await testPay(guest);
  const orderUrl = guest.url();
  must(/کارت هدیه/.test(await guest.textContent("body")), "order shows gift card line");
  await admin.goto(`${BASE}/admin/gift-cards`);
  const row = admin.locator("tr", { hasText: code });
  must(/۰ تومان/.test(await row.locator("td").nth(3).textContent()), "card balance now 0");
  const r2 = await cron("every15");
  must(r2.carts === 0, "no reminder after purchase");
  ok("gift card applied, balance used, cart marked recovered");

  step = "manual order + pay link";
  await admin.goto(`${BASE}/admin/orders/new`);
  await admin.getByPlaceholder(/جست‌وجوی محصول/).fill("آوا");
  await admin.locator("button.btn.lt.sm", { hasText: "آوا" }).first().click();
  await admin.fill('input[name="name"]', "مشتری اینستاگرام");
  await admin.fill('input[name="mobile"]', "09124440000");
  await admin.selectOption('select[name="province"]', "فارس");
  await admin.fill('input[name="city"]', "شیراز");
  await admin.fill('textarea[name="address"]', "خیابان زند، پلاک ۵");
  await admin.fill('input[name="manualDiscount"]', "100000");
  await admin.getByRole("button", { name: "ثبت سفارش" }).click();
  await admin.waitForURL(/\/admin\/orders\/\d+/);
  const pay = await admin.locator('input[readonly]').inputValue();
  must(/\/pay\/AVN-\d+\?key=/.test(pay), "pay link shown");
  const g3 = watch(await (await browser.newContext()).newPage());
  await g3.goto(pay.replace(/^https?:\/\/[^/]+/, BASE));
  await testPay(g3);
  await admin.reload();
  must(/پرداخت‌شده/.test(await admin.textContent("h1")), "manual order paid via link");
  must(/اینستاگرام/.test(await admin.textContent("body")), "channel shown");
  ok("manual Instagram order, discount, pay link → paid");

  step = "deliver + review request";
  await admin.goto(`${BASE}/admin/orders`);
  await admin.locator("table a b", { hasText: orderUrl.match(/AVN-\d+/)[0] }).click();
  await admin.locator('select[name="status"]').selectOption("delivered");
  await admin.getByRole("button", { name: "ذخیره" }).click();
  await admin.getByText("ذخیره شد.").waitFor();
  const r3 = await cronUntil("every15", "reviews");
  must(r3.reviews >= 1, `review request sent (${JSON.stringify(r3)})`);
  await admin.reload();
  const rlink = await admin.locator('input[readonly]').first().inputValue();
  await guest.goto(rlink.replace(/^https?:\/\/[^/]+/, BASE));
  await guest.locator(".stars-in button").nth(4).click();
  await guest.getByLabel("اندازه").check();
  await guest.getByLabel("نظر شما").fill("پارچه عالی و دوخت بی‌نقص. اندازه دقیق بود.");
  await guest.locator('input[type=file][name="photo"]').setInputFiles({ name: "me.jpg", mimeType: "image/jpeg", buffer: await jpg(900, 1200, { r: 200, g: 180, b: 160 }) });
  await guest.getByRole("button", { name: "ثبت نظر" }).click();
  await guest.getByText("سپاس از نظر شما").waitFor();
  await admin.goto(`${BASE}/admin/reviews`);
  await admin.getByPlaceholder(/پاسخ/).first().fill("سپاس از انتخاب شما.").catch(() => {});
  await admin.locator('textarea[name="reply"]').first().fill("سپاس از انتخاب شما.");
  await admin.getByRole("button", { name: "انتشار" }).first().click();
  await admin.waitForURL(/ok=1/);
  await guest.goto(`${BASE}/p/crepe-maxi-dress`);
  const body = await guest.textContent("#reviews");
  must(/پارچه عالی/.test(body) && /سپاس از انتخاب شما/.test(body), "review + reply on product page");
  const lds = await guest.locator('script[type="application/ld+json"]').allTextContents();
  const prod = lds.map((t) => JSON.parse(t)).flat().find((x) => x["@type"] === "Product");
  must(prod?.aggregateRating?.ratingValue === 5 && prod.aggregateRating.reviewCount === 1, "JSON-LD aggregateRating");
  must(lds.some((t) => t.includes("BreadcrumbList")), "breadcrumb JSON-LD");
  ok("review with photo → approved → shown with rating, JSON-LD valid");

  step = "returns / exchange";
  await guest.goto(orderUrl);
  await guest.getByRole("link", { name: /مرجوعی/ }).click();
  await guest.locator('input[type=checkbox][name^="i"]').first().check();
  await guest.locator('select[name^="s"]').first().selectOption("M");
  await guest.getByRole("button", { name: "ثبت درخواست" }).click();
  await guest.getByText("درخواست شما ثبت شد").waitFor();
  await admin.goto(`${BASE}/admin/inventory?q=${encodeURIComponent("نورا")}`);
  const stockBefore = Number(await admin.locator("tr", { hasText: "S / سرمه‌ای" }).locator("input").inputValue());
  await admin.goto(`${BASE}/admin/returns`);
  await admin.getByRole("button", { name: "تأیید شد؛ لطفاً ارسال کنید" }).click();
  await admin.waitForURL(/ok=1/);
  await admin.getByRole("button", { name: "کالا رسید" }).click();
  await admin.waitForURL(/status=received/);
  await admin.getByRole("button", { name: "تعویض ارسال شد" }).click();
  await admin.waitForURL(/status=exchanged/);
  await admin.goto(`${BASE}/admin/inventory?q=${encodeURIComponent("نورا")}`);
  const stockAfter = Number(await admin.locator("tr", { hasText: "S / سرمه‌ای" }).locator("input").inputValue());
  must(stockAfter === stockBefore + 1, `returned item restocked (${stockBefore} → ${stockAfter})`);
  ok("exchange requested → approved → received (restocked) → exchanged");

  step = "private sale";
  await admin.goto(`${BASE}/admin/products`);
  await admin.locator("table a b", { hasText: "کیف دستی" }).click();
  await admin.fill('input[name="exclusiveUntil"]', "1499/01/01 12:00");
  await admin.getByRole("button", { name: "ذخیرهٔ محصول" }).click();
  await admin.getByText("ذخیره شد.").waitFor();
  const anon = watch(await (await browser.newContext()).newPage());
  await anon.goto(`${BASE}/shop`);
  must(!/کیف دستی/.test(await anon.textContent("main")), "hidden from shop");
  await anon.goto(`${BASE}/p/satin-clutch`);
  must(/فقط برای اعضای ویژه/.test(await anon.textContent("main")), "teaser for non-members");
  await saveSettings("/admin/settings/privateSale", () => admin.getByLabel(/کد لینک دسترسی/).fill("VIP2026"));
  await anon.goto(`${BASE}/vip/VIP2026`);
  await anon.waitForURL(/view=private/);
  must(/کیف دستی/.test(await anon.textContent("main")), "visible with VIP link");
  await anon.goto(`${BASE}/p/satin-clutch`);
  must(await anon.getByRole("button", { name: "افزودن به سبد خرید" }).count() > 0, "buyable with VIP link");
  ok("private sale hidden → teaser → VIP link grants access");

  step = "lookbook";
  await admin.goto(`${BASE}/admin/lookbook/new`);
  await admin.fill('input[name="title"]', "شب‌های زمستان");
  await admin.fill('input[name="slug"]', "winter-nights");
  await admin.selectOption('select[name="status"]', "published");
  await admin.locator(".drop input[type=file]").setInputFiles({ name: "look.jpg", mimeType: "image/jpeg", buffer: await jpg(1200, 1500, { r: 40, g: 40, b: 40 }) });
  await admin.locator(".look-img img").waitFor();
  await admin.locator(".look-img").click({ position: { x: 120, y: 160 } });
  await admin.locator(".look-ed select").selectOption({ label: "پیراهن ماکسی کرپ «نورا»" });
  await admin.getByRole("button", { name: "ذخیره" }).click();
  await admin.getByText("ذخیره شد.").waitFor();
  await anon.goto(`${BASE}/lookbook`);
  await anon.getByRole("link", { name: /شب‌های زمستان/ }).click();
  await anon.locator(".hot > button").first().click();
  must(/نورا/.test(await anon.locator(".hot-card").textContent()), "hotspot card shows product");
  ok("lookbook with hotspot → product card");

  step = "reports, labels, daily report";
  await admin.goto(`${BASE}/admin/reports`);
  must(/اینستاگرام/.test(await admin.textContent(".ad-main")), "channel in report");
  const csv = await admin.request.get(`${BASE}/api/admin/reports?t=products`);
  must(csv.status() === 200 && (await csv.text()).includes("revenue_toman"), "CSV export");
  await admin.goto(`${BASE}/admin/labels?id=1&id=2`);
  must((await admin.locator(".lb").count()) === 2, "2 labels");
  const d = await cron("daily", "&force=1");
  must(d.ok && /گزارش ۲۴ ساعت/.test(d.report), `daily report (${d.report})`);
  await admin.goto(`${BASE}/admin/settings/sms`);
  must(/09120000001/.test(await admin.textContent("table")), "admin SMS logged");
  const dn = await cron("down", "&minutes=3");
  must(dn.ok, "down alert");
  ok("reports + CSV, bulk labels, daily report SMS, down alert");

  step = "sitemap & robots";
  const sm = await (await fetch(`${BASE}/sitemap.xml`)).text();
  must(sm.includes("/lookbook/winter-nights") && sm.includes("/gift-card") && !sm.includes("satin-clutch"), "sitemap has lookbook/gift-card, hides private product");
  ok("sitemap");
} catch (e) {
  console.error("FAIL:", e.message);
  errors.push(`FAIL ${e.message}`);
}
await browser.close();
if (errors.length) {
  console.error("\nErrors:\n" + errors.join("\n"));
  process.exit(1);
}
console.log("\nALL FEATURE TESTS PASSED");
