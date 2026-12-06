/** بررسی کد ورود؛ ساخت حساب برای شمارهٔ جدید؛ ادغام علاقه‌مندی‌های مهمان. */
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { createSession, hashCode } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { normalizeMobile, toLatinDigits } from "@/lib/format";
import { body, forbidden, json, sameOrigin } from "@/lib/http";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbidden();
  const b = await body<{ mobile: string; code: string }>(req);
  const mobile = normalizeMobile(b.mobile || "");
  const code = toLatinDigits(String(b.code || "")).replace(/\D/g, "");
  const db = await getDb();
  const row = mobile ? await db.query.otpCodes.findFirst({ where: eq(schema.otpCodes.mobile, mobile) }) : undefined;
  if (!row || row.expiresAt.getTime() < Date.now()) return json({ ok: false, message: "کد منقضی شده؛ دوباره درخواست دهید." }, 400);
  const good = crypto.timingSafeEqual(Buffer.from(row.codeHash), Buffer.from(hashCode(code, mobile)));
  if (!good) {
    if (row.tries + 1 >= 5) {
      await db.delete(schema.otpCodes).where(eq(schema.otpCodes.mobile, mobile));
      return json({ ok: false, message: "کد چند بار اشتباه وارد شد؛ دوباره درخواست دهید." }, 400);
    }
    await db.update(schema.otpCodes).set({ tries: row.tries + 1 }).where(eq(schema.otpCodes.mobile, mobile));
    return json({ ok: false, message: "کد درست نیست." }, 400);
  }
  await db.delete(schema.otpCodes).where(eq(schema.otpCodes.mobile, mobile));
  let c = await db.query.customers.findFirst({ where: eq(schema.customers.mobile, mobile) });
  if (!c) [c] = await db.insert(schema.customers).values({ mobile }).returning();
  const jar = await cookies();
  const guestWish = (jar.get("aven_w")?.value || "").split(",").map(Number).filter((n) => n > 0);
  const wishlist = [...new Set([...c.wishlist, ...guestWish])].slice(-100);
  await db.update(schema.customers).set({ lastLoginAt: new Date(), wishlist }).where(eq(schema.customers.id, c.id));
  jar.delete("aven_w");
  await createSession("customer", c.id);
  return json({ ok: true });
}
