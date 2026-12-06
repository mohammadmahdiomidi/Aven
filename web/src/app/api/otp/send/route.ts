/** ارسال کد ورود: کد ۶ رقمی، ۲ دقیقه اعتبار، ۶۰ ثانیه فاصله، سقف ساعتی برای هر شماره و هر IP. */
import crypto from "node:crypto";
import { clientInfo, hashCode, rateLimited } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { normalizeMobile } from "@/lib/format";
import { body, forbidden, json, sameOrigin } from "@/lib/http";
import { getSetting } from "@/lib/settings";
import { sendSms } from "@/lib/sms";
import { eq } from "drizzle-orm";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbidden();
  const mobile = normalizeMobile((await body<{ mobile: string }>(req)).mobile || "");
  if (!mobile) return json({ ok: false, message: "شمارهٔ موبایل را درست وارد کنید؛ مثل ۰۹۱۲۱۲۳۴۵۶۷." }, 400);
  const sms = await getSetting("sms");
  if (!sms.enabled || !sms.otpTemplate) return json({ ok: false, message: "ورود با موبایل هنوز فعال نشده است." }, 503);
  const db = await getDb();
  const prev = await db.query.otpCodes.findFirst({ where: eq(schema.otpCodes.mobile, mobile) });
  if (prev && Date.now() - prev.sentAt.getTime() < 60_000) {
    return json({ ok: false, message: `${Math.ceil((60_000 - (Date.now() - prev.sentAt.getTime())) / 1000).toLocaleString("fa-IR")} ثانیهٔ دیگر دوباره تلاش کنید.` }, 429);
  }
  const { ip } = await clientInfo();
  if ((await rateLimited(`otp:m:${mobile}`, 5, 3600)) || (await rateLimited(`otp:ip:${ip}`, 15, 3600))) {
    return json({ ok: false, message: "تعداد درخواست‌ها زیاد است؛ کمی بعد تلاش کنید." }, 429);
  }
  const code = String(crypto.randomInt(100000, 1000000));
  const r = await sendSms(mobile, sms.otpTemplate, [code]);
  if (!r.ok) return json({ ok: false, message: "ارسال پیامک ممکن نشد؛ کمی بعد تلاش کنید." }, 502);
  const row = { mobile, codeHash: hashCode(code, mobile), tries: 0, sentAt: new Date(), expiresAt: new Date(Date.now() + 120_000) };
  await db.insert(schema.otpCodes).values(row).onConflictDoUpdate({ target: schema.otpCodes.mobile, set: row });
  return json({ ok: true, message: `کد به ${mobile.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[+d])} پیامک شد.` });
}
