/**
 * آزمون سرتاسری: نبودن ارزش افزوده در اسناد مشتری + «درخواست فاکتور رسمی» از پروفایل تا صدور.
 *   BASE=… ADMIN_PASS=… SERVER_LOG=<لاگ سرور برای کد پیامک آزمایشی> node tests/e2e-invoice.mjs
 */
import fs from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");

const BASE = process.env.BASE || "http://localhost:3100";
const errors = [];
let step = "";
const ok = (m) => console.log(`  ✓ ${m}`);
const must = (c, m) => { if (!c) throw new Error(`${step}: ${m}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

const browser = await chromium.launch();
const ctx = (o = {}) => browser.newContext({ userAgent: UA, ...o });
const watch = (p) => { p.on("pageerror", (e) => errors.push(`[pageerror] ${p.url()} ${e.message}`)); p.on("response", (r) => r.status() >= 500 && errors.push(`[${r.status()}] ${r.url()}`)); return p; };
const admin = watch(await (await ctx()).newPage());
async function save(pathname, fill) {
  await admin.goto(`${BASE}${pathname}`);
  await fill();
  await admin.getByRole("button", { name: "ذخیره" }).first().click();
  await admin.getByText(/ذخیره شد\./).first().waitFor();
}
async function buy(page, mobile, name) {
  await page.goto(`${BASE}/p/crepe-maxi-dress`);
  await page.locator('.sw button[aria-label="سرمه‌ای"]').click();
  await page.locator(".sizes button", { hasText: "M" }).click();
  await page.getByRole("button", { name: "افزودن به سبد خرید" }).first().click();
  await wait(300);
  await page.goto(`${BASE}/checkout`);
  await page.getByLabel("نام و نام خانوادگی").fill(name);
  await page.getByLabel("موبایل", { exact: true }).fill(mobile);
  await page.getByLabel("شهر", { exact: true }).fill("تهران");
  await page.getByLabel("نشانی کامل").fill("خیابان آزمون، پلاک ۳");
  await page.getByLabel("کد پستی").fill("1234567890");
  await wait(800);
  const sum = await page.textContent("aside");
  await page.locator('button[type="submit"].btn.full').click();
  await page.waitForURL(/test-gateway/);
  await page.getByRole("link", { name: "پرداخت موفق" }).click();
  await page.waitForURL(/\/order\//);
  return sum;
}

try {
  step = "setup";
  await admin.goto(`${BASE}/admin/login`);
  await admin.fill('input[name="username"]', "owner");
  await admin.fill('input[name="password"]', process.env.ADMIN_PASS || "");
  await Promise.all([admin.waitForURL(/\/admin$/), admin.click('button[type="submit"]')]);
  await save("/admin/settings/store", async () => { const c = admin.getByLabel("حالت «به‌زودی»"); if (await c.isChecked()) await c.uncheck(); });
  await save("/admin/settings/payment", () => admin.getByLabel("درگاه فعال").selectOption("test"));
  await save("/admin/settings/sms", async () => {
    await admin.getByLabel("سرویس").selectOption("log");
    const en = admin.getByLabel("پیامک فعال");
    if (!(await en.isChecked())) await en.check();
    await admin.getByLabel(/^الگوی کد ورود/).fill("100");
    await admin.getByLabel(/^الگوی وضعیت سفارش/).fill("101");
  });

  step = "customer billing profile";
  const c = watch(await (await ctx()).newPage());
  await c.goto(`${BASE}/account`);
  const r = await c.evaluate(async () => (await fetch("/api/otp/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mobile: "09123334444" }) })).json());
  must(r.ok, "otp");
  await wait(300);
  const code = fs.readFileSync(process.env.SERVER_LOG, "utf8").split("\n").filter((l) => l.includes("to=09123334444")).at(-1).match(/values=\["(\d{6})"\]/)[1];
  must((await c.evaluate(async (k) => (await fetch("/api/otp/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mobile: "09123334444", code: k }) })).json(), code)).ok, "otp verify");
  await c.goto(`${BASE}/account/billing`);
  await c.getByLabel(/حقوقی/).check();
  await c.getByLabel("نام شرکت/سازمان").fill("شرکت نمونهٔ آون");
  await c.getByLabel(/شناسهٔ ملی/).fill("123");
  await c.getByLabel(/^کد اقتصادی/).fill("411111111111");
  await c.getByLabel("کد پستی").fill("1234567890");
  await c.getByLabel(/نشانی کامل/).fill("تهران، خیابان آزادی، پلاک ۱۰");
  await c.getByRole("button", { name: "ذخیره" }).click();
  await c.getByText(/شناسهٔ ملی شرکت باید ۱۱ رقم/).waitFor();
  await c.getByLabel(/حقوقی/).check();
  await c.getByLabel("نام شرکت/سازمان").fill("شرکت نمونهٔ آون");
  await c.getByLabel(/شناسهٔ ملی/).fill("۱۰۱۰۰۰۰۰۰۰۰");
  await c.getByLabel(/^کد اقتصادی/).fill("411111111111");
  await c.getByLabel("کد پستی").fill("1234567890");
  await c.getByLabel(/نشانی کامل/).fill("تهران، خیابان آزادی، پلاک ۱۰");
  await c.getByRole("button", { name: "ذخیره" }).click();
  await c.getByText("ذخیره شد.").waitFor();
  ok("billing profile validated (wrong national ID rejected, Persian digits accepted)");

  step = "no VAT for customer";
  const sum = await buy(c, "09123334444", "مدیر خرید");
  must(!/مالیات|ارزش افزوده/.test(sum), "checkout summary without VAT");
  const orderUrl = c.url();
  const number = orderUrl.match(/AVN-\d+/)[0];
  must(!/مالیات|ارزش افزوده/.test(await c.textContent("main")), "order page without VAT");
  const inv = await c.locator('a[href^="/invoice/"]').first().getAttribute("href");
  const ip = watch(await (await ctx()).newPage());
  await ip.goto(`${BASE}${inv}`);
  must(!/ارزش افزوده/.test(await ip.textContent(".inv")), "normal invoice without VAT");
  ok("VAT hidden in checkout, order page and normal invoice");

  step = "request official invoice (prefilled)";
  await c.goto(orderUrl);
  await c.locator("#official summary").click();
  must((await c.locator('#official input[name="name"]').inputValue()) === "شرکت نمونهٔ آون", "prefilled from profile");
  must((await c.locator('#official input[name="economicCode"]').inputValue()) === "411111111111", "economic code prefilled");
  await c.getByRole("button", { name: "درخواست فاکتور رسمی" }).click();
  await c.getByText(/درخواست شما به نام/).waitFor();
  ok("request submitted with profile data");

  step = "admin issues";
  await admin.goto(`${BASE}/admin/invoice-requests`);
  must(/شرکت نمونهٔ آون/.test(await admin.textContent(".ad-main")) && /411111111111/.test(await admin.textContent(".ad-main")), "request listed with details");
  await admin.fill('input[name="taxId"]', "A1B2C3D4E5");
  await admin.getByRole("button", { name: "صادر شد" }).click();
  await admin.getByText("صادر شد و به مشتری اطلاع داده شد.").waitFor();
  must(fs.readFileSync(process.env.SERVER_LOG, "utf8").includes('to=09123334444 template=101 values=["' + number + '","فاکتور رسمی صادر شد"]'), "SMS to customer");
  ok("issued with tax ID; customer notified by SMS");

  step = "customer gets official invoice";
  await c.goto(orderUrl);
  const off = await c.getByRole("link", { name: "مشاهده و چاپ فاکتور رسمی" }).getAttribute("href");
  await ip.goto(`${BASE}${off}`);
  const t = await ip.textContent(".inv");
  must(/صورتحساب رسمی فروش/.test(t) && /شرکت نمونهٔ آون/.test(t) && /411111111111/.test(t) && /10100000000/.test(t), "buyer legal details on official invoice");
  must(/مالیات و عوارض بر ارزش افزوده/.test(t) && /مبلغ بدون مالیات/.test(t) && /A1B2C3D4E5/.test(t), "VAT breakdown + tax ID");
  must(await ip.locator("svg.aven-stamp").count() === 1, "stamp");
  if (process.env.SHOTS) await ip.locator(".inv").screenshot({ path: `${process.env.SHOTS}/official-invoice.png` });
  ok("official invoice: buyer details, VAT breakdown, tax ID, stamp");

  step = "guest (link with key) can request as person";
  const g = watch(await (await ctx()).newPage());
  await buy(g, "09125556666", "مهمان آزمون");
  await g.locator("#official summary").click();
  await g.getByLabel("نام و نام خانوادگی").last().fill("مهمان آزمون");
  await g.getByLabel("کد ملی").fill("0499370898");
  await g.getByLabel("کد اقتصادی").fill("123");
  await g.getByLabel("کد پستی").last().fill("1234567890");
  await g.getByLabel(/نشانی کامل \(مطابق/).fill("تهران، خیابان انقلاب، پلاک ۵");
  await g.getByRole("button", { name: "درخواست فاکتور رسمی" }).click();
  await g.getByText(/کد ملی درست نیست\. کد اقتصادی درست نیست/).waitFor();
  await g.getByLabel("کد ملی").fill("0499370899");
  await g.getByLabel("کد اقتصادی").fill("0499370899");
  await g.getByLabel(/نشانی کامل \(مطابق/).fill("تهران، خیابان انقلاب، پلاک ۵");
  await g.getByLabel("کد پستی").last().fill("1234567890");
  await g.getByLabel("نام و نام خانوادگی").last().fill("مهمان آزمون");
  await g.getByRole("button", { name: "درخواست فاکتور رسمی" }).click();
  await g.getByText(/درخواست شما به نام/).waitFor();
  ok("guest request with national-code check");

  step = "showVat on";
  await save("/admin/settings/shop", () => admin.getByLabel(/نمایش سهم ارزش افزوده/).check());
  const s2 = await buy(watch(await (await ctx()).newPage()), "09127778888", "آزمون مالیات");
  must(/ارزش افزوده/.test(s2), "VAT visible when enabled");
  ok("VAT shown again when enabled in panel");
} catch (e) {
  console.error("FAIL:", e.message);
  errors.push(`FAIL ${e.message}`);
}
await browser.close();
if (errors.length) {
  console.error("\nErrors:\n" + errors.join("\n"));
  process.exit(1);
}
console.log("\nALL INVOICE TESTS PASSED");
