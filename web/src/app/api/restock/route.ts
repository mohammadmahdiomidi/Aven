/** «موجود شد، خبرم کن»: ثبت موبایل برای یک تنوع ناموجود. */
import { eq } from "drizzle-orm";
import { clientInfo, rateLimited } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { normalizeMobile } from "@/lib/format";
import { body, forbidden, json, sameOrigin } from "@/lib/http";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbidden();
  const { ip } = await clientInfo();
  if (await rateLimited(`rs:${ip}`, 20, 3600)) return json({ ok: false, message: "تعداد درخواست‌ها زیاد است؛ کمی بعد تلاش کنید." }, 429);
  const b = await body<{ variantId: number; mobile: string }>(req);
  const mobile = normalizeMobile(b.mobile || "");
  if (!mobile) return json({ ok: false, message: "شمارهٔ موبایل را درست وارد کنید." }, 400);
  const db = await getDb();
  const v = await db.query.variants.findFirst({ where: eq(schema.variants.id, Number(b.variantId)) });
  if (!v) return json({ ok: false, message: "محصول نامعتبر است." }, 400);
  const r = await db.insert(schema.restockRequests).values({ variantId: v.id, mobile }).onConflictDoNothing().returning();
  return json({ ok: true, message: r.length ? "ثبت شد. به‌محض موجود شدن پیامک می‌گیرید." : "این شماره از قبل ثبت شده است؛ خبرتان می‌کنیم." });
}
