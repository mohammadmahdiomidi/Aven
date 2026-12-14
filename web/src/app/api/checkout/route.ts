/** ثبت سفارش و رفتن به درگاه. همهٔ قیمت‌ها دوباره در سرور حساب می‌شوند. */
import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { clientInfo, getCustomer, rateLimited } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { isEmail, normalizeMobile, PROVINCES, toLatinDigits } from "@/lib/format";
import { body, forbidden, json, sameOrigin } from "@/lib/http";
import { createOrder, markPaid } from "@/lib/orders";
import { activeGateway, startPayment } from "@/lib/payments";
import { priceCart, type CartInput } from "@/lib/pricing";
import { getSetting } from "@/lib/settings";
import { readAttribution } from "@/lib/tracking";

type In = {
  attempt?: string;
  expectedTotal?: number;
  items: CartInput;
  coupon?: string;
  giftCard?: string;
  shippingId?: number;
  name: string;
  mobile: string;
  email?: string;
  province: string;
  city: string;
  address: string;
  postcode: string;
  note?: string;
  isGift?: boolean;
  giftNote?: string;
  saveAddress?: boolean;
};

export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbidden();
  const { ip } = await clientInfo();
  if (await rateLimited(`co:${ip}`, 20, 3600)) return json({ ok: false, message: "تعداد درخواست‌ها زیاد است؛ کمی بعد تلاش کنید." }, 429);
  const b = await body<In>(req);
  const shop = await getSetting("shop");
  const customer = await getCustomer();
  if (!customer && !shop.guestCheckout) return json({ ok: false, message: "برای خرید ابتدا وارد شوید." }, 401);

  const mobile = normalizeMobile(b.mobile || "");
  const postcode = toLatinDigits(b.postcode || "").replace(/\D/g, "");
  const errors: string[] = [];
  if ((b.name || "").trim().length < 3) errors.push("نام و نام خانوادگی را وارد کنید.");
  if (!mobile) errors.push("شمارهٔ موبایل را به شکل ۰۹۱۲۱۲۳۴۵۶۷ وارد کنید.");
  if (b.email && !isEmail(b.email)) errors.push("ایمیل درست نیست.");
  if (!PROVINCES.includes(b.province)) errors.push("استان را انتخاب کنید.");
  if ((b.city || "").trim().length < 2) errors.push("شهر را وارد کنید.");
  if ((b.address || "").trim().length < 8) errors.push("نشانی کامل را وارد کنید.");
  if (!/^\d{10}$/.test(postcode)) errors.push("کد پستی باید ۱۰ رقم باشد.");
  if (errors.length) return json({ ok: false, message: errors.join(" ") }, 400);

  // درخواست تکراری همان سبد و همان خریدار را پیش از محاسبهٔ مجدد موجودی بازیابی کن.
  const checkoutHash = b.attempt && /^[a-f0-9-]{36}$/i.test(b.attempt)
    ? createHash("sha256").update(JSON.stringify([customer?.id ?? null, b])).digest("hex")
    : null;
  const resume = (order: { number: string; accessKey: string }) =>
    json({ ok: true, redirect: `/order/${order.number}?key=${order.accessKey}` });
  if (checkoutHash) {
    const db = await getDb();
    const previous = await db.query.orders.findFirst({ where: eq(schema.orders.checkoutHash, checkoutHash) });
    if (previous) return resume(previous);
  }
  const attr = await readAttribution();
  const pricing = await priceCart(Array.isArray(b.items) ? b.items : [], {
    ref: attr.ref,
    coupon: b.coupon,
    giftCard: b.giftCard,
    province: b.province,
    city: b.city,
    shippingId: b.shippingId ? Number(b.shippingId) : null,
    customerId: customer?.id ?? null,
    mobile,
  });
  if ((b.shippingId && b.shippingId !== pricing.shippingId) ||
      (b.expectedTotal !== undefined && pricing.total !== b.expectedTotal)) {
    return json({ ok: false, message: "مبلغ یا روش ارسال تغییر کرده است. لطفاً خلاصهٔ سفارش را دوباره بررسی کنید.", pricing }, 409);
  }
  if (!pricing.ok) return json({ ok: false, message: pricing.lines.find((l) => l.problem)?.problem ?? "سبد خرید یا روش ارسال معتبر نیست.", pricing }, 400);
  if (b.coupon && !pricing.coupon) return json({ ok: false, message: pricing.couponMessage, pricing }, 400);
  if (b.giftCard && !pricing.giftCard) return json({ ok: false, message: pricing.giftCardMessage, pricing }, 400);
  if (b.giftCard && (await rateLimited(`gc:${ip}`, 15, 3600))) return json({ ok: false, message: "تعداد تلاش زیاد است." }, 429);

  const gateway = await activeGateway();
  if (!gateway && pricing.total > 0) return json({ ok: false, message: "پرداخت آنلاین هنوز فعال نشده است. لطفاً بعداً تلاش کنید یا با پشتیبانی تماس بگیرید." }, 503);

  const order = await createOrder(
    {
      name: b.name.trim().slice(0, 80),
      mobile,
      email: (b.email || "").trim().slice(0, 120),
      province: b.province,
      city: b.city.trim().slice(0, 60),
      address: b.address.trim().slice(0, 300),
      postcode,
      note: (b.note || "").trim().slice(0, 500),
      isGift: !!b.isGift && shop.giftEnabled,
      giftNote: (b.giftNote || "").trim(),
    },
    pricing,
    customer?.id ?? null,
    gateway,
    attr,
    checkoutHash,
  );
  if (order.replayed) return resume(order);

  if (customer) {
    const db = await getDb();
    if (!customer.name) await db.update(schema.customers).set({ name: b.name.trim().slice(0, 80) }).where(eq(schema.customers.id, customer.id));
    if (b.saveAddress) {
      await db.insert(schema.addresses).values({ customerId: customer.id, name: b.name.trim(), mobile, province: b.province, city: b.city.trim(), address: b.address.trim(), postcode });
    }
  }

  if (pricing.total === 0) {
    await markPaid(order.id, pricing.giftCardAmount ? `GIFT-${pricing.giftCard}` : "FREE");
    return json({ ok: true, redirect: `/order/${order.number}?key=${order.accessKey}` });
  }
  const start = await startPayment({ id: order.id, number: order.number, accessKey: order.accessKey, total: order.total, mobile, email: order.email });
  if (!start.ok) return json({ ok: false, message: start.error }, 502);
  const db = await getDb();
  await db.update(schema.orders).set({ paymentAuthority: start.authority }).where(eq(schema.orders.id, order.id));
  return json({ ok: true, redirect: start.url });
}
