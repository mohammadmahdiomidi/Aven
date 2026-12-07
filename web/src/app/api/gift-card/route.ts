/** خرید کارت هدیه: ساخت سفارش (بدون ارسال فیزیکی) و رفتن به درگاه. کارت پس از پرداخت صادر و پیامک می‌شود. */
import { eq } from "drizzle-orm";
import { clientInfo, getCustomer, randomKey, rateLimited } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { normalizeMobile } from "@/lib/format";
import { body, forbidden, json, sameOrigin } from "@/lib/http";
import { addEvent, markPaid } from "@/lib/orders";
import { activeGateway, startPayment } from "@/lib/payments";
import { getSetting } from "@/lib/settings";
import { readAttribution } from "@/lib/tracking";

type In = { amount: number; name: string; mobile: string; recipientName: string; recipientMobile: string; message?: string };

export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbidden();
  const { ip } = await clientInfo();
  if (await rateLimited(`gcb:${ip}`, 10, 3600)) return json({ ok: false, message: "تعداد درخواست‌ها زیاد است." }, 429);
  const gc = await getSetting("giftCard");
  if (!gc.enabled) return json({ ok: false, message: "فروش کارت هدیه فعال نیست." }, 400);
  const b = await body<In>(req);
  const amount = Math.floor(Number(b.amount) || 0);
  const okAmount = gc.amounts.includes(amount) || (gc.minCustom > 0 && amount >= gc.minCustom && amount <= gc.maxCustom);
  const mobile = normalizeMobile(b.mobile || "");
  const rMobile = normalizeMobile(b.recipientMobile || "");
  const errs = [];
  if (!okAmount) errs.push("مبلغ کارت معتبر نیست.");
  if ((b.name || "").trim().length < 3) errs.push("نام خودتان را وارد کنید.");
  if (!mobile) errs.push("موبایل خودتان درست نیست.");
  if ((b.recipientName || "").trim().length < 2) errs.push("نام گیرنده را وارد کنید.");
  if (!rMobile) errs.push("موبایل گیرنده درست نیست.");
  if (errs.length) return json({ ok: false, message: errs.join(" ") }, 400);
  const gateway = await activeGateway();
  if (!gateway) return json({ ok: false, message: "پرداخت آنلاین هنوز فعال نشده است." }, 503);

  const c = await getCustomer();
  const db = await getDb();
  const [o] = await db
    .insert(schema.orders)
    .values({
      number: `TMP-${randomKey(8)}`,
      accessKey: randomKey(16),
      customerId: c?.id ?? null,
      name: b.name.trim().slice(0, 80),
      mobile,
      province: "—",
      city: "—",
      address: `کارت هدیهٔ دیجیتال برای ${b.recipientName.trim().slice(0, 60)} (${rMobile})`,
      postcode: "",
      subtotal: amount,
      total: amount,
      vat: 0, // فروش کارت هدیه کالا/خدمت نیست؛ مالیات هنگام خرید با کارت حساب می‌شود
      shippingMethod: "ارسال پیامکی",
      source: (await readAttribution()).source,
      gateway,
    })
    .returning();
  const number = `AVN-${10000 + o.id}`;
  await db.update(schema.orders).set({ number }).where(eq(schema.orders.id, o.id));
  const settings = await getSetting("giftCard");
  await db.insert(schema.orderItems).values({
    orderId: o.id,
    name: settings.title,
    price: amount,
    qty: 1,
    meta: { giftCard: { recipientName: b.recipientName.trim().slice(0, 60), recipientMobile: rMobile, message: (b.message || "").trim().slice(0, 300) } },
  });
  await addEvent(o.id, "سفارش کارت هدیه ثبت شد؛ در انتظار پرداخت");
  if (amount === 0) {
    await markPaid(o.id, "FREE");
    return json({ ok: true, redirect: `/order/${number}?key=${o.accessKey}` });
  }
  const start = await startPayment({ id: o.id, number, accessKey: o.accessKey, total: amount, mobile, email: "" });
  if (!start.ok) return json({ ok: false, message: start.error }, 502);
  await db.update(schema.orders).set({ paymentAuthority: start.authority }).where(eq(schema.orders.id, o.id));
  return json({ ok: true, redirect: start.url });
}
