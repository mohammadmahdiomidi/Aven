/** بازگشت از درگاه: بررسی پرداخت و رفتن به صفحهٔ سفارش. */
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { markFailed, markPaid } from "@/lib/orders";
import { verifyPayment } from "@/lib/payments";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const number = url.searchParams.get("order") || "";
  const key = url.searchParams.get("key") || "";
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: and(eq(schema.orders.number, number), eq(schema.orders.accessKey, key)) });
  const site = (process.env.SITE_URL || url.origin).replace(/\/$/, "");
  if (!o) return Response.redirect(`${site}/`, 303);
  const back = `${site}/order/${o.number}?key=${o.accessKey}`;
  if (o.status !== "pending_payment" && o.status !== "failed") return Response.redirect(back, 303);
  const v = await verifyPayment(o, url.searchParams);
  if (v.ok) await markPaid(o.id, v.ref);
  else await markFailed(o.id, v.error);
  return Response.redirect(back, 303);
}
