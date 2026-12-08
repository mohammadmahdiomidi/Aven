/** بازگشت از درگاه: بررسی پرداخت و رفتن به صفحهٔ سفارش. */
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { markFailed, markPaid } from "@/lib/orders";
import { verifyPayment } from "@/lib/payments";

export async function GET(req: Request) {
  return handle(req, new URL(req.url).searchParams);
}

/** دیجی‌پی نتیجه را با POST (فرم یا JSON) می‌فرستد؛ فیلدها کنار پارامترهای نشانی قرار می‌گیرند. */
export async function POST(req: Request) {
  const params = new URLSearchParams(new URL(req.url).searchParams);
  try {
    const type = req.headers.get("content-type") || "";
    if (type.includes("json")) {
      const j = (await req.json()) as Record<string, unknown>;
      for (const [k, v] of Object.entries(j || {})) if (v !== null && typeof v !== "object" && !params.has(k)) params.set(k, String(v));
    } else {
      const f = await req.formData();
      for (const [k, v] of f.entries()) if (typeof v === "string" && !params.has(k)) params.set(k, v);
    }
  } catch {
    /* بدنهٔ خالی (انصراف) */
  }
  return handle(req, params);
}

async function handle(req: Request, params: URLSearchParams) {
  const url = new URL(req.url);
  const number = params.get("order") || "";
  const key = params.get("key") || "";
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: and(eq(schema.orders.number, number), eq(schema.orders.accessKey, key)) });
  const site = (process.env.SITE_URL || url.origin).replace(/\/$/, "");
  if (!o) return Response.redirect(`${site}/`, 303);
  const back = `${site}/order/${o.number}?key=${o.accessKey}`;
  if (o.status !== "pending_payment" && o.status !== "failed") return Response.redirect(back, 303);
  const v = await verifyPayment(o, params);
  if (v.ok && v.authority) await db.update(schema.orders).set({ paymentAuthority: v.authority }).where(eq(schema.orders.id, o.id));
  if (v.ok) await markPaid(o.id, v.ref);
  else await markFailed(o.id, v.error);
  return Response.redirect(back, 303);
}
