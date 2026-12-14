"use server";
import { logAdmin } from "@/lib/audit";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { adminFor } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { normalizeMobile, PROVINCES, toLatinDigits } from "@/lib/format";
import { bool, int, str } from "@/lib/form";
import { addEvent, createOrder, markPaid } from "@/lib/orders";
import { activeGateway } from "@/lib/payments";
import { priceCart } from "@/lib/pricing";
import { getSetting } from "@/lib/settings";

export async function createManualOrder(fd: FormData) {
  const a = await adminFor("orders");
  const fail = (m: string) => redirect(`/admin/orders/new?err=${encodeURIComponent(m)}`);
  let items: { id: number; qty: number }[] = [];
  try {
    items = JSON.parse(String(fd.get("items") || "[]"));
  } catch {}
  if (!items.length) fail("محصولی انتخاب نشده.");
  const mobile = normalizeMobile(str(fd, "mobile"));
  if (!mobile) fail("موبایل درست نیست.");
  const province = PROVINCES.includes(str(fd, "province")) ? str(fd, "province") : "تهران";
  const pricing = await priceCart(items.map((i) => ({ variantId: i.id, qty: i.qty })), { coupon: str(fd, "coupon") || undefined, province, city: str(fd, "city"), shippingId: int(fd, "shippingId") || null, mobile });
  const bad = pricing.lines.find((l) => l.problem);
  if (bad) fail(`${bad.name}: ${bad.problem}`);
  if (int(fd, "shippingId") && pricing.shippingId !== int(fd, "shippingId")) fail("روش ارسال انتخابی برای این مقصد یا ساعت فعال نیست.");
  if (!pricing.shippingId) fail("روش ارسال برای این استان تعریف نشده.");
  if (str(fd, "coupon") && !pricing.coupon) fail(pricing.couponMessage);
  const manual = Math.max(0, Math.min(int(fd, "manualDiscount"), pricing.subtotal - pricing.discount));
  if (manual) {
    const shop = await getSetting("shop");
    pricing.discount += manual;
    pricing.total = Math.max(0, pricing.total - manual);
    pricing.vat = shop.vatRate > 0 ? Math.round((pricing.total * shop.vatRate) / (100 + shop.vatRate)) : 0;
  }
  const channel = ["instagram", "phone", "store"].includes(str(fd, "channel")) ? str(fd, "channel") : "instagram";
  const paid = bool(fd, "paid");
  const o = await createOrder(
    {
      name: str(fd, "name", 80),
      mobile,
      email: "",
      province,
      city: str(fd, "city", 60),
      address: str(fd, "address", 300),
      postcode: toLatinDigits(str(fd, "postcode")).replace(/\D/g, "").slice(0, 10),
      note: "",
      isGift: bool(fd, "isGift"),
      giftNote: "",
    },
    pricing,
    null,
    paid ? "manual" : await activeGateway(),
  );
  const db = await getDb();
  await db.update(schema.orders).set({ channel, adminNote: str(fd, "adminNote", 2000) }).where(eq(schema.orders.id, o.id));
  await addEvent(o.id, `سفارش دستی (${channel === "instagram" ? "اینستاگرام" : channel === "phone" ? "تلفن" : "حضوری"})${manual ? ` با ${manual.toLocaleString("fa-IR")} تومان تخفیف دستی` : ""}`, a.id);
  await logAdmin(a.id, "order.manual", o.number, `${channel}، ${pricing.total.toLocaleString("fa-IR")} تومان`);
  if (paid) await markPaid(o.id, `دستی: ${str(fd, "paymentRef", 100)}`);
  redirect(`/admin/orders/${o.id}?ok=${encodeURIComponent(paid ? "سفارش ثبت و پرداخت‌شده علامت خورد." : "سفارش ثبت شد. لینک پرداخت را برای مشتری بفرستید.")}`);
}
