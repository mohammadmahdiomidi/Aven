/**
 * ایمیل با SMTP (تنظیمات › ایمیل): رسید و فاکتور پس از پرداخت موفق.
 * هر سرویس SMTP کار می‌کند؛ برای نرفتن به اسپم، سرویسی که ایمیل را با دامنهٔ aven-collection.com امضا (DKIM) کند بهتر است.
 * هر ارسال در email_log ثبت می‌شود (تنظیمات › ایمیل › گزارش).
 */
import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { getDb, schema } from "./db";
import { getSetting } from "./settings";

let cached: { key: string; t: Transporter } | null = null;

export async function sendMail(o: { to: string; subject: string; html: string; text: string; orderId?: number | null }) {
  const s = await getSetting("email");
  let res: { ok: boolean; detail: string };
  if (!s.enabled || !s.host || !s.user || !s.pass) res = { ok: false, detail: "ایمیل تنظیم یا روشن نشده است" };
  else {
    try {
      const key = `${s.host}|${s.port}|${s.secure}|${s.user}|${s.pass}`;
      if (cached?.key !== key) {
        cached = {
          key,
          t: nodemailer.createTransport({ host: s.host, port: s.port, secure: s.secure, auth: { user: s.user, pass: s.pass }, connectionTimeout: 20000, greetingTimeout: 20000, socketTimeout: 30000 }),
        };
      }
      const info = await cached.t.sendMail({
        from: { name: s.fromName, address: s.fromEmail || s.user },
        to: o.to,
        bcc: s.bcc || undefined,
        replyTo: s.fromEmail || undefined,
        subject: o.subject,
        html: o.html,
        text: o.text,
        headers: { "X-Entity-Ref-ID": `aven-${o.orderId ?? Date.now()}` },
      });
      res = { ok: true, detail: String(info.messageId || "sent") };
    } catch (e) {
      cached = null;
      res = { ok: false, detail: e instanceof Error ? e.message : "خطای ارسال" };
    }
  }
  try {
    const db = await getDb();
    await db.insert(schema.emailLog).values({ to: o.to, subject: o.subject.slice(0, 200), ok: res.ok, detail: res.detail.slice(0, 300), orderId: o.orderId ?? null });
  } catch {}
  return res;
}
