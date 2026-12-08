import { clientInfo, rateLimited } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { isEmail, normalizeMobile } from "@/lib/format";
import { body, forbidden, json, sameOrigin } from "@/lib/http";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbidden();
  const { ip } = await clientInfo();
  if (await rateLimited(`nl:${ip}`, 10, 3600)) return json({ ok: false, message: "تعداد درخواست‌ها زیاد است؛ کمی بعد تلاش کنید." }, 429);
  const { contact = "" } = await body<{ contact: string }>(req);
  const value = isEmail(contact) ? contact.trim().toLowerCase() : normalizeMobile(contact);
  if (!value) return json({ ok: false, message: "لطفاً یک ایمیل یا شمارهٔ موبایل درست وارد کنید." }, 400);
  const db = await getDb();
  await db.insert(schema.subscribers).values({ contact: value }).onConflictDoNothing();
  const code = (await (await import("@/lib/settings")).getSetting("marketing")).newsletterCoupon.trim();
  return json({ ok: true, message: code ? `ممنون؛ به فهرست Aven اضافه شدید. کد هدیهٔ شما: ${code}` : "ممنون؛ به فهرست Aven اضافه شدید.", code });
}
