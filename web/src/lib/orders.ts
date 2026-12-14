/**
 * سفارش: ساخت از سبد، پرداخت، تغییر وضعیت، کم کردن موجودی، پیامک‌ها، «موجود شد، خبرم کن».
 */
import "server-only";
import { and, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { randomKey } from "./auth";
import { ORDER_STATUS } from "./format";
import type { Pricing } from "./pricing";
import { getSetting } from "./settings";
import { sendSms } from "./sms";

export type OrderRow = typeof schema.orders.$inferSelect;

export type CheckoutData = {
  name: string;
  mobile: string;
  email: string;
  province: string;
  city: string;
  address: string;
  postcode: string;
  note: string;
  isGift: boolean;
  giftNote: string;
};

export async function addEvent(orderId: number, message: string, adminId?: number) {
  const db = await getDb();
  await db.insert(schema.orderEvents).values({ orderId, message, adminId: adminId ?? null });
}

export async function createOrder(d: CheckoutData, pricing: Pricing, customerId: number | null, gateway: string, attr: { source?: string; campaign?: string } = {}, checkoutHash: string | null = null) {
  const db = await getDb();
  return db.transaction(async (tx) => {
    const ship = pricing.shipping.find((s) => s.id === pricing.shippingId);
    const [o] = await tx
      .insert(schema.orders)
      .values({
        number: `TMP-${randomKey(8)}`,
        checkoutHash,
        accessKey: randomKey(16),
        customerId,
        status: "pending_payment",
        ...d,
        giftNote: d.isGift ? d.giftNote.slice(0, 200) : "",
        subtotal: pricing.subtotal,
        discount: pricing.discount + pricing.promoDiscount + pricing.refDiscount,
        promotion: pricing.promoName,
        referrerId: pricing.referrerId,
        source: attr.source ?? "",
        campaign: attr.campaign ?? "",
        shippingCost: pricing.shippingCost,
        total: pricing.total,
        vat: pricing.vat,
        couponCode: pricing.coupon,
        giftCardCode: pricing.giftCard,
        giftCardAmount: pricing.giftCardAmount,
        shippingMethod: ship?.name ?? "",
        deliveryEstimate: ship?.estimate?.label ?? "",
        gateway,
      })
      .onConflictDoNothing({ target: schema.orders.checkoutHash })
      .returning();
    if (!o) {
      if (!checkoutHash) throw new Error("Order creation failed");
      const [existing] = await tx.select().from(schema.orders).where(eq(schema.orders.checkoutHash, checkoutHash));
      if (!existing) throw new Error("Order recovery failed");
      return { ...existing, replayed: true };
    }
    const number = `AVN-${10000 + o.id}`;
    await tx.update(schema.orders).set({ number }).where(eq(schema.orders.id, o.id));
    await tx.insert(schema.orderItems).values(
      pricing.lines.map((l) => ({ orderId: o.id, productId: l.productId, variantId: l.variantId, name: l.name, size: l.size, color: l.color, price: l.price, qty: l.qty, image: l.image })),
    );
    const record = (message: string) => tx.insert(schema.orderEvents).values({ orderId: o.id, message });
    await record("سفارش ثبت شد؛ در انتظار پرداخت");
    if (pricing.promoName) await record(`تخفیف خودکار: ${pricing.promoName}${pricing.promoDiscount ? ` (${pricing.promoDiscount.toLocaleString("fa-IR")} تومان)` : ""}`);
    if (pricing.refDiscount) await record(`تخفیف دعوت دوست: ${pricing.refDiscount.toLocaleString("fa-IR")} تومان`);
    return { ...o, number, replayed: false };
  });
}

/** پرداخت موفق: تغییر وضعیت اتمی (جلوگیری از پردازش تکراری هم‌زمان)، کم کردن موجودی (یک بار)، شمارش کد تخفیف، پیامک و ایمیل. */
export async function markPaid(orderId: number, ref: string) {
  const db = await getDb();
  const now = new Date();
  const [o] = await db
    .update(schema.orders)
    .set({ status: "paid", paymentRef: ref, paidAt: now, updatedAt: now })
    .where(and(eq(schema.orders.id, orderId), inArray(schema.orders.status, ["pending_payment", "failed"])))
    .returning();
  if (!o) return db.query.orders.findFirst({ where: eq(schema.orders.id, orderId) });

  const items = await db.query.orderItems.findMany({ where: eq(schema.orderItems.orderId, orderId) });
  const [stockClaim] = await db
    .update(schema.orders)
    .set({ stockReduced: true })
    .where(and(eq(schema.orders.id, orderId), eq(schema.orders.stockReduced, false)))
    .returning({ id: schema.orders.id });
  if (stockClaim) {
    for (const it of items) {
      if (!it.variantId) continue;
      const r = await db
        .update(schema.variants)
        .set({ stock: sql`${schema.variants.stock} - ${it.qty}` })
        .where(and(eq(schema.variants.id, it.variantId), gte(schema.variants.stock, it.qty)))
        .returning({ id: schema.variants.id });
      if (!r.length) {
        await db.update(schema.variants).set({ stock: 0 }).where(eq(schema.variants.id, it.variantId));
        await addEvent(orderId, `هشدار: موجودی «${it.name} ${it.size}» کافی نبود؛ لطفاً بررسی کنید`);
      }
    }
  }
  const gc = await import("./giftcards");
  if (o.giftCardCode && o.giftCardAmount > 0) {
    const r = await gc.chargeGiftCard(orderId, o.giftCardCode, o.giftCardAmount);
    if (!r.ok) await addEvent(orderId, `هشدار: موجودی کارت هدیه ${o.giftCardCode} کافی نبود؛ فقط ${r.charged.toLocaleString("fa-IR")} تومان کم شد. مابه‌التفاوت را بررسی کنید.`);
  }
  // سفارش خرید کارت هدیه: صدور کارت‌ها
  const cards = items.filter((i) => i.meta?.giftCard);
  for (const it of cards) {
    const m = it.meta.giftCard!;
    for (let k = 0; k < it.qty; k++) {
      const r = await gc.issueGiftCard({ amount: it.price, recipientName: m.recipientName, recipientMobile: m.recipientMobile, message: m.message, orderId, senderName: o.name.split(" ")[0], sendSms: true });
      await addEvent(orderId, `کارت هدیه ${r.card.code} صادر شد${r.sms ? ` — ${r.sms}` : ""}`);
    }
  }
  if (cards.length && cards.length === items.length) {
    await db.update(schema.orders).set({ status: "delivered", updatedAt: new Date() }).where(eq(schema.orders.id, orderId));
    if (o.gateway === "digipay") {
      const msg = await (await import("./payments")).digipayDeliver(orderId);
      if (msg) await addEvent(orderId, msg);
    }
  }
  // آمار و پاداش دعوت
  try {
    const an = await import("./analytics");
    await an.bump("paid");
    await an.bump("paid_source", o.source || "مستقیم");
  } catch {}
  if (o.referrerId) {
    const rs = await getSetting("referral");
    const owner = await db.query.customers.findFirst({ where: eq(schema.customers.id, o.referrerId) });
    if (rs.enabled && rs.reward > 0 && owner) {
      const r = await gc.issueGiftCard({ amount: rs.reward, recipientName: owner.name, recipientMobile: owner.mobile, message: `پاداش دعوت ${o.name.split(" ")[0]}`, orderId: null, senderName: "Aven", sendSms: true });
      await addEvent(orderId, `پاداش دعوت: کارت هدیهٔ ${r.card.code} برای ${owner.mobile} صادر شد${r.sms ? ` — ${r.sms}` : ""}`);
    }
  }
  if (o.couponCode) {
    await db.update(schema.coupons).set({ usedCount: sql`${schema.coupons.usedCount} + 1` }).where(eq(schema.coupons.code, o.couponCode));
  }
  await addEvent(orderId, `پرداخت موفق (شمارهٔ پیگیری ${ref})`);
  await (await import("./jobs")).markCartRecovered(o.mobile, orderId);
  await notifyStatus(o);
  // رسید و فاکتور به ایمیل (اگر مشتری ایمیل داده و ایمیل در تنظیمات روشن است)
  try {
    const es = await getSetting("email");
    if (es.enabled && es.sendReceipt && o.email) await (await import("./receipt")).sendReceipt(orderId);
  } catch {}
  return o;
}

export async function markFailed(orderId: number, reason: string) {
  const db = await getDb();
  await db.update(schema.orders).set({ status: "failed", updatedAt: new Date() }).where(and(eq(schema.orders.id, orderId), eq(schema.orders.status, "pending_payment")));
  await addEvent(orderId, `پرداخت ناموفق: ${reason}`);
}

/** تغییر وضعیت از پنل؛ با لغو/بازپرداخت، موجودی برمی‌گردد. */
export async function setStatus(orderId: number, status: string, adminId: number, opts: { trackingCode?: string } = {}) {
  if (!(status in ORDER_STATUS)) throw new Error("وضعیت نامعتبر");
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: eq(schema.orders.id, orderId) });
  if (!o) throw new Error("سفارش پیدا نشد");
  const patch: Partial<OrderRow> = { status, updatedAt: new Date() };
  if (opts.trackingCode !== undefined) patch.trackingCode = opts.trackingCode;
  if ((status === "cancelled" || status === "refunded") && o.stockReduced) {
    const items = await db.query.orderItems.findMany({ where: eq(schema.orderItems.orderId, orderId) });
    for (const it of items) {
      if (it.variantId) {
        await db.update(schema.variants).set({ stock: sql`${schema.variants.stock} + ${it.qty}` }).where(eq(schema.variants.id, it.variantId));
        await notifyRestock(it.variantId);
      }
    }
    patch.stockReduced = false;
  }
  if ((status === "cancelled" || status === "refunded") && ["paid", "processing", "shipped", "delivered"].includes(o.status) && o.giftCardAmount > 0) {
    const back = await (await import("./giftcards")).refundGiftCard(orderId);
    if (back) await addEvent(orderId, `${back.toLocaleString("fa-IR")} تومان به کارت هدیه ${o.giftCardCode} برگشت`, adminId);
  }
  await db.update(schema.orders).set(patch).where(eq(schema.orders.id, orderId));
  await addEvent(orderId, `وضعیت: ${ORDER_STATUS[status]}${opts.trackingCode ? ` — کد رهگیری ${opts.trackingCode}` : ""}`, adminId);
  if (status !== o.status) await notifyStatus({ ...o, ...patch } as OrderRow);
  if (status === "delivered" && o.gateway === "digipay") {
    const msg = await (await import("./payments")).digipayDeliver(orderId);
    if (msg) await addEvent(orderId, msg, adminId);
  }
}

async function notifyStatus(o: OrderRow) {
  const s = await getSetting("sms");
  if (!s.enabled || !s.orderTemplate) return;
  if (!["paid", "shipped", "delivered", "cancelled", "refunded"].includes(o.status)) return;
  const label = o.status === "shipped" && o.trackingCode ? `ارسال شد، کد رهگیری ${o.trackingCode}` : ORDER_STATUS[o.status];
  const r = await sendSms(o.mobile, s.orderTemplate, [o.number, label]);
  await addEvent(o.id, r.ok ? `پیامک «${label}» ارسال شد` : `پیامک ارسال نشد: ${r.detail}`);
}

/** وقتی تنوعی موجود شد، به منتظرها پیامک می‌رود (یک بار برای هر نفر). */
export async function notifyRestock(variantId: number) {
  const s = await getSetting("sms");
  if (!s.enabled || !s.restockTemplate) return 0;
  const db = await getDb();
  const v = await db
    .select({ stock: schema.variants.stock, size: schema.variants.size, name: schema.products.name, color: schema.colors.name })
    .from(schema.variants)
    .innerJoin(schema.products, eq(schema.variants.productId, schema.products.id))
    .leftJoin(schema.colors, eq(schema.variants.colorId, schema.colors.id))
    .where(eq(schema.variants.id, variantId));
  if (!v[0] || v[0].stock <= 0) return 0;
  const waiting = await db.query.restockRequests.findMany({ where: and(eq(schema.restockRequests.variantId, variantId), isNull(schema.restockRequests.notifiedAt)) });
  let sent = 0;
  const label = [v[0].size, v[0].color].filter(Boolean).join("، ") || "-";
  for (const w of waiting) {
    const r = await sendSms(w.mobile, s.restockTemplate, [v[0].name, label]);
    if (r.ok) {
      sent++;
      await db.update(schema.restockRequests).set({ notifiedAt: new Date() }).where(eq(schema.restockRequests.id, w.id));
    }
  }
  return sent;
}

/** مجموع خرید پرداخت‌شدهٔ ۱۲ ماه اخیر (برای باشگاه). */
export async function spentLastYear(customerId: number) {
  const db = await getDb();
  const r = await db
    .select({ s: sql<number>`coalesce(sum(${schema.orders.total}),0)::bigint` })
    .from(schema.orders)
    .where(
      and(
        eq(schema.orders.customerId, customerId),
        sql`${schema.orders.status} in ('paid','processing','shipped','delivered')`,
        sql`${schema.orders.createdAt} > now() - interval '365 days'`,
      ),
    );
  return Number(r[0]?.s ?? 0);
}

export async function customerTier(customerId: number) {
  const loyalty = await getSetting("loyalty");
  const spent = await spentLastYear(customerId);
  const tiers = [...loyalty.tiers].sort((a, b) => a.min - b.min);
  let cur = tiers[0];
  let next: (typeof tiers)[number] | undefined;
  tiers.forEach((t, i) => {
    if (spent >= t.min) {
      cur = t;
      next = tiers[i + 1];
    }
  });
  return { cur, next, spent, tiers };
}
