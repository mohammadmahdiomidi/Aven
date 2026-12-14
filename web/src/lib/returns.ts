/** مرجوعی و تعویض: درخواست مشتری، بررسی و پردازش در پنل، برگشت موجودی، پیامک وضعیت. */
import "server-only";
import { returnDays, returnExpired } from "./business-days";
import { and, desc, eq, like, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { addEvent, notifyRestock } from "./orders";
import { getSetting } from "./settings";
import { sendSms } from "./sms";

export const RETURN_STATUS: Record<string, string> = {
  requested: "درخواست ثبت شد",
  approved: "تأیید شد؛ لطفاً ارسال کنید",
  received: "کالا رسید",
  refunded: "مبلغ بازپرداخت شد",
  exchanged: "تعویض ارسال شد",
  rejected: "رد شد",
};

/** زمان تحویل سفارش (از تاریخچه) — برای مهلت مرجوعی. */
export async function deliveredAt(orderId: number) {
  const db = await getDb();
  const e = await db.query.orderEvents.findFirst({
    where: and(eq(schema.orderEvents.orderId, orderId), like(schema.orderEvents.message, "وضعیت: تحویل شد%")),
    orderBy: [desc(schema.orderEvents.id)],
  });
  return e?.createdAt ?? null;
}

export async function canRequestReturn(o: { id: number; status: string }) {
  const r = await getSetting("returns");
  if (!r.enabled || o.status !== "delivered") return { ok: false, reason: "مرجوعی فقط برای سفارش‌های تحویل‌شده ممکن است." };
  const d = await deliveredAt(o.id);
  if (d && returnExpired(d, new Date(), r.days, (await getSetting("shop")).holidays)) return { ok: false, reason: `مهلت ${returnDays(r.days).toLocaleString("fa-IR")} روز کاری مرجوعی این سفارش تمام شده است.` };
  const db = await getDb();
  const open = await db.query.returnRequests.findFirst({ where: and(eq(schema.returnRequests.orderId, o.id), sql`${schema.returnRequests.status} in ('requested','approved','received')`) });
  if (open) return { ok: false, reason: "برای این سفارش یک درخواست باز دارید." };
  return { ok: true, reason: "" };
}

export async function setReturnStatus(id: number, status: string, adminId: number, opts: { refundAmount?: number; adminNote?: string } = {}) {
  const db = await getDb();
  const r = await db.query.returnRequests.findFirst({ where: eq(schema.returnRequests.id, id) });
  if (!r) throw new Error("درخواست پیدا نشد");
  const o = await db.query.orders.findFirst({ where: eq(schema.orders.id, r.orderId) });
  if (!o) throw new Error("سفارش پیدا نشد");
  const patch: Partial<typeof schema.returnRequests.$inferInsert> = { status, updatedAt: new Date() };
  if (opts.adminNote !== undefined) patch.adminNote = opts.adminNote;
  if (opts.refundAmount !== undefined) patch.refundAmount = opts.refundAmount;
  const items = await db.query.orderItems.findMany({ where: eq(schema.orderItems.orderId, o.id) });
  // رسیدن کالا: برگشت به انبار (یک بار)
  if ((status === "received" || status === "refunded" || status === "exchanged") && !r.restocked) {
    for (const l of r.items) {
      const it = items.find((i) => i.id === l.orderItemId);
      if (it?.variantId) {
        await db.update(schema.variants).set({ stock: sql`${schema.variants.stock} + ${l.qty}` }).where(eq(schema.variants.id, it.variantId));
        await notifyRestock(it.variantId);
      }
    }
    patch.restocked = true;
    await addEvent(o.id, `کالای مرجوعی به انبار برگشت`, adminId);
  }
  // تعویض: کم کردن موجودی سایز جدید
  if (status === "exchanged" && r.status !== "exchanged") {
    for (const l of r.items) {
      const it = items.find((i) => i.id === l.orderItemId);
      if (!it?.productId || !l.exchangeSize) continue;
      const cur = it.variantId ? await db.query.variants.findFirst({ where: eq(schema.variants.id, it.variantId) }) : undefined;
      const nv = await db.query.variants.findFirst({
        where: and(eq(schema.variants.productId, it.productId), eq(schema.variants.size, l.exchangeSize), cur?.colorId ? eq(schema.variants.colorId, cur.colorId) : sql`true`),
      });
      if (nv) await db.update(schema.variants).set({ stock: sql`greatest(${schema.variants.stock} - ${l.qty}, 0)` }).where(eq(schema.variants.id, nv.id));
    }
  }
  await db.update(schema.returnRequests).set(patch).where(eq(schema.returnRequests.id, id));
  await addEvent(o.id, `مرجوعی/تعویض: ${RETURN_STATUS[status]}${opts.refundAmount ? ` — بازپرداخت ${opts.refundAmount.toLocaleString("fa-IR")} تومان` : ""}`, adminId);
  const s = await getSetting("sms");
  if (s.enabled && s.returnTemplate && status !== r.status) await sendSms(o.mobile, s.returnTemplate, [o.number, RETURN_STATUS[status]]);
}
