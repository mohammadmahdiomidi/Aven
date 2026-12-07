/**
 * آزمون سرتاسری امکانات ۱.۲ (پس از e2e.mjs و e2e-features.mjs، روی همان دیتابیس):
 * اعتماد (سایز مدل، اندازه‌ها، جزئیات، تعویض رایگان، چرا Aven)، مشاورهٔ تصویری، فیدها، منبع ورود و لینک پیگیری،
 * دعوت از دوستان، تولد، ژورنال، جست‌وجوی هوشمند، اخیراً دیده‌اید، تخفیف خودکار و شمارش معکوس، آمار، PWA،
 * ورود دومرحله‌ای، تاریخچهٔ کارها، خروجی حسابداری، مهر فاکتور.
 *   BASE=… ADMIN_PASS=… APP_SECRET=… SERVER_LOG=<لاگ سرور برای کد پیامک آزمایشی> node tests/e2e-v12.mjs
 */
import crypto from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
const req = createRequire(import.meta.url);
const { chromium } = req(process.env.PLAYWRIGHT_PATH || "playwright");

const BASE = process.env.BASE || "http://localhost:3100";
const errors = [];
let step = "";
const ok = (m) => console.log(`  ✓ ${m}`);
const must = (c, m) => { if (!c) throw new Error(`${step}: ${m}`); };
const token = crypto.createHmac("sha256", process.env.APP_SECRET || "").update("aven-cron-v1").digest("hex");
const cron = async (task, extra = "") => (await fetch(`${BASE}/api/internal/cron?task=${task}${extra}`, { method: "POST", headers: { "x-aven-cron": token } })).json();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* TOTP (RFC 6238) برای آزمون ورود دومرحله‌ای */
function unb32(s) { const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let b = 0, v = 0; const o = []; for (const c of s.replace(/\s/g, "")) { v = (v << 5) | A.indexOf(c); b += 5; if (b >= 8) { o.push((v >>> (b - 8)) & 255); b -= 8; } } return Buffer.from(o); }
function totp(secret, step = Math.floor(Date.now() / 30000)) { const m = Buffer.alloc(8); m.writeBigUInt64BE(BigInt(step)); const h = crypto.createHmac("sha1", unb32(secret)).update(m).digest(); const o = h[h.length - 1] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0"); }

const browser0 = await chromium.launch();
// مرورگر بدون رابط خودش را «HeadlessChrome» معرفی می‌کند و آمار آن را ربات حساب می‌کند؛ برای آزمون، شناسهٔ مرورگر عادی.
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const browser = { newContext: (o = {}) => browser0.newContext({ userAgent: UA, ...o }), close: () => browser0.close() };
const watch = (p) => {
  p.on("pageerror", (e) => errors.push(`[pageerror] ${p.url()} ${e.message}`));
  p.on("response", (r) => r.status() >= 500 && errors.push(`[${r.status()}] ${r.url()}`));
  return p;
};
const admin = watch(await (await browser.newContext()).newPage());
async function adminLogin(page) {
  await page.goto(`${BASE}/admin/login`);
  await page.fill('input[name="username"]', "owner");
  await page.fill('input[name="password"]', process.env.ADMIN_PASS || "");
  await page.click('button[type="submit"]');
}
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
async function fillCheckout(page, mobile, name = "مشتری آزمون") {
  await page.getByLabel("نام و نام خانوادگی").fill(name);
  await page.getByLabel("موبایل", { exact: true }).fill(mobile);
  await page.getByLabel("شهر", { exact: true }).fill("تهران");
  await page.getByLabel("نشانی کامل").fill("خیابان آزمون، پلاک ۷");
  await page.getByLabel("کد پستی").fill("1234567890");
}
async function addToCart(page, slug, color, size) {
  await page.goto(`${BASE}/p/${slug}`);
  if (color) await page.locator(`.sw button[aria-label="${color}"]`).click();
  if (size) await page.locator(".sizes button", { hasText: size }).click();
  await page.getByRole("button", { name: "افزودن به سبد خرید" }).first().click();
  await wait(300);
}
function lastOtp(mobile) {
  const log = fs.readFileSync(process.env.SERVER_LOG, "utf8").split("\n").filter((l) => l.includes(`to=${mobile}`) && l.includes("template=100"));
  const m = log.at(-1)?.match(/values=\["(\d{6})"\]/);
  return m?.[1];
}
async function customerLogin(page, mobile) {
  await page.goto(`${BASE}/account`);
  const r = await page.evaluate(async (m) => (await fetch("/api/otp/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mobile: m }) })).json(), mobile);
  must(r.ok, `otp send ${JSON.stringify(r)}`);
  await wait(300);
  const code = lastOtp(mobile);
  must(code, "otp code in server log");
  const v = await page.evaluate(async ([m, c]) => (await fetch("/api/otp/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mobile: m, code: c }) })).json(), [mobile, code]);
  must(v.ok, `otp verify ${JSON.stringify(v)}`);
}

try {
  step = "admin + settings";
  await adminLogin(admin);
  await admin.waitForURL(/\/admin$/);
  await saveSettings("/admin/settings/sms", async () => {
    await admin.getByLabel(/^الگوی مشاورهٔ تصویری/).fill("100");
    await admin.getByLabel(/^الگوی تبریک تولد/).fill("100");
  });
  await saveSettings("/admin/settings/consult", async () => {
    await admin.getByLabel(/روزهای کاری/).fill("0,1,2,3,4,5,6");
    await admin.getByLabel(/^شروع/).fill("00:00");
    await admin.getByLabel(/^پایان/).fill("23:40");
    await admin.getByLabel(/حداقل فاصله/).fill("0");
  });
  ok("consult + sms templates");

  step = "trust on product page";
  await admin.goto(`${BASE}/admin/products`);
  await admin.locator("table a b", { hasText: "نورا" }).click();
  await admin.fill('input[name="modelInfo"]', "مدل: قد ۱۷۲ سانتی‌متر، سایز S پوشیده است");
  const mtable = admin.locator('input[name="measurements"]').locator("xpath=..").locator("table");
  const srow = mtable.locator("tbody tr", { hasText: /^S$/ }).first();
  await mtable.locator("tbody tr").nth(1).locator("input").nth(0).fill("138");
  await mtable.locator("tbody tr").nth(1).locator("input").nth(2).fill("88");
  void srow;
  await admin.locator('input[type=file]').nth(1).setInputFiles({ name: "fabric.jpg", mimeType: "image/jpeg", buffer: await req("sharp")({ create: { width: 800, height: 800, channels: 3, background: { r: 30, g: 40, b: 70 } } }).jpeg().toBuffer() });
  await admin.locator(".media-grid").nth(1).locator(".mi img").first().waitFor();
  await admin.getByRole("button", { name: "ذخیرهٔ محصول" }).click();
  await admin.getByText("ذخیره شد.").waitFor();
  const g = watch(await (await browser.newContext()).newPage());
  await g.goto(`${BASE}/p/crepe-maxi-dress`);
  const body = await g.textContent("main");
  must(/قد ۱۷۲/.test(body), "model info");
  must(/جزئیات پارچه و دوخت/.test(body), "detail photos section");
  must(/تعویض سایز رایگان/.test(body), "free exchange note");
  must(/مشاورهٔ تصویری رایگان/.test(body), "consult link");
  await g.locator("#size-guide summary").click();
  must(/اندازهٔ خود این لباس/.test(await g.textContent("#size-guide")) && /۱۳۸/.test(await g.textContent("#size-guide")), "measurements table");
  must((await g.goto(`${BASE}/why-aven`)).status() === 200 && /چرا Aven/.test(await g.textContent("h1")), "why-aven page");
  ok("model info, measurements, detail photos, free exchange, why-Aven");

  step = "consult booking";
  await g.goto(`${BASE}/consult`);
  await g.locator(".gift-form .chip.sm").first().click();
  await g.getByLabel("نام").fill("سمیرا");
  await g.getByLabel("موبایل").fill("09126660000");
  await g.getByRole("button", { name: "رزرو مشاوره" }).click();
  await g.getByText("رزرو شما ثبت شد").waitFor();
  await admin.goto(`${BASE}/admin/appointments`);
  must(/سمیرا/.test(await admin.textContent(".ad-main")), "appointment in panel");
  const rr = await cron("every15");
  must(rr.ok && rr.consult >= 0, "every15 ok");
  ok("video consultation booked, shown in panel");

  step = "feeds + manifest";
  const fj = await (await fetch(`${BASE}/feed/products.json`)).json();
  must(fj.count > 0 && fj.products[0].page_url && fj.products[0].availability, "torob feed");
  must(!JSON.stringify(fj).includes("satin-clutch"), "private product excluded from feed");
  const gx = await (await fetch(`${BASE}/feed/google.xml`)).text();
  must(gx.includes("<g:id>") && gx.includes("IRR"), "google feed");
  const mf = await (await fetch(`${BASE}/manifest.webmanifest`)).json();
  must(mf.short_name === "Aven" && mf.icons.length === 3, "manifest");
  ok("Torob/Google feeds, PWA manifest");

  step = "search";
  await g.goto(`${BASE}/shop?q=${encodeURIComponent("كرپ")}`);
  must(/نورا/.test(await g.textContent("main")), "arabic kaf normalized");
  await g.goto(`${BASE}/shop?q=${encodeURIComponent("پیرهن ماکسی")}`);
  must(/نورا/.test(await g.textContent("main")), "typo tolerant");
  await g.goto(`${BASE}/shop?q=zzqxv`);
  const sug = await (await fetch(`${BASE}/api/search?q=${encodeURIComponent("آوا")}`)).json();
  must(sug.items.length >= 1, "suggestions api");
  await admin.goto(`${BASE}/admin/searches`);
  must(/zzqxv/.test(await admin.textContent(".ad-main")), "zero-result logged");
  ok("Persian-normalized + fuzzy search, suggestions, zero-result log");

  step = "promotions + countdown";
  await admin.goto(`${BASE}/admin/promotions`);
  await admin.fill('input[name="name"]', "دو قطعه، ۱۰٪ تخفیف");
  await admin.fill('input[name="percent"]', "10");
  await admin.fill('input[name="minQty"]', "2");
  await admin.fill('input[name="endsAt"]', "1499/01/01 12:00");
  await admin.check('input[name="countdown"]');
  await admin.getByRole("button", { name: "افزودن" }).click();
  await admin.waitForURL(/ok=1/);
  ok("promotion created");

  step = "source tracking + referral";
  const A = watch(await (await browser.newContext()).newPage());
  await customerLogin(A, "09127770000");
  await A.goto(`${BASE}/account/invite`);
  const refLink = await A.locator('input[readonly]').inputValue();
  must(/\?ref=[A-Z0-9]{6}$/.test(refLink), `ref link ${refLink}`);
  const Bctx = await browser.newContext();
  const B = watch(await Bctx.newPage());
  await B.goto(refLink.replace(/^https?:\/\/[^/]+/, BASE));
  for (let i = 0; i < 20 && !(await Bctx.cookies()).some((c) => c.name === "aven_ref"); i++) await wait(250);
  must((await Bctx.cookies()).some((c) => c.name === "aven_ref"), "ref cookie set");
  await B.goto(`${BASE}/?src=insta-test&c=yalda`);
  for (let i = 0; i < 20 && !(await Bctx.cookies()).some((c) => c.name === "aven_src" && c.value.includes("insta-test")); i++) await wait(250);
  must(await B.locator(".cd-bar").count() === 1, "countdown bar");
  await addToCart(B, "linen-shirt-dress", "شیری", "S");
  await addToCart(B, "wide-leg-trousers", "مشکی", "S");
  await B.goto(`${BASE}/checkout`);
  await fillCheckout(B, "09128880000", "دوست دعوت‌شده");
  await B.getByText("هدیهٔ دعوت دوست").waitFor();
  await B.getByText("دو قطعه، ۱۰٪ تخفیف").first().waitFor();
  await B.locator('button[type="submit"].btn.full').click();
  await testPay(B);
  await admin.goto(`${BASE}/admin/orders`);
  await admin.locator("table a b").first().click();
  const ob = await admin.textContent(".ad-main");
  must(/insta-test/.test(ob) && /yalda/.test(ob), "source on order");
  must(/دعوت دوست/.test(ob) && /پاداش دعوت/.test(ob), "referral discount + reward event");
  await admin.goto(`${BASE}/admin/links`);
  must(/insta-test/.test(await admin.textContent(".ad-main")), "links page source");
  await admin.goto(`${BASE}/admin/gift-cards`);
  must(/09127770000/.test(await admin.textContent("table")), "reward gift card to referrer");
  ok("source attribution, referral discount, promo 2-items, reward gift card");

  step = "birthday";
  const target = new Intl.DateTimeFormat("en-u-ca-persian", { month: "numeric", day: "numeric", timeZone: "Asia/Tehran" }).formatToParts(new Date(Date.now() + 7 * 86400000));
  await A.goto(`${BASE}/account/sizes`);
  await A.selectOption('select[name="bm"]', target.find((p) => p.type === "month").value);
  await A.selectOption('select[name="bd"]', target.find((p) => p.type === "day").value);
  await A.getByRole("button", { name: "ذخیره" }).last().click();
  const wantM = target.find((p) => p.type === "month").value;
  for (let i = 0; i < 20; i++) {
    await wait(500);
    await A.goto(`${BASE}/account/sizes`);
    if ((await A.locator('select[name="bm"]').inputValue()) === wantM) break;
  }
  must((await A.locator('select[name="bm"]').inputValue()) === wantM, "birthday saved");
  let d;
  for (let i = 0; i < 10; i++) {
    await wait(500);
    d = await cron("daily", "&force=1");
    if (d.birthdays >= 1) break;
  }
  must(d.birthdays >= 1, `birthday sms (${JSON.stringify(d)})`);
  await admin.goto(`${BASE}/admin/coupons`);
  must(/BDAY/.test(await admin.textContent("table")), "birthday coupon");
  ok("birthday coupon + SMS");

  step = "journal";
  await admin.goto(`${BASE}/admin/journal/new`);
  await admin.fill('input[name="title"]', "راهنمای انتخاب لباس مهمانی عصر");
  await admin.fill('input[name="slug"]', "party-guide");
  await admin.selectOption('select[name="status"]', "published");
  await admin.locator(".tiptap").click();
  await admin.keyboard.type("برای مهمانی عصر، پارچهٔ کرپ و رنگ‌های تیره بهترین انتخاب‌اند.");
  await admin.getByRole("button", { name: "ذخیره" }).click();
  await admin.getByText("ذخیره شد.").waitFor();
  await g.goto(`${BASE}/journal/party-guide`);
  must(/پارچهٔ کرپ/.test(await g.textContent("article")), "article body");
  must((await g.locator('script[type="application/ld+json"]').allTextContents()).some((t) => t.includes('"Article"')), "Article JSON-LD");
  ok("journal post published with Article schema");

  step = "recently viewed";
  await g.goto(`${BASE}/p/satin-evening-dress`);
  await g.goto(`${BASE}/p/crepe-maxi-dress`);
  await g.locator(".seen").waitFor();
  must(/لونا/.test(await g.textContent(".seen")), "recently viewed shows previous product");
  ok("recently viewed");

  step = "analytics";
  await admin.goto(`${BASE}/admin/analytics?d=7`);
  const an = await admin.textContent(".ad-main");
  must(/مستقیم|دعوت دوستان|insta-test/.test(an), "source in analytics (same IP+browser = one visitor)");
  must(/مسیر خرید/.test(an), "funnel");
  ok("analytics funnel");

  step = "accounting + stamp";
  const csv = await admin.request.get(`${BASE}/api/admin/accounting`);
  must(csv.status() === 200 && (await csv.text()).includes("شماره سفارش"), "accounting csv");
  await admin.goto(`${BASE}/admin/orders`);
  await admin.locator("table a b").first().click();
  const inv = await admin.locator('.ad-top a[href^="/invoice/"]').first().getAttribute("href");
  await g.goto(`${BASE}${inv}`);
  must(await g.locator("svg.aven-stamp").count() === 1, "stamp on invoice");
  if (process.env.SHOTS) await g.locator(".inv").screenshot({ path: `${process.env.SHOTS}/invoice-stamp.png` });
  ok("accounting export, invoice stamp");

  step = "2FA";
  await admin.goto(`${BASE}/admin/profile`);
  const secret = (await admin.locator("code.ltr").first().textContent()).replace(/\s/g, "");
  await admin.locator('form:has(input[name="t"]) input[name="code"]').fill(totp(secret));
  await admin.getByRole("button", { name: "روشن کردن" }).click();
  await admin.getByText("ورود دومرحله‌ای روشن شد").waitFor();
  const fresh = watch(await (await browser.newContext()).newPage());
  await adminLogin(fresh);
  await fresh.waitForURL(/step=2/);
  await fresh.fill('input[name="code"]', "000000");
  await fresh.click('button[type="submit"]');
  await fresh.waitForURL(/e=code/);
  await wait(31000); // کد تازه (کد قبلی قابل استفادهٔ دوباره نیست)
  await fresh.fill('input[name="code"]', totp(secret));
  await fresh.click('button[type="submit"]');
  await fresh.waitForURL(/\/admin$/);
  await fresh.goto(`${BASE}/admin/audit`);
  const au = await fresh.textContent(".ad-main");
  must(/روشن کردن ورود دومرحله‌ای/.test(au) && /کد دومرحله‌ای نادرست/.test(au) && /ذخیرهٔ محصول/.test(au), "audit log entries");
  ok("2FA enable → login needs code → wrong code rejected → audit log");
} catch (e) {
  console.error("FAIL:", e.message);
  errors.push(`FAIL ${e.message}`);
}
await browser.close();
if (errors.length) {
  console.error("\nErrors:\n" + errors.join("\n"));
  process.exit(1);
}
console.log("\nALL 1.2 TESTS PASSED");
