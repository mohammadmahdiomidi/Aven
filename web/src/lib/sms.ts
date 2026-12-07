/**
 * ارسال پیامک با الگو (پنل > تنظیمات > پیامک).
 * - ملی پیامک: SendSMS/BaseServiceNumber؛ متغیرها به ترتیب {0}، {1}، ... ؛ موفقیت = recId بیش از ۱۵ رقم.
 *   https://www.melipayamak.com/api/sendbybasenumber2/
 * - کاوه‌نگار: verify/lookup؛ token، token2، token10 (فاصله مجاز در token10/token20).
 * - SMS.ir: send/verify؛ پارامترهای نام‌دار.
 * - log: فقط برای توسعه (چاپ در لاگ سرور).
 * هر ارسال در جدول sms_log ثبت می‌شود (پنل > پیامک > گزارش).
 */
import "server-only";
import { getDb, schema } from "./db";
import { getSetting } from "./settings";
import { toLatinDigits } from "./format";

const MP_ERRORS: Record<string, string> = {
  "-110": "به‌جای رمز، کلید API پنل را وارد کنید",
  "-109": "IP سرور را در پنل ملی پیامک به «IP مجاز» اضافه کنید",
  "-108": "IP به‌خاطر تلاش‌های ناموفق مسدود شده",
  "-10": "متغیرها نباید لینک داشته باشند",
  "-5": "متن با متغیرهای الگو نمی‌خواند",
  "-4": "کد الگو نادرست یا تأییدنشده است",
  "-3": "خط ارسال تعریف نشده",
  "-1": "دسترسی وب‌سرویس غیرفعال است",
  "0": "نام کاربری یا کلید API نادرست است",
  "2": "اعتبار کافی نیست",
  "11": "ارسال نشد",
  "18": "شمارهٔ گیرنده نامعتبر است",
  "19": "از محدودیت ساعتی گذشته‌اید",
  "35": "شمارهٔ گیرنده در فهرست سیاه مخابرات است",
};

export function parseMelipayamak(body: string): { ok: boolean; detail: string } {
  let value = body.trim().replace(/^"|"$/g, "");
  try {
    const j = JSON.parse(body);
    if (j && typeof j === "object") value = String(j.Value ?? "");
    else value = String(j);
  } catch {
    /* پاسخ متنی */
  }
  if (/^\d{16,}$/.test(value)) return { ok: true, detail: value };
  return { ok: false, detail: `${value}: ${MP_ERRORS[value] ?? "پاسخ نامشخص"}` };
}

/** values به ترتیب متغیرهای الگو: [مقدار {0}, مقدار {1}, ...] */
export async function sendSms(mobile: string, template: string, values: string[]): Promise<{ ok: boolean; detail: string }> {
  const s = await getSetting("sms");
  let result: { ok: boolean; detail: string };
  try {
    if (!s.enabled && s.provider !== "log") result = { ok: false, detail: "پیامک خاموش است" };
    else if (!template) result = { ok: false, detail: "الگو تنظیم نشده" };
    else if (s.provider === "melipayamak") {
      const res = await fetch("https://rest.payamak-panel.com/api/SendSMS/BaseServiceNumber", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          username: toLatinDigits(s.username).trim(),
          password: toLatinDigits(s.apiKey).trim(),
          text: values.map((v) => v.replace(/;/g, ",")).join(";"),
          to: mobile,
          bodyId: template,
        }),
        signal: AbortSignal.timeout(30000),
      });
      result = parseMelipayamak(await res.text());
    } else if (s.provider === "kavenegar") {
      const keys = ["token", "token2", "token3"];
      const q = new URLSearchParams({ receptor: mobile, template });
      values.forEach((v, i) => q.set(/\s/.test(v) ? (i === 0 ? "token10" : "token20") : keys[i] ?? `token${i + 1}`, v));
      const res = await fetch(`https://api.kavenegar.com/v1/${encodeURIComponent(s.apiKey)}/verify/lookup.json?${q}`, { signal: AbortSignal.timeout(30000) });
      const j = await res.json().catch(() => ({}));
      result = j?.return?.status === 200 ? { ok: true, detail: "ok" } : { ok: false, detail: `Kavenegar: ${j?.return?.message ?? res.status}` };
    } else if (s.provider === "smsir") {
      const names = ["CODE", "VALUE2", "VALUE3"];
      const res = await fetch("https://api.sms.ir/v1/send/verify", {
        method: "POST",
        headers: { "X-API-KEY": s.apiKey, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ mobile, templateId: Number(template), parameters: values.map((v, i) => ({ name: names[i], value: v })) }),
        signal: AbortSignal.timeout(30000),
      });
      const j = await res.json().catch(() => ({}));
      result = j?.status === 1 ? { ok: true, detail: "ok" } : { ok: false, detail: `SMS.ir: ${j?.message ?? res.status}` };
    } else {
      console.log(`[aven sms] to=${mobile} template=${template} values=${JSON.stringify(values)}`);
      result = { ok: true, detail: "log" };
    }
  } catch (e) {
    result = { ok: false, detail: e instanceof Error ? e.message : "خطای شبکه" };
  }
  try {
    const db = await getDb();
    await db.insert(schema.smsLog).values({ mobile, template, ok: result.ok, detail: result.detail.slice(0, 300) });
  } catch {
    /* گزارش اختیاری است */
  }
  return result;
}
