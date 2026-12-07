"use server";
import { desc, inArray } from "drizzle-orm";
import { adminFor } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { isEmail } from "@/lib/format";
import { sendMail } from "@/lib/mail";
import { receiptEmail } from "@/lib/receipt";

export async function testEmail(to: string) {
  await adminFor("secure");
  if (!isEmail(to)) return "نشانی ایمیل درست نیست.";
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: inArray(schema.orders.status, ["paid", "processing", "shipped", "delivered"]), orderBy: [desc(schema.orders.id)] });
  const m = o
    ? { ...(await receiptEmail(o.id)), to, subject: `[آزمایشی] ${(await receiptEmail(o.id)).subject}` }
    : { to, subject: "آزمایش ایمیل Aven Collection", html: "<p dir='rtl'>ایمیل سایت درست کار می‌کند.</p>", text: "ایمیل سایت درست کار می‌کند.", orderId: null };
  const r = await sendMail(m);
  return r.ok ? `ارسال شد${o ? ` (نمونهٔ سفارش ${o.number})` : ""}؛ صندوق ورودی و هرزنامه را ببینید.` : `ارسال نشد: ${r.detail}`;
}
