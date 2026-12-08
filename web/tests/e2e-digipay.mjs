/**
 * آزمون درگاه دیجی‌پی با سرور شبیه‌ساز (scratchpad/dpmock یا هر شبیه‌ساز سازگار).
 *   سرور سایت با DIGIPAY_API=http://127.0.0.1:2600 اجرا شود.
 *   BASE=http://localhost:3100 ADMIN_PASS=... MOCK=http://127.0.0.1:2600 node tests/e2e-digipay.mjs
 * کارها: ذخیرهٔ تنظیمات دیجی‌پی (رمز به مرورگر برنمی‌گردد)، خرید و بازگشت POST، Verify،
 * انصراف، ثبت «تحویل شد» و فراخوانی deliver.
 */
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const BASE = process.env.BASE || "http://localhost:3100";
const MOCK = process.env.MOCK || "http://127.0.0.1:2600";
const ok = (m) => console.log(`  ✓ ${m}`);
let step = "";
const must = (c, m) => { if (!c) throw new Error(`${step}: ${m}`); };
const errors = [];
const browser = await chromium.launch();
const ctx = await browser.newContext({ locale: "fa-IR" });
const page = await ctx.newPage();
page.on("response", (r) => r.status() >= 500 && errors.push(`[${r.status()}] ${r.url()}`));
const mockLog = async () => (await fetch(`${MOCK}/log`)).json();

async function buy(shop) {
  await shop.goto(`${BASE}/p/satin-evening-dress`);
  await shop.locator('.sw button[aria-label="مشکی"]').click();
  await shop.locator(".sizes button", { hasText: "M" }).click();
  await shop.getByRole("button", { name: "افزودن به سبد خرید" }).first().click();
  await shop.waitForTimeout(500);
  await shop.goto(`${BASE}/checkout`);
  await shop.getByLabel("نام و نام خانوادگی").fill("مشتری دیجی‌پی");
  await shop.getByLabel("موبایل", { exact: true }).fill("۰۹۱۲۰۰۰۰۰۰۱");
  await shop.getByLabel("شهر", { exact: true }).fill("تهران");
  await shop.getByLabel("نشانی کامل").fill("خیابان آزمایش، پلاک ۲");
  await shop.getByLabel("کد پستی").fill("1234567890");
  await shop.waitForTimeout(800);
  await shop.locator('button[type="submit"].btn.full').click();
  await shop.waitForURL(/127\.0\.0\.1:2600\/pay/);
}

try {
  step = "login";
  await page.goto(`${BASE}/admin/login`);
  await page.fill('input[name="username"]', process.env.ADMIN_USER || "owner");
  await page.fill('input[name="password"]', process.env.ADMIN_PASS || "");
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => !u.pathname.includes("login"));

  step = "settings";
  await page.goto(`${BASE}/admin/settings/store`);
  const cs = page.getByLabel("حالت «به‌زودی»");
  if (await cs.isChecked()) { await cs.uncheck(); await page.getByRole("button", { name: "ذخیره" }).first().click(); await page.getByText("ذخیره شد.").waitFor(); }
  await page.goto(`${BASE}/admin/settings/payment`);
  await page.getByLabel("درگاه فعال").selectOption("digipay");
  await page.getByRole("button", { name: "ذخیره" }).first().click();
  await page.getByText(/هر چهار مقدار/).waitFor();
  ok("digipay without credentials is refused");
  await page.getByLabel("دیجی‌پی: نام کاربری (username)").fill("dpuser");
  await page.getByLabel("دیجی‌پی: رمز (password)").fill("dppass");
  await page.getByLabel("دیجی‌پی: client_id").fill("cid");
  await page.getByLabel("دیجی‌پی: client_secret").fill("csec");
  await page.getByRole("button", { name: "ذخیره" }).first().click();
  await page.getByText("ذخیره شد.").waitFor();
  await page.reload();
  must((await page.getByLabel("دیجی‌پی: رمز (password)").inputValue()) === "", "password must not be sent back");
  must((await page.getByLabel("دیجی‌پی: client_secret").inputValue()) === "", "secret must not be sent back");
  must(/رمز و client_secret دیجی‌پی ذخیره شده/.test(await page.textContent("body")), "saved-secret note");
  // ذخیرهٔ دوباره بدون رمز نباید رمز را پاک کند
  await page.getByRole("button", { name: "ذخیره" }).first().click();
  await page.getByText("ذخیره شد.").waitFor();
  ok("credentials saved, secrets hidden and kept");

  step = "pay success";
  const shop = await (await browser.newContext({ locale: "fa-IR" })).newPage();
  shop.on("response", (r) => r.status() >= 500 && errors.push(`[${r.status()}] ${r.url()}`));
  await buy(shop);
  let log = await mockLog();
  const tk = log.filter((l) => l.p.startsWith("/tickets")).pop();
  const tb = JSON.parse(tk.b);
  must(tb.cellNumber === "09120000001", `cellNumber ${tb.cellNumber}`);
  must(tk.h.agent === "WEB" && tk.h.ver === "2022-02-02", "ticket headers");
  must(tb.basketDetailsDto.items[0].brand === "Aven" && tb.basketDetailsDto.items[0].count === 1, "basket");
  must(tb.amount % 10 === 0 && tb.amount > 0, "amount in rial");
  ok(`ticket ok (amount ${tb.amount} rial, providerId ${tb.providerId})`);
  await shop.getByRole("button", { name: "pay-ok" }).click();
  await shop.waitForURL(/\/order\//);
  const orderUrl = shop.url();
  must(/پرداخت/.test(await shop.textContent("body")), "order page");
  log = await mockLog();
  must(log.some((l) => l.p === "/purchases/verify?type=13"), "verify called with callback type");
  ok(`paid via POST callback → ${orderUrl.replace(BASE, "")}`);

  step = "admin order";
  await page.goto(`${BASE}/admin/orders`);
  await page.locator("table a b").first().click();
  await page.waitForURL(/\/admin\/orders\/\d+/);
  must(/پرداخت‌شده/.test(await page.textContent("h1")), "status paid");
  await page.locator('select[name="status"]').selectOption("delivered");
  await page.getByRole("button", { name: "ذخیره" }).click();
  await page.getByText("ذخیره شد.").waitFor();
  await page.reload();
  must(/تحویل در دیجی‌پی ثبت شد/.test(await page.textContent("body")), "delivery event");
  log = await mockLog();
  const dl = log.filter((l) => l.p === "/purchases/deliver?type=13").pop();
  must(dl, "deliver called");
  const db = JSON.parse(dl.b);
  must(db.trackingCode.startsWith("TRK") && db.products.length && typeof db.deliveryDate === "number", "deliver body");
  ok("delivered → deliver registered in DigiPay");

  step = "cancel";
  const shop2 = await (await browser.newContext({ locale: "fa-IR" })).newPage();
  await buy(shop2);
  await shop2.getByRole("link", { name: "cancel" }).click();
  await shop2.waitForURL(/\/order\//);
  must(/ناموفق|لغو|دوباره/.test(await shop2.textContent("body")), "failed order page");
  ok("cancel → order failed");

  if (errors.length) throw new Error(errors.join("\n"));
  console.log("\nALL PASSED");
} catch (e) {
  console.error("FAILED:", e.message, errors.join("\n"));
  process.exitCode = 1;
} finally {
  await browser.close();
}
