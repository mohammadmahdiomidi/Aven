/** از «حساب من › سفارش‌ها»: ساخت لینک نظر برای سفارش تحویل‌شدهٔ خود مشتری. */
import { eq } from "drizzle-orm";
import { getCustomer, randomKey } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";

export async function GET(req: Request, { params }: { params: Promise<{ number: string }> }) {
  const site = (process.env.SITE_URL || new URL(req.url).origin).replace(/\/$/, "");
  const c = await getCustomer();
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: eq(schema.orders.number, decodeURIComponent((await params).number)) });
  if (!c || !o || o.customerId !== c.id || o.status !== "delivered") return Response.redirect(`${site}/account/orders`, 303);
  let token = o.reviewToken;
  if (!token) {
    token = randomKey(8);
    await db.update(schema.orders).set({ reviewToken: token }).where(eq(schema.orders.id, o.id));
  }
  return Response.redirect(`${site}/review/${token}`, 303);
}
