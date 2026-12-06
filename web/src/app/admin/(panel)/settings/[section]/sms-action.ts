"use server";
import { adminFor } from "@/lib/admin";
import { normalizeMobile } from "@/lib/format";
import { getSetting } from "@/lib/settings";
import { sendSms } from "@/lib/sms";

export async function testSms(m: string) {
  await adminFor("secure");
  const mobile = normalizeMobile(m);
  if (!mobile) return "شمارهٔ موبایل درست نیست.";
  const s = await getSetting("sms");
  const r = await sendSms(mobile, s.otpTemplate, ["123456"]);
  return r.ok ? `ارسال شد (کد آزمایشی ۱۲۳۴۵۶).` : `ارسال نشد: ${r.detail}`;
}
