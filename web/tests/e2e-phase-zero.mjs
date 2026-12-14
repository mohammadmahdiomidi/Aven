/** فقط روی سرور محلی با دادهٔ نمونه و درگاه تست، بعد از e2e.mjs */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const base = process.env.BASE || "http://localhost:3100";
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const browser = await chromium.launch();
try {
  const guest = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const admin = await browser.newPage();
  admin.setDefaultTimeout(10000);
  guest.setDefaultTimeout(10000);
  await admin.goto(base + "/admin/login");
  await admin.fill('[name="username"]', "owner");
  await admin.fill('[name="password"]', process.env.ADMIN_PASS || "");
  await admin.click('button[type="submit"]');
  await admin.waitForURL(/\/admin$/);
  await admin.goto(base + "/admin/settings/payment");
  assert.equal(await admin.getByLabel("درگاه فعال").inputValue(), "test");
  const inventory = base + "/admin/inventory?q=نورا";
  await admin.goto(inventory);
  const input = admin.locator("tr", { hasText: "M / سرمه‌ای" }).locator("input");
  const before = await input.inputValue();
  const change = async (value) => {
    await input.fill(value);
    await admin.getByRole("button", { name: "ذخیرهٔ موجودی‌ها" }).click();
    await admin.waitForURL(/ok=/);
  };
  try {
    await change("0");
    await guest.goto(base + "/shop?size=M");
    const color = await guest.locator(".sw-chip", { hasText: "سرمه‌ای" }).first().getAttribute("href");
    assert(color.includes("size=M") && color.includes("color="));
    await guest.goto(base + color);
    assert.equal(await guest.locator('a[href="/p/crepe-maxi-dress"]').count(), 0);
    await guest.goto(base + color.replace("size=M", "size=S"));
    assert(await guest.locator('a[href="/p/crepe-maxi-dress"]').count() > 0);
    console.log("✓ stock matches the exact size and color");
  } finally {
    await admin.goto(inventory);
    await change(before);
  }
  await guest.goto(base + "/p/crepe-maxi-dress");
  await guest.locator('.sw button[aria-label="سرمه‌ای"]').click();
  await guest.locator(".sizes button", { hasText: "M" }).click();
  await guest.getByRole("button", { name: "افزودن به سبد خرید" }).first().click();
  await guest.locator(".drawer").getByText(/نورا/).first().waitFor();
  await guest.goto(base + "/checkout");
  await guest.locator(".sum").getByText(/نورا/).first().waitFor();
  assert.equal(await guest.getByLabel(/به خاطر سپردن/).isChecked(), false);
  const calls = [];
  guest.on("request", r => { if (r.url().includes("/api/cart")) calls.push(new URL(r.url()).pathname); });
  await guest.getByLabel("نام و نام خانوادگی").fill("مشتری آزمایشی");
  await guest.getByLabel("موبایل", { exact: true }).pressSequentially("09120000000", { delay: 110 });
  await guest.getByLabel("شهر", { exact: true }).fill("شهریار");
  await guest.getByLabel("نشانی کامل").fill("خیابان آزمایش، پلاک ۱");
  await guest.getByLabel("کد پستی").fill("1234567890");
  await guest.waitForTimeout(1800);
  assert(!calls.includes("/api/cart/save"));
  assert(calls.length <= 2);
  assert.equal(await guest.getByText("پیک همان‌روز").count(), 0);
  console.log("✓ destination, privacy, pricing calls:", calls.length);
  const submit = guest.locator('button[type="submit"].btn.full');
  const endpoint = "**/api/checkout";
  await guest.route(endpoint, route => route.abort("internetdisconnected"), { times: 1 });
  await submit.click();
  await guest.getByRole("alert").filter({ hasText: /پاسخ فروشگاه/ }).waitFor();
  assert(await submit.isEnabled());
  assert.equal(await guest.getByLabel("کد پستی").inputValue(), "1234567890");
  console.log("✓ offline retry preserves the form");
  let number;
  await guest.route(endpoint, async route => {
    const response = await route.fetch();
    const result = await response.json();
    assert(result.ok);
    number = new URL(result.redirect, base).searchParams.get("order");
    await route.abort("connectionreset");
  }, { times: 1 });
  await submit.click();
  await guest.getByRole("alert").filter({ hasText: /پاسخ فروشگاه/ }).waitFor();
  assert(number);
  await submit.click();
  await guest.waitForURL(/\/order\//);
  assert.equal(new URL(guest.url()).pathname, "/order/" + number);
  await guest.getByRole("heading", { name: "در انتظار پرداخت" }).waitFor();
  console.log("✓ response lost after commit → same order recovered");
} finally {
  await browser.close();
}
