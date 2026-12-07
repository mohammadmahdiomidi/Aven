/**
 * خروجی حسابداری (CSV، با BOM برای اکسل): همهٔ سفارش‌های پرداخت‌شده/لغوشده/بازپرداخت در بازه + بازپرداخت‌های مرجوعی.
 * /api/admin/accounting?from=1405/09/01&to=1405/09/30
 */
import { and, asc, eq, gte, inArray, lt } from "drizzle-orm";
import { can, getAdmin } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { ORDER_STATUS, toJalaliInput } from "@/lib/format";
import { range } from "@/lib/reports";

export async function GET(req: Request) {
  const a = await getAdmin();
  if (!a || !can(a.role, "orders")) return new Response("forbidden", { status: 403 });
  const u = new URL(req.url);
  const r = range(u.searchParams.get("from") || "", u.searchParams.get("to") || "");
  const db = await getDb();
  const orders = await db
    .select()
    .from(schema.orders)
    .where(and(inArray(schema.orders.status, ["paid", "processing", "shipped", "delivered", "cancelled", "refunded"]), gte(schema.orders.paidAt, r.start), lt(schema.orders.paidAt, r.end)))
    .orderBy(asc(schema.orders.paidAt));
  const refunds = await db
    .select({ rr: schema.returnRequests, number: schema.orders.number })
    .from(schema.returnRequests)
    .innerJoin(schema.orders, eq(schema.returnRequests.orderId, schema.orders.id))
    .where(and(gte(schema.returnRequests.updatedAt, r.start), lt(schema.returnRequests.updatedAt, r.end), eq(schema.returnRequests.status, "refunded")));
  const esc = (s: unknown) => `"${String(s ?? "").replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`;
  const head = ["شماره سفارش", "تاریخ پرداخت", "نام", "موبایل", "استان", "شهر", "کانال", "وضعیت", "جمع کالا", "تخفیف", "هزینه ارسال", "کارت هدیه", "مبلغ پرداختی", "مالیات بر ارزش افزوده", "شماره مالیاتی", "کد پیگیری پرداخت", "درگاه", "کد تخفیف"];
  const lines = orders.map((o) =>
    [o.number, toJalaliInput(o.paidAt), o.name, o.mobile, o.province, o.city, o.channel, ORDER_STATUS[o.status] ?? o.status, o.subtotal, o.discount, o.shippingCost, o.giftCardAmount, o.total, o.vat, o.taxId, o.paymentRef, o.gateway, o.couponCode].map(esc).join(","),
  );
  const rl = refunds.map(({ rr, number }) => [number, toJalaliInput(rr.updatedAt), "", "", "", "", "", "بازپرداخت مرجوعی", "", "", "", "", -rr.refundAmount, "", "", "", "", ""].map(esc).join(","));
  const csv = "﻿" + [head.map(esc).join(","), ...lines, ...rl].join("\n");
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="aven-accounting-${r.from.replace(/\//g, "")}-${r.to.replace(/\//g, "")}.csv"`, "Cache-Control": "no-store" },
  });
}
