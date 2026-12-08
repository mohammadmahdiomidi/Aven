/**
 * آزمون سرتاسری (Playwright) روی سایت در حال اجرا.
 *   BASE=http://localhost:3100 ADMIN_USER=owner ADMIN_PASS=... node tests/e2e.mjs
 * پیش‌نیاز: دیتابیس با `npm run seed:demo` و یک مدیر مالک.
 * کارها: ورود مدیر، خاموش کردن «به‌زودی»، درگاه آزمایشی، باز کردن همهٔ صفحه‌های پنل،
 * خرید کامل مهمان با درگاه آزمایشی، بررسی سفارش و کم شدن موجودی، تغییر وضعیت، نمای موبایل.
 */
import { createRequire } from "node:module";
// playwright نصب‌شدهٔ سراسری یا محلی
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");

const BASE = process.env.BASE || "http://localhost:3100";
const SHOTS = process.env.SHOTS || "";
const errors = [];
const CODE = `T${Date.now() % 1000000}`;
let step = "";
const ok = (m) => console.log(`  ✓ ${m}`);
function must(cond, m) {
  if (!cond) throw new Error(`${step}: ${m}`);
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ locale: "fa-IR" });
const page = await ctx.newPage();
page.on("pageerror", (e) => errors.push(`[pageerror] ${page.url()} ${e.message}`));
page.on("console", (m) => m.type() === "error" && !/favicon|Failed to load resource/.test(m.text()) && errors.push(`[console] ${page.url()} ${m.text()}`));
page.on("response", (r) => r.status() >= 500 && errors.push(`[${r.status()}] ${r.url()}`));
const shot = async (name) => SHOTS && (await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }));

try {
  step = "admin login";
  await page.goto(`${BASE}/admin/login`);
  await page.fill('input[name="username"]', process.env.ADMIN_USER || "owner");
  await page.fill('input[name="password"]', process.env.ADMIN_PASS || "");
  await Promise.all([page.waitForURL(/\/admin$/), page.click('button[type="submit"]')]);
  ok("login");

  step = "settings";
  await page.goto(`${BASE}/admin/settings/store`);
  const cs = page.getByLabel("حالت «به‌زودی»");
  if (await cs.isChecked()) await cs.uncheck();
  await page.getByRole("button", { name: "ذخیره" }).first().click();
  await page.getByText("ذخیره شد.").waitFor();
  await page.goto(`${BASE}/admin/settings/payment`);
  await page.getByLabel("درگاه فعال").selectOption("test");
  await page.getByRole("button", { name: "ذخیره" }).first().click();
  await page.getByText("ذخیره شد.").waitFor();
  ok("coming-soon off, test gateway on");

  step = "admin pages";
  const pages = ["/admin", "/admin/orders", "/admin/customers", "/admin/products", "/admin/products/new", "/admin/inventory", "/admin/categories", "/admin/colors", "/admin/coupons", "/admin/coupons/new", "/admin/restock", "/admin/subscribers", "/admin/content/home", "/admin/content/menus", "/admin/pages", "/admin/pages/new", "/admin/settings/store", "/admin/shipping", "/admin/settings/shop", "/admin/settings/payment", "/admin/settings/sms", "/admin/settings/invoice", "/admin/settings/loyalty", "/admin/settings/seo", "/admin/admins", "/admin/profile", "/admin/orders/new", "/admin/returns", "/admin/reports", "/admin/gift-cards", "/admin/reviews", "/admin/carts", "/admin/lookbook", "/admin/lookbook/new", "/admin/settings/alerts", "/admin/settings/marketing", "/admin/settings/giftCard", "/admin/settings/privateSale", "/admin/settings/returns", "/admin/appointments", "/admin/analytics", "/admin/promotions", "/admin/links", "/admin/searches", "/admin/journal", "/admin/journal/new", "/admin/audit", "/admin/settings/consult", "/admin/settings/trust", "/admin/settings/referral", "/admin/settings/birthday", "/admin/invoice-requests", "/admin/settings/email"];
  for (const p of pages) {
    const r = await page.goto(`${BASE}${p}`);
    must(r.status() === 200, `${p} → ${r.status()}`);
    must(await page.locator("h1").count(), `${p} has no h1`);
  }
  await page.goto(`${BASE}/admin/products`);
  await page.locator("table a b").first().click();
  await page.waitForURL(/\/admin\/products\/\d+/);
  await shot("admin-product");
  ok(`${pages.length} admin pages open`);

  step = "upload photo";
  const sharp = createRequire(import.meta.url)("sharp");
  const jpg = await sharp({ create: { width: 1600, height: 2000, channels: 3, background: { r: 233, g: 226, b: 214 } } }).jpeg().toBuffer();
  await page.locator('input[type=file]').first().setInputFiles({ name: "test-photo.jpg", mimeType: "image/jpeg", buffer: jpg });
  await page.locator(".media-grid .mi img").first().waitFor({ timeout: 30000 });
  const src = await page.locator(".media-grid .mi img").first().getAttribute("src");
  must((await page.request.get(`${BASE}${src}`)).status() === 200, `uploaded image ${src} is served`);
  ok("photo uploaded (WebP variants)");

  step = "edit product";
  await page.fill('input[name="price"]', "18600000");
  await page.getByRole("button", { name: "ذخیرهٔ محصول" }).click();
  await page.getByText("ذخیره شد.").waitFor();
  ok("product saved");

  step = "coupon";
  await page.goto(`${BASE}/admin/coupons/new`);
  await page.fill('input[name="code"]', CODE);
  await page.fill('input[name="amount"]', "20");
  await page.fill('input[name="endsAt"]', "1499/12/29");
  await page.getByRole("button", { name: "ذخیره" }).click();
  await page.getByText("ذخیره شد.").waitFor();
  ok(`coupon ${CODE} created`);

  step = "storefront";
  const guest = await browser.newContext({ locale: "fa-IR" });
  const shop = await guest.newPage();
  shop.on("pageerror", (e) => errors.push(`[pageerror] ${shop.url()} ${e.message}`));
  for (const p of ["/", "/shop", "/shop?sort=price", "/c/party", "/pages/about", "/pages/size-guide"]) {
    const r = await shop.goto(`${BASE}${p}`);
    must(r.status() === 200, `${p} → ${r.status()}`);
  }
  must((await shop.goto(`${BASE}/pages/terms`)).status() === 404, "draft page should 404");
  ok("storefront pages");

  step = "stock before";
  const stockInput = async () => {
    await page.goto(`${BASE}/admin/inventory?q=${encodeURIComponent("لونا")}`);
    return page.locator("tr", { hasText: "M / مشکی" }).locator("input");
  };
  let si = await stockInput();
  if (Number(await si.inputValue()) < 1) {
    await si.fill("3");
    await page.getByRole("button", { name: "ذخیرهٔ موجودی‌ها" }).click();
    await page.waitForURL(/ok=/);
    si = await stockInput();
  }
  const before = Number(await si.inputValue());

  step = "buy";
  await shop.goto(`${BASE}/p/satin-evening-dress`);
  await shop.locator('.sw button[aria-label="مشکی"]').click();
  await shop.locator(".sizes button", { hasText: "M" }).click();
  await shop.getByRole("button", { name: "افزودن به سبد خرید" }).first().click();
  await shop.waitForTimeout(500);
  await shop.goto(`${BASE}/checkout`);
  await shop.getByLabel("نام و نام خانوادگی").fill("مشتری آزمایشی");
  await shop.getByLabel("موبایل", { exact: true }).fill("09120000000");
  await shop.getByLabel("شهر", { exact: true }).fill("تهران");
  await shop.getByLabel("نشانی کامل").fill("خیابان آزمایش، پلاک ۱");
  await shop.getByLabel("کد پستی").fill("1234567890");
  await shop.getByRole("button", { name: "کد تخفیف دارید؟" }).click();
  await shop.getByPlaceholder(/کد تخفیف/).fill(CODE);
  await shop.getByRole("button", { name: "اعمال" }).click().catch(() => {});
  await shop.waitForTimeout(800);
  await shot("checkout");
  await shop.locator('button[type="submit"].btn.full').click();
  await shop.waitForURL(/test-gateway/);
  await shop.getByRole("link", { name: "پرداخت موفق" }).click();
  await shop.waitForURL(/\/order\//);
  const body = await shop.textContent("body");
  must(/پرداخت/.test(body), "order page after payment");
  await shot("order");
  ok(`order paid → ${shop.url().replace(BASE, "")}`);

  step = "admin order";
  await page.goto(`${BASE}/admin/orders`);
  await page.locator("table a b").first().click();
  await page.waitForURL(/\/admin\/orders\/\d+/);
  must(/پرداخت‌شده/.test(await page.textContent("h1")), "order status paid");
  must(new RegExp(CODE).test(await page.textContent("body")), "coupon applied");
  await page.locator('select[name="status"]').selectOption("shipped");
  await page.fill('input[name="trackingCode"]', "123456789012345678");
  await page.getByRole("button", { name: "ذخیره" }).click();
  await page.getByText("ذخیره شد.").waitFor();
  must(/ارسال شد/.test(await page.textContent("h1")), "status shipped");
  await shot("admin-order");
  ok("order shipped with tracking code");

  step = "invoice";
  const inv = await page.locator('.ad-top a[href^="/invoice/"]').first().getAttribute("href");
  must((await shop.goto(`${BASE}${inv}`)).status() === 200, "invoice");
  ok("invoice");

  step = "stock";
  must(Number(await (await stockInput()).inputValue()) === before - 1, `stock should be ${before - 1}`);
  ok("stock reduced");

  step = "dashboard";
  await page.goto(`${BASE}/admin`);
  await shot("dashboard");

  step = "mobile";
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const mp = await m.newPage();
  for (const p of ["/", "/shop", "/p/satin-evening-dress"]) {
    await mp.goto(`${BASE}${p}`);
    const over = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    must(over <= 1, `${p} horizontal overflow ${over}px`);
  }
  if (SHOTS) await mp.screenshot({ path: `${SHOTS}/mobile-product.png`, fullPage: false });
  ok("mobile layout without overflow");
} catch (e) {
  console.error("FAIL:", e.message);
  errors.push(`FAIL ${e.message}`);
  await shot("fail");
}
await browser.close();
if (errors.length) {
  console.error("\nErrors:\n" + errors.join("\n"));
  process.exit(1);
}
console.log("\nALL PASSED");
