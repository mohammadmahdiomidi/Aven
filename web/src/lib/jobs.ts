/**
 * کارهای زمان‌بندی‌شده و هشدارها (سرور هر ۱۵ دقیقه و هر شب /api/internal/cron را صدا می‌زند؛
 * scripts/server/install.sh تایمرهایش را می‌سازد).
 * - notifyAdmins: پیامک به موبایل مدیران با الگوی «پیام به مدیر» (با سقف تکرار)
 * - dailyReport: گزارش فروش روز
 * - cartReminders: یادآوری سبد رهاشده (یک بار)
 * - reviewRequests: درخواست نظر چند روز پس از تحویل
 */
import "server-only";
import crypto from "node:crypto";
import { and, eq, gte, inArray, isNull, lt, lte, sql } from "drizzle-orm";
import { appSecret, rateLimited, randomKey } from "./auth";
import { getDb, schema } from "./db";
import { normalizeMobile, toman } from "./format";
import { getSetting } from "./settings";
import { sendSms } from "./sms";

const PAID = ["paid", "processing", "shipped", "delivered"];

/** توکن ثابت برای تایمرهای سرور (از APP_SECRET؛ جایی ذخیره نمی‌شود). */
export function cronToken() {
  return crypto.createHmac("sha256", appSecret()).update("aven-cron-v1").digest("hex");
}
export function checkCronToken(t: string | null) {
  const a = Buffer.from(t || "");
  const b = Buffer.from(cronToken());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** پیامک به مدیران. key برای جلوگیری از تکرار: هر key حداکثر یک بار در everySec. */
export async function notifyAdmins(text: string, key = "", everySec = 3600) {
  const [a, s] = await Promise.all([getSetting("alerts"), getSetting("sms")]);
  const mobiles = a.mobiles.split(/[,،\s]+/).map(normalizeMobile).filter(Boolean);
  if (!mobiles.length || !s.adminTemplate) return 0;
  if (key && (await rateLimited(`alert:${key}`, 1, everySec))) return 0;
  let n = 0;
  for (const m of mobiles) if ((await sendSms(m, s.adminTemplate, [text.slice(0, 300)])).ok) n++;
  return n;
}

/* ---------- خطاهای پیاپی (از instrumentation.ts) ---------- */
const errs: number[] = [];
let lastErr = "";
export async function recordError(message: string) {
  const now = Date.now();
  errs.push(now);
  lastErr = message;
  while (errs.length && errs[0] < now - 10 * 60000) errs.shift();
  if (errs.length < 5) return;
  const a = await getSetting("alerts");
  if (!a.errorAlerts) return;
  await notifyAdmins(`هشدار: ${errs.length} خطا در ۱۰ دقیقهٔ اخیر سایت. آخرین: ${lastErr.slice(0, 120)}`, "errors");
}

/* ---------- گزارش روزانه ---------- */
export async function dailyReport(force = false) {
  const a = await getSetting("alerts");
  if (!a.dailyReport && !force) return "off";
  const db = await getDb();
  const since = new Date(Date.now() - 24 * 3600000);
  const [sale] = await db
    .select({ n: sql<number>`count(*)::int`, s: sql<number>`coalesce(sum(${schema.orders.total}),0)::bigint` })
    .from(schema.orders)
    .where(and(inArray(schema.orders.status, PAID), gte(schema.orders.paidAt, since)));
  const [ship] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.orders).where(inArray(schema.orders.status, ["paid", "processing"]));
  const shop = await getSetting("shop");
  const [low] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.variants)
    .innerJoin(schema.products, eq(schema.variants.productId, schema.products.id))
    .where(and(eq(schema.products.status, "active"), eq(schema.variants.isActive, true), lte(schema.variants.stock, shop.lowStock)));
  const [ret] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.returnRequests).where(eq(schema.returnRequests.status, "requested"));
  const [rev] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.reviews).where(eq(schema.reviews.status, "pending"));
  const parts = [
    `${Number(sale.n).toLocaleString("fa-IR")} سفارش، ${toman(Number(sale.s))}`,
    `آمادهٔ ارسال ${Number(ship.n).toLocaleString("fa-IR")}`,
    `موجودی کم ${Number(low.n).toLocaleString("fa-IR")}`,
  ];
  if (Number(ret.n)) parts.push(`مرجوعی جدید ${Number(ret.n).toLocaleString("fa-IR")}`);
  if (Number(rev.n)) parts.push(`نظر در انتظار ${Number(rev.n).toLocaleString("fa-IR")}`);
  const [ir] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.invoiceRequests).where(eq(schema.invoiceRequests.status, "requested"));
  if (Number(ir.n)) parts.push(`فاکتور رسمی در انتظار ${Number(ir.n).toLocaleString("fa-IR")}`);
  const text = `گزارش ۲۴ ساعت: ${parts.join("؛ ")}`;
  await notifyAdmins(text, force ? "" : "daily", 20 * 3600);
  return text;
}

/* ---------- سبد رهاشده ---------- */
export async function saveCart(mobile: string, name: string, items: { variantId: number; qty: number }[], total: number, customerId: number | null) {
  const db = await getDb();
  const clean = items.filter((i) => Number(i.variantId) > 0).slice(0, 30).map((i) => ({ variantId: Number(i.variantId), qty: Math.max(1, Math.min(10, Number(i.qty) || 1)) }));
  const ex = await db.query.carts.findFirst({ where: eq(schema.carts.mobile, mobile) });
  if (!clean.length) {
    if (ex) await db.delete(schema.carts).where(eq(schema.carts.id, ex.id));
    return;
  }
  if (ex) {
    // یادآوری دوباره فقط اگر آخرین یادآوری بیش از ۷ روز پیش بوده
    const resetReminder = ex.remindedAt && ex.remindedAt.getTime() < Date.now() - 7 * 86400000;
    await db
      .update(schema.carts)
      .set({ items: clean, total, name: name || ex.name, customerId: customerId ?? ex.customerId, updatedAt: new Date(), recoveredOrderId: null, ...(resetReminder ? { remindedAt: null } : {}) })
      .where(eq(schema.carts.id, ex.id));
  } else {
    await db.insert(schema.carts).values({ token: randomKey(8), mobile, name, items: clean, total, customerId });
  }
}

/** پس از پرداخت: سبد آن موبایل «بازگشته» علامت می‌خورد. */
export async function markCartRecovered(mobile: string, orderId: number) {
  const db = await getDb();
  await db.update(schema.carts).set({ recoveredOrderId: orderId, items: [] }).where(and(eq(schema.carts.mobile, mobile), isNull(schema.carts.recoveredOrderId)));
}

export async function cartReminders() {
  const [m, s] = await Promise.all([getSetting("marketing"), getSetting("sms")]);
  if (!m.cartReminder || !s.enabled || !s.cartTemplate) return 0;
  const db = await getDb();
  const due = new Date(Date.now() - Math.max(0, m.cartDelayHours) * 3600000);
  const old = new Date(Date.now() - 48 * 3600000);
  const list = await db.query.carts.findMany({
    where: and(isNull(schema.carts.remindedAt), isNull(schema.carts.recoveredOrderId), lt(schema.carts.updatedAt, due), gte(schema.carts.updatedAt, old)),
    limit: 50,
  });
  let n = 0;
  for (const c of list) {
    if (!c.items.length) continue;
    // اگر در این فاصله خرید کرده، یادآوری لازم نیست
    const paid = await db.query.orders.findFirst({ where: and(eq(schema.orders.mobile, c.mobile), inArray(schema.orders.status, PAID), gte(schema.orders.createdAt, c.updatedAt)) });
    if (paid) {
      await db.update(schema.carts).set({ recoveredOrderId: paid.id }).where(eq(schema.carts.id, c.id));
      continue;
    }
    const r = await sendSms(c.mobile, s.cartTemplate, [c.name.split(" ")[0] || "مشتری", c.token]);
    await db.update(schema.carts).set({ remindedAt: new Date() }).where(eq(schema.carts.id, c.id));
    if (r.ok) n++;
  }
  return n;
}

/** پرداخت ناموفق: ۳۰ دقیقه بعد، اگر هنوز خرید نکرده، لینک سبد با همان الگوی یادآوری سبد فرستاده می‌شود. */
export async function failedPaymentReminders() {
  const [m, s] = await Promise.all([getSetting("marketing"), getSetting("sms")]);
  if (!m.failedPaymentSms || !s.enabled || !s.cartTemplate) return 0;
  const db = await getDb();
  const from = new Date(Date.now() - 3 * 3600000);
  const to = new Date(Date.now() - 30 * 60000);
  const failed = await db.query.orders.findMany({ where: and(eq(schema.orders.status, "failed"), gte(schema.orders.updatedAt, from), lt(schema.orders.updatedAt, to)), limit: 50 });
  let n = 0;
  for (const o of failed) {
    const paid = await db.query.orders.findFirst({ where: and(eq(schema.orders.mobile, o.mobile), inArray(schema.orders.status, PAID), gte(schema.orders.createdAt, o.createdAt)) });
    if (paid) continue;
    const c = await db.query.carts.findFirst({ where: and(eq(schema.carts.mobile, o.mobile), isNull(schema.carts.remindedAt), isNull(schema.carts.recoveredOrderId)) });
    if (!c || !c.items.length) continue;
    const r = await sendSms(c.mobile, s.cartTemplate, [c.name.split(" ")[0] || "مشتری", c.token]);
    await db.update(schema.carts).set({ remindedAt: new Date() }).where(eq(schema.carts.id, c.id));
    if (r.ok) n++;
  }
  return n;
}

/* ---------- درخواست نظر ---------- */
export async function reviewRequests() {
  const [m, s] = await Promise.all([getSetting("marketing"), getSetting("sms")]);
  if (!m.reviewRequest || !s.enabled || !s.reviewTemplate) return 0;
  const db = await getDb();
  const due = new Date(Date.now() - Math.max(0, m.reviewDelayDays) * 86400000);
  const old = new Date(Date.now() - 30 * 86400000);
  const list = await db.query.orders.findMany({
    where: and(
      eq(schema.orders.status, "delivered"),
      eq(schema.orders.reviewToken, ""),
      lt(schema.orders.updatedAt, due),
      gte(schema.orders.updatedAt, old),
      // فقط سفارش‌هایی که کالا دارند (نه خرید کارت هدیه)
      sql`exists (select 1 from ${schema.orderItems} i where i.order_id = "orders"."id" and i.product_id is not null)`,
    ),
    limit: 50,
  });
  let n = 0;
  for (const o of list) {
    const token = randomKey(8);
    await db.update(schema.orders).set({ reviewToken: token }).where(eq(schema.orders.id, o.id));
    if ((await sendSms(o.mobile, s.reviewTemplate, [o.name.split(" ")[0] || "مشتری", token])).ok) n++;
  }
  return n;
}

/* ---------- سفارش عقب‌افتاده ---------- */
export async function overdueAlert() {
  const a = await getSetting("alerts");
  if (!a.overdueHours) return 0;
  const db = await getDb();
  const [r] = await db
    .select({ n: sql<number>`count(*)::int`, first: sql<string>`min(${schema.orders.number})` })
    .from(schema.orders)
    .where(and(inArray(schema.orders.status, ["paid", "processing"]), lt(schema.orders.paidAt, new Date(Date.now() - a.overdueHours * 3600000))));
  const n = Number(r.n);
  if (!n) return 0;
  await notifyAdmins(`${n.toLocaleString("fa-IR")} سفارش بیش از ${a.overdueHours.toLocaleString("fa-IR")} ساعت است پرداخت شده ولی هنوز ارسال نشده (مثلاً ${r.first}).`, "overdue", 20 * 3600);
  return n;
}

/* ---------- تبریک تولد ---------- */
export async function birthdayGreetings() {
  const [b, s] = await Promise.all([getSetting("birthday"), getSetting("sms")]);
  if (!b.enabled || !s.enabled || !s.birthdayTemplate) return 0;
  const { toJalaliInput } = await import("./format");
  const target = toJalaliInput(new Date(Date.now() + Math.max(0, b.daysBefore) * 86400000), false); // 1405/09/23
  const [y, m, d] = target.split("/");
  const db = await getDb();
  const list = await db.query.customers.findMany({
    where: and(eq(schema.customers.birthday, `${m}-${d}`), sql`(${schema.customers.birthdaySentYear} is null or ${schema.customers.birthdaySentYear} <> ${Number(y)})`),
    limit: 200,
  });
  let n = 0;
  for (const c of list) {
    const code = `BDAY${crypto.randomBytes(4).toString("hex").toUpperCase().slice(0, 6)}`;
    await db.insert(schema.coupons).values({
      code,
      description: "هدیهٔ تولد شما اعمال شد. تولدتان مبارک!",
      type: "percent",
      amount: Math.max(1, Math.min(90, b.percent)),
      maxDiscount: b.maxDiscount || null,
      usageLimit: 1,
      perCustomerLimit: 1,
      endsAt: new Date(Date.now() + Math.max(1, b.validDays) * 86400000),
    });
    await db.update(schema.customers).set({ birthdaySentYear: Number(y) }).where(eq(schema.customers.id, c.id));
    if ((await sendSms(c.mobile, s.birthdayTemplate, [c.name.split(" ")[0] || "مشتری", code])).ok) n++;
  }
  return n;
}

/** تلاش دوباره برای ثبت تحویل خریدهای اعتباری/اقساطی دیجی‌پی که تحویل شده‌اند ولی هنوز ثبت نشده‌اند. */
export async function digipayDeliveries() {
  const { not, like } = await import("drizzle-orm");
  const db = await getDb();
  const since = new Date(Date.now() - 60 * 86400_000);
  const rows = await db
    .select({ id: schema.orders.id })
    .from(schema.orders)
    .where(and(eq(schema.orders.gateway, "digipay"), eq(schema.orders.status, "delivered"), gte(schema.orders.updatedAt, since), not(like(schema.orders.paymentAuthority, "%|D"))));
  const { digipayDeliver } = await import("./payments");
  const { addEvent } = await import("./orders");
  let n = 0;
  for (const r of rows) {
    const msg = await digipayDeliver(r.id);
    if (msg) {
      await addEvent(r.id, msg);
      n++;
    }
  }
  return n;
}

/** کاهش قیمت محصولی که در علاقه‌مندی مشتری است: پیامک با الگوی priceDropTemplate (هر مشتری هر محصول حداکثر هفته‌ای یک بار). */
export async function notifyPriceDrop(productId: number) {
  const [m, s] = await Promise.all([getSetting("marketing"), getSetting("sms")]);
  if (!m.priceDropSms || !s.enabled || !s.priceDropTemplate) return 0;
  const db = await getDb();
  const p = await db.query.products.findFirst({ where: eq(schema.products.id, productId) });
  if (!p || p.status !== "active") return 0;
  const fans = await db
    .select({ id: schema.customers.id, mobile: schema.customers.mobile })
    .from(schema.customers)
    .where(sql`${schema.customers.wishlist} @> ${JSON.stringify([productId])}::jsonb`)
    .limit(500);
  let n = 0;
  for (const c of fans) {
    if (!c.mobile || (await rateLimited(`pricedrop:${productId}:${c.id}`, 1, 7 * 86400))) continue;
    const r = await sendSms(c.mobile, s.priceDropTemplate, [p.name, toman(p.price)]);
    if (r.ok) n++;
  }
  return n;
}
