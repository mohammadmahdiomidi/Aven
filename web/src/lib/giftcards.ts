/**
 * کارت هدیه: صدور (پس از پرداخت سفارش خرید کارت یا دستی در پنل)، کسر هنگام پرداخت سفارش، برگشت با لغو.
 * کد: AVEN-XXXX-XXXX (بدون حروف/ارقام شبیه هم).
 */
import "server-only";
import crypto from "node:crypto";
import { and, eq, gte, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { getSetting } from "./settings";
import { sendSms } from "./sms";

const ALPHA = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
function randomCode() {
  const b = crypto.randomBytes(8);
  const s = Array.from(b, (x) => ALPHA[x % ALPHA.length]).join("");
  return `AVEN-${s.slice(0, 4)}-${s.slice(4)}`;
}

export async function issueGiftCard(o: { amount: number; recipientName: string; recipientMobile: string; message: string; orderId: number | null; senderName: string; sendSms: boolean }) {
  const db = await getDb();
  const gc = await getSetting("giftCard");
  let code = randomCode();
  while (await db.query.giftCards.findFirst({ where: eq(schema.giftCards.code, code) })) code = randomCode();
  const expiresAt = gc.validMonths > 0 ? new Date(Date.now() + gc.validMonths * 30.44 * 86400000) : null;
  const [card] = await db
    .insert(schema.giftCards)
    .values({ code, initialAmount: o.amount, balance: o.amount, orderId: o.orderId, recipientName: o.recipientName, recipientMobile: o.recipientMobile, message: o.message, expiresAt })
    .returning();
  let sms = "";
  if (o.sendSms && o.recipientMobile) {
    const s = await getSetting("sms");
    if (s.giftTemplate) {
      const r = await sendSms(o.recipientMobile, s.giftTemplate, [o.senderName || "یک دوست", o.amount.toLocaleString("fa-IR"), code]);
      sms = r.ok ? "پیامک کارت برای گیرنده ارسال شد" : `پیامک کارت ارسال نشد: ${r.detail}`;
    } else sms = "الگوی پیامک کارت هدیه تنظیم نشده؛ کد را دستی برای گیرنده بفرستید";
  }
  return { card, sms };
}

/** کسر مبلغ کارت هنگام پرداخت موفق. اگر موجودی کافی نبود، هرچه مانده کم می‌شود. */
export async function chargeGiftCard(orderId: number, code: string, amount: number) {
  if (!code || amount <= 0) return { ok: true, charged: 0 };
  const db = await getDb();
  const g = await db.query.giftCards.findFirst({ where: eq(schema.giftCards.code, code) });
  if (!g) return { ok: false, charged: 0 };
  const r = await db
    .update(schema.giftCards)
    .set({ balance: sql`${schema.giftCards.balance} - ${amount}` })
    .where(and(eq(schema.giftCards.id, g.id), gte(schema.giftCards.balance, amount)))
    .returning({ id: schema.giftCards.id });
  let charged = amount;
  if (!r.length) {
    const cur = await db.query.giftCards.findFirst({ where: eq(schema.giftCards.id, g.id) });
    charged = Math.max(0, cur?.balance ?? 0);
    await db.update(schema.giftCards).set({ balance: 0 }).where(eq(schema.giftCards.id, g.id));
  }
  await db.insert(schema.giftCardUses).values({ giftCardId: g.id, orderId, amount: charged });
  return { ok: charged === amount, charged };
}

/** برگرداندن مبلغ به کارت (لغو یا بازپرداخت سفارش). */
export async function refundGiftCard(orderId: number) {
  const db = await getDb();
  const uses = await db.query.giftCardUses.findMany({ where: eq(schema.giftCardUses.orderId, orderId) });
  const net = new Map<number, number>();
  uses.forEach((u) => net.set(u.giftCardId, (net.get(u.giftCardId) ?? 0) + u.amount));
  let back = 0;
  for (const [id, amt] of net) {
    if (amt <= 0) continue;
    await db.update(schema.giftCards).set({ balance: sql`${schema.giftCards.balance} + ${amt}` }).where(eq(schema.giftCards.id, id));
    await db.insert(schema.giftCardUses).values({ giftCardId: id, orderId, amount: -amt });
    back += amt;
  }
  return back;
}
