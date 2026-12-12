/** لینک پرداخت سفارش (برای سفارش دستی اینستاگرام/تلفنی یا پرداخت ناموفق): /pay/<شماره>?key=<کلید> */
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { activeGateway, startPayment } from "@/lib/payments";

export async function GET(req: Request, { params }: { params: Promise<{ number: string }> }) {
  const url = new URL(req.url);
  const site = (process.env.SITE_URL || url.origin).replace(/\/$/, "");
  const db = await getDb();
  const o = await db.query.orders.findFirst({
    where: and(eq(schema.orders.number, decodeURIComponent((await params).number)), eq(schema.orders.accessKey, url.searchParams.get("key") || "")),
  });
  if (!o) return Response.redirect(`${site}/`, 303);
  const back = `${site}/order/${o.number}?key=${o.accessKey}`;
  if (o.status !== "pending_payment" && o.status !== "failed") return Response.redirect(back, 303);
  // موجودی کالاها و اعتبار کارت هدیه هنوز کافی است؟
  const items = await db.query.orderItems.findMany({ where: eq(schema.orderItems.orderId, o.id) });
  for (const it of items) {
    if (!it.variantId) continue;
    const v = await db.query.variants.findFirst({ where: eq(schema.variants.id, it.variantId) });
    if (!v || !v.isActive || v.stock < it.qty) return Response.redirect(`${back}&err=stock`, 303);
  }
  if (o.giftCardCode && o.giftCardAmount > 0) {
    const gc = await db.query.giftCards.findFirst({ where: eq(schema.giftCards.code, o.giftCardCode) });
    if (!gc || !gc.isActive || (gc.expiresAt && gc.expiresAt.getTime() < Date.now()) || gc.balance < o.giftCardAmount) {
      return Response.redirect(`${back}&err=giftcard`, 303);
    }
  }
  const gateway = await activeGateway();
  if (!gateway) return Response.redirect(`${back}&err=gateway`, 303);
  const s = await startPayment({ id: o.id, number: o.number, accessKey: o.accessKey, total: o.total, mobile: o.mobile, email: o.email });
  if (!s.ok) return Response.redirect(`${back}&err=gateway`, 303);
  await db.update(schema.orders).set({ gateway, paymentAuthority: s.authority, status: "pending_payment", updatedAt: new Date() }).where(eq(schema.orders.id, o.id));
  return Response.redirect(s.url, 303);
}
