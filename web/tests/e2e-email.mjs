/**
 * آزمون سرتاسری ایمیل «رسید خرید و فاکتور» با یک سرور SMTP آزمایشی که ورود می‌خواهد.
 *   BASE=… ADMIN_PASS=… SMTP_PORT=2525 MAIL_DIR=<پوشه‌ای که سرور آزمایشی ایمیل‌ها را در آن می‌نویسد> node tests/e2e-email.mjs
 * سرور آزمایشی باید فقط کاربر shop@test با رمز secretpass را بپذیرد.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");

const BASE = process.env.BASE || "http://localhost:3100";
const DIR = process.env.MAIL_DIR;
const errors = [];
let step = "";
const ok = (m) => console.log(`  ✓ ${m}`);
const must = (c, m) => { if (!c) throw new Error(`${step}: ${m}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const mails = () => fs.readdirSync(DIR).filter((f) => f.endsWith(".eml")).sort().map((f) => fs.readFileSync(path.join(DIR, f), "utf8"));
/** متن base64/quoted-printable بخش HTML را باز می‌کند. */
function htmlOf(raw) {
  const m = raw.split(/\r?\n\r?\n/);
  const idx = raw.search(/Content-Type: text\/html/i);
  const part = raw.slice(idx);
  const enc = (part.match(/Content-Transfer-Encoding: (\S+)/i) || [])[1] || "";
  const body = part.split(/\r?\n\r?\n/).slice(1).join("\n\n").split(/\r?\n--/)[0];
  void m;
  if (/base64/i.test(enc)) return Buffer.from(body.replace(/\s+/g, ""), "base64").toString("utf8");
  if (/quoted/i.test(enc)) return Buffer.from(body.replace(/=\r?\n/g, "").replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))), "latin1").toString("utf8");
  return body;
}
const subjectOf = (raw) => {
  const s = (raw.match(/^Subject: (.+(?:\r?\n\s.+)*)/m) || [])[1] || "";
  return s.replace(/\r?\n\s/g, "").replace(/=\?UTF-8\?B\?([^?]+)\?=/gi, (_, b) => Buffer.from(b, "base64").toString("utf8")).replace(/=\?UTF-8\?Q\?([^?]+)\?=/gi, (_, q) => Buffer.from(q.replace(/_/g, " ").replace(/=([0-9A-F]{2})/gi, (_2, h) => String.fromCharCode(parseInt(h, 16))), "latin1").toString("utf8")).replace(/\s+/g, " ");
};

const browser = await chromium.launch();
const admin = await (await browser.newContext()).newPage();
admin.on("response", (r) => r.status() >= 500 && errors.push(`[${r.status()}] ${r.url()}`));
async function save(pathname, fill) {
  await admin.goto(`${BASE}${pathname}`);
  await fill();
  await admin.getByRole("button", { name: "ذخیره" }).first().click();
  await admin.getByText(/ذخیره شد\./).first().waitFor();
}

try {
  step = "setup";
  for (const f of fs.readdirSync(DIR)) fs.unlinkSync(path.join(DIR, f));
  await admin.goto(`${BASE}/admin/login`);
  await admin.fill('input[name="username"]', "owner");
  await admin.fill('input[name="password"]', process.env.ADMIN_PASS || "");
  await Promise.all([admin.waitForURL(/\/admin$/), admin.click('button[type="submit"]')]);
  await save("/admin/settings/store", async () => { const c = admin.getByLabel("حالت «به‌زودی»"); if (await c.isChecked()) await c.uncheck(); });
  await save("/admin/settings/payment", () => admin.getByLabel("درگاه فعال").selectOption("test"));

  step = "wrong password rejected";
  await save("/admin/settings/email", async () => {
    await admin.getByLabel("ارسال ایمیل فعال").check();
    await admin.getByLabel("سرور SMTP").fill("127.0.0.1");
    await admin.getByLabel(/^پورت/).fill(process.env.SMTP_PORT || "2525");
    await admin.getByLabel("نام کاربری SMTP").fill("shop@test");
    await admin.getByLabel(/^رمز SMTP/).fill("wrong pass");
  });
  await admin.getByPlaceholder("you@example.com").fill("owner@example.com");
  await admin.getByRole("button", { name: "ارسال" }).last().click();
  await admin.getByText(/ارسال نشد/).waitFor({ timeout: 40000 });
  must(mails().length === 0, "nothing delivered with wrong password");
  ok("SMTP login with wrong password rejected and reported");

  step = "correct password (spaces stripped, never shown back)";
  await save("/admin/settings/email", () => admin.getByLabel(/^رمز SMTP/).fill("secret pass"));
  must(!(await admin.content()).includes("secretpass"), "password not sent to the browser");
  await admin.getByPlaceholder("you@example.com").fill("owner@example.com");
  await admin.getByRole("button", { name: "ارسال" }).last().click();
  await admin.getByText(/^ارسال شد/).waitFor({ timeout: 40000 });
  must(mails().length === 1 && /X-Auth-User: shop@test/.test(mails()[0]), "test mail delivered with auth");
  ok("test email delivered via authenticated SMTP");

  step = "purchase sends receipt";
  const g = await (await browser.newContext()).newPage();
  await g.goto(`${BASE}/p/satin-evening-dress`);
  await g.locator('.sw button[aria-label="مشکی"]').click();
  await g.locator(".sizes button", { hasText: "S" }).click();
  await g.getByRole("button", { name: "افزودن به سبد خرید" }).first().click();
  await wait(300);
  await g.goto(`${BASE}/checkout`);
  await g.getByLabel("نام و نام خانوادگی").fill("نگار آزمون");
  await g.getByLabel("موبایل", { exact: true }).fill("09121230000");
  await g.getByLabel(/^ایمیل/).fill("negar@example.com");
  await g.getByLabel("شهر", { exact: true }).fill("تهران");
  await g.getByLabel("نشانی کامل").fill("خیابان آزمون، پلاک ۹");
  await g.getByLabel("کد پستی").fill("1234567890");
  await g.locator('button[type="submit"].btn.full').click();
  await g.waitForURL(/test-gateway/);
  await g.getByRole("link", { name: "پرداخت موفق" }).click();
  await g.waitForURL(/\/order\//);
  const number = g.url().match(/AVN-\d+/)[0];
  let receipt;
  for (let i = 0; i < 40 && !receipt; i++) {
    await wait(500);
    receipt = mails().find((m) => /X-Rcpt: negar@example.com/.test(m));
  }
  must(receipt, "receipt delivered to customer");
  must(subjectOf(receipt).includes(number) && subjectOf(receipt).includes("رسید خرید و فاکتور"), `subject (${subjectOf(receipt)})`);
  const html = htmlOf(receipt);
  must(html.includes("مشاهده و چاپ فاکتور") && new RegExp(`/invoice/${number}\\?key=[0-9a-f]{32}`).test(html), "invoice link with key");
  must(html.includes("لونا") && html.includes("مبلغ پرداخت‌شده") && html.includes("نگار"), "items, total, name");
  must(/Content-Type: text\/plain/i.test(receipt), "plain-text alternative");
  const inv = html.match(/href="([^"]*\/invoice\/[^"]+)"/)[1].replace(/&amp;/g, "&").replace(/^https?:\/\/[^/]+/, BASE);
  await g.goto(inv);
  must(await g.locator("svg.aven-stamp").count() === 1, "invoice link opens stamped invoice");
  fs.writeFileSync(path.join(DIR, "receipt-preview.html"), html);
  ok(`receipt + invoice emailed for ${number} (link opens stamped invoice)`);

  step = "admin: event + resend";
  await admin.goto(`${BASE}/admin/orders`);
  await admin.locator("table a b", { hasText: number }).click();
  must(/رسید و فاکتور به negar@example.com ایمیل شد/.test(await admin.textContent(".ad-main")), "order event");
  const before = mails().length;
  await admin.getByRole("button", { name: "ارسال رسید و فاکتور به ایمیل" }).click();
  await admin.getByText("رسید و فاکتور ایمیل شد.").waitFor({ timeout: 40000 });
  must(mails().length === before + 1, "resent");
  await admin.goto(`${BASE}/admin/settings/email`);
  must(/negar@example.com/.test(await admin.textContent("table")), "email log");
  ok("order event, resend from panel, email log");
} catch (e) {
  console.error("FAIL:", e.message);
  errors.push(`FAIL ${e.message}`);
}
await browser.close();
if (errors.length) {
  console.error("\nErrors:\n" + errors.join("\n"));
  process.exit(1);
}
console.log("\nALL EMAIL TESTS PASSED");
