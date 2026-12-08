/**
 * درگاه پرداخت (پنل > تنظیمات > پرداخت).
 * - زرین‌پال v4: https://www.zarinpal.com/docs/paymentGateway/  (مبلغ به ریال ارسال می‌شود)
 * - زیبال: https://help.zibal.ir/IPG/API/  (مبلغ به ریال؛ مرچنت «zibal» = حالت آزمایشی خود زیبال)
 * - دیجی‌پی UPG: https://www.mydigipay.com/developers/docs/upg/  (مبلغ ریال؛ نقدی، کیف پول، اعتباری و اقساطی BNPL)
 *   ورود OAuth → تیکت → بازگشت POST → Verify (حداکثر ۳ دقیقه) → برای اعتباری/اقساطی پس از تحویل: deliver
 * - test: درگاه آزمایشی داخلی برای تست کامل خرید پیش از گرفتن درگاه واقعی (فقط مدیر فعال می‌کند).
 * مبلغ‌ها در سایت به تومان‌اند؛ اینجا ×۱۰ می‌شوند.
 */
import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import { getSetting } from "./settings";

export type PayOrder = { id: number; number: string; accessKey: string; total: number; mobile: string; email: string };
export type StartResult = { ok: true; url: string; authority: string } | { ok: false; error: string };
export type VerifyResult = { ok: true; ref: string; authority?: string } | { ok: false; error: string };

const site = () => (process.env.SITE_URL || "http://localhost:3100").replace(/\/$/, "");

export function callbackUrl(o: PayOrder) {
  return `${site()}/checkout/callback?order=${encodeURIComponent(o.number)}&key=${o.accessKey}`;
}

export async function activeGateway() {
  const p = await getSetting("payment");
  if (p.gateway === "zarinpal" && p.zarinpalMerchant) return "zarinpal";
  if (p.gateway === "zibal" && p.zibalMerchant) return "zibal";
  if (p.gateway === "digipay" && p.digipayUsername && p.digipayPassword && p.digipayClientId && p.digipayClientSecret) return "digipay";
  if (p.gateway === "test") return "test";
  return "";
}

/* ---------------- دیجی‌پی ---------------- */
const DP = (process.env.DIGIPAY_API || "https://api.mydigipay.com/digipay/api").replace(/\/$/, ""); // متغیر محیطی فقط برای آزمون
const DP_VERSION = "2022-02-02";
type DpCache = { key: string; token: string; exp: number };
const dpCache = globalThis as unknown as { __avenDigipay?: DpCache };

async function digipayToken(force = false): Promise<string> {
  const p = await getSetting("payment");
  const key = `${p.digipayClientId}:${p.digipayUsername}`;
  const c = dpCache.__avenDigipay;
  if (!force && c && c.key === key && c.exp > Date.now()) return c.token;
  const basic = Buffer.from(`${p.digipayClientId}:${p.digipayClientSecret}`).toString("base64");
  const res = await fetch(`${DP}/oauth/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ username: p.digipayUsername, password: p.digipayPassword, grant_type: "password" }),
    signal: AbortSignal.timeout(20000),
  });
  if (res.status === 401) throw new Error("دیجی‌پی: نام کاربری، رمز یا client id/secret درست نیست");
  const j = await res.json().catch(() => ({}));
  if (!j?.access_token) throw new Error(`دیجی‌پی: ورود ناموفق (${res.status})`);
  dpCache.__avenDigipay = { key, token: j.access_token, exp: Date.now() + Math.max(60, Number(j.expires_in || 3600) - 120) * 1000 };
  return j.access_token;
}

/** فراخوانی API دیجی‌پی با توکن؛ اگر توکن منقضی شده بود (401) یک بار دوباره وارد می‌شود. */
async function digipayCall(path: string, body: unknown, extra: Record<string, string> = {}) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await digipayToken(attempt > 0);
    const res = await fetch(`${DP}${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8", ...extra },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(25000),
    });
    if (res.status === 401 && attempt === 0) continue;
    const j = await res.json().catch(() => ({}));
    return { status: res.status, j };
  }
  return { status: 401, j: {} as Record<string, unknown> };
}

const dpMessage = (j: { result?: { message?: string; status?: number } } | undefined, status: number) =>
  j?.result?.message ? `${j.result.message} (${j.result.status})` : String(status);

function mobile09(m: string) {
  const d = m.replace(/[۰-۹]/g, (c) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c))).replace(/\D/g, "");
  if (d.startsWith("98") && d.length === 12) return `0${d.slice(2)}`;
  if (d.startsWith("9") && d.length === 10) return `0${d}`;
  return d;
}

async function digipayStart(o: PayOrder): Promise<StartResult> {
  const db = await getDb();
  const items = await db.query.orderItems.findMany({ where: eq(schema.orderItems.orderId, o.id) });
  // providerId یکتا برای هر تلاش پرداخت (پرداخت دوباره پس از لغو، تیکت تازه می‌خواهد)
  const providerId = `${o.number}-${Date.now().toString(36)}`.slice(0, 100);
  const { status, j } = await digipayCall(
    "/tickets/business?type=11",
    {
      amount: o.total * 10,
      cellNumber: mobile09(o.mobile),
      providerId,
      callbackUrl: callbackUrl(o),
      basketDetailsDto: {
        basketId: o.number.slice(0, 30),
        items: items.map((it) => ({ productCode: String(it.variantId ?? it.id), brand: "Aven", productType: 1, count: it.qty })),
      },
    },
    { Agent: "WEB", "Digipay-Version": DP_VERSION },
  );
  const r = j as { ticket?: string; redirectUrl?: string; result?: { status?: number; message?: string } };
  if (r?.redirectUrl && r?.result?.status === 0) return { ok: true, authority: providerId, url: r.redirectUrl };
  return { ok: false, error: `دیجی‌پی: ${dpMessage(r, status)}` };
}

/** نتیجهٔ بازگشت دیجی‌پی را بررسی و Verify می‌کند. authority = providerId|type|trackingCode برای ثبت تحویل. */
async function digipayVerify(o: PayOrder & { paymentAuthority: string }, params: URLSearchParams): Promise<VerifyResult> {
  const providerId = o.paymentAuthority.split("|")[0];
  const trackingCode = params.get("trackingCode") || "";
  const type = params.get("type") || "";
  if (!trackingCode || !type || params.get("result") === "FAILURE") return { ok: false, error: "پرداخت انجام نشد یا لغو شد." };
  if (params.get("providerId") !== providerId) return { ok: false, error: "شناسهٔ پرداخت با سفارش نمی‌خواند." };
  if (params.get("amount") && Number(params.get("amount")) !== o.total * 10) return { ok: false, error: "مبلغ پرداخت با سفارش نمی‌خواند." };
  if (!/^\d+$/.test(type)) return { ok: false, error: "نوع پرداخت نامعتبر" };
  const { status, j } = await digipayCall(`/purchases/verify?type=${type}`, { trackingCode, providerId });
  const r = j as { amount?: number; providerId?: string; trackingCode?: string; result?: { status?: number; message?: string } };
  if (status === 200 && r?.result?.status === 0 && Number(r.amount) === o.total * 10 && r.providerId === providerId) {
    return { ok: true, ref: trackingCode, authority: `${providerId}|${type}|${trackingCode}` };
  }
  return { ok: false, error: `تأیید پرداخت دیجی‌پی ناموفق بود (${dpMessage(r, status)})` };
}

/** نوع‌هایی که پس از تحویل کالا باید «تحویل» در دیجی‌پی ثبت شود: ۵ اعتباری، ۱۳ اقساطی. */
const DP_NEEDS_DELIVERY = new Set(["5", "13"]);

/**
 * ثبت تحویل سفارش در دیجی‌پی (برای خریدهای اعتباری/اقساطی الزامی است تا تسویه انجام شود).
 * تکرار آن بی‌خطر است. پس از موفقیت، «|D» به authority اضافه می‌شود.
 */
export async function digipayDeliver(orderId: number): Promise<string> {
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: eq(schema.orders.id, orderId) });
  if (!o || o.gateway !== "digipay") return "";
  const [providerId, type, trackingCode, done] = o.paymentAuthority.split("|");
  if (!providerId || !type || !trackingCode || done === "D" || !DP_NEEDS_DELIVERY.has(type)) return "";
  const items = await db.query.orderItems.findMany({ where: eq(schema.orderItems.orderId, orderId) });
  try {
    const { status, j } = await digipayCall(`/purchases/deliver?type=${type}`, {
      deliveryDate: Date.now(),
      invoiceNumber: o.number,
      trackingCode,
      products: items.map((it) => [it.name, it.size, it.color].filter(Boolean).join(" ")),
    });
    const r = j as { result?: { status?: number; message?: string } };
    if (status === 200 && r?.result?.status === 0) {
      await db.update(schema.orders).set({ paymentAuthority: `${providerId}|${type}|${trackingCode}|D` }).where(eq(schema.orders.id, orderId));
      return "تحویل در دیجی‌پی ثبت شد";
    }
    return `ثبت تحویل در دیجی‌پی ناموفق بود (${dpMessage(r, status)}) — فردا خودکار دوباره تلاش می‌شود`;
  } catch (e) {
    return `ثبت تحویل در دیجی‌پی ناموفق بود (${e instanceof Error ? e.message : "خطای ارتباط"}) — فردا خودکار دوباره تلاش می‌شود`;
  }
}

export async function startPayment(o: PayOrder): Promise<StartResult> {
  const p = await getSetting("payment");
  const gw = await activeGateway();
  const rial = o.total * 10;
  try {
    if (gw === "zarinpal") {
      const host = p.sandbox ? "https://sandbox.zarinpal.com" : "https://payment.zarinpal.com";
      const res = await fetch(`${host}/pg/v4/payment/request.json`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          merchant_id: p.zarinpalMerchant,
          amount: rial,
          callback_url: callbackUrl(o),
          description: `سفارش ${o.number} — Aven Collection`,
          metadata: { mobile: o.mobile, email: o.email || undefined, order_id: o.number },
        }),
        signal: AbortSignal.timeout(20000),
      });
      const j = await res.json().catch(() => ({}));
      const auth = j?.data?.authority;
      if (j?.data?.code === 100 && auth) return { ok: true, authority: auth, url: `${host}/pg/StartPay/${auth}` };
      return { ok: false, error: `زرین‌پال: ${j?.errors?.message ?? j?.errors?.code ?? res.status}` };
    }
    if (gw === "zibal") {
      const res = await fetch("https://gateway.zibal.ir/v1/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ merchant: p.zibalMerchant, amount: rial, callbackUrl: callbackUrl(o), orderId: o.number, mobile: o.mobile, description: `سفارش ${o.number}` }),
        signal: AbortSignal.timeout(20000),
      });
      const j = await res.json().catch(() => ({}));
      if (j?.result === 100 && j?.trackId) return { ok: true, authority: String(j.trackId), url: `https://gateway.zibal.ir/start/${j.trackId}` };
      return { ok: false, error: `زیبال: ${j?.message ?? j?.result ?? res.status}` };
    }
    if (gw === "digipay") return await digipayStart(o);
    if (gw === "test") {
      return { ok: true, authority: `TEST-${o.number}`, url: `${site()}/checkout/test-gateway?order=${encodeURIComponent(o.number)}&key=${o.accessKey}` };
    }
    return { ok: false, error: "درگاه پرداخت هنوز فعال نشده است." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? `ارتباط با درگاه ممکن نشد (${e.message})` : "ارتباط با درگاه ممکن نشد" };
  }
}

/** بررسی پرداخت پس از بازگشت از درگاه. params = پارامترهای نشانی بازگشت. */
export async function verifyPayment(o: PayOrder & { gateway: string; paymentAuthority: string }, params: URLSearchParams): Promise<VerifyResult> {
  const p = await getSetting("payment");
  const rial = o.total * 10;
  try {
    if (o.gateway === "zarinpal") {
      const authority = params.get("Authority") || "";
      if (params.get("Status") !== "OK" || authority !== o.paymentAuthority) return { ok: false, error: "پرداخت انجام نشد یا لغو شد." };
      const host = p.sandbox ? "https://sandbox.zarinpal.com" : "https://payment.zarinpal.com";
      const res = await fetch(`${host}/pg/v4/payment/verify.json`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ merchant_id: p.zarinpalMerchant, amount: rial, authority }),
        signal: AbortSignal.timeout(20000),
      });
      const j = await res.json().catch(() => ({}));
      if (j?.data?.code === 100 || j?.data?.code === 101) return { ok: true, ref: String(j.data.ref_id) };
      return { ok: false, error: `تأیید پرداخت ناموفق بود (${j?.errors?.code ?? res.status})` };
    }
    if (o.gateway === "zibal") {
      const trackId = params.get("trackId") || "";
      if (params.get("success") !== "1" || trackId !== o.paymentAuthority) return { ok: false, error: "پرداخت انجام نشد یا لغو شد." };
      const res = await fetch("https://gateway.zibal.ir/v1/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ merchant: p.zibalMerchant, trackId: Number(trackId) }),
        signal: AbortSignal.timeout(20000),
      });
      const j = await res.json().catch(() => ({}));
      if ((j?.result === 100 || j?.result === 201) && Number(j?.amount) === rial) return { ok: true, ref: String(j.refNumber ?? trackId) };
      return { ok: false, error: `تأیید پرداخت ناموفق بود (${j?.result ?? res.status})` };
    }
    if (o.gateway === "digipay") return await digipayVerify(o, params);
    if (o.gateway === "test") {
      if (p.gateway !== "test") return { ok: false, error: "درگاه آزمایشی خاموش است." };
      return params.get("result") === "ok" ? { ok: true, ref: `TEST-${Date.now()}` } : { ok: false, error: "پرداخت آزمایشی لغو شد." };
    }
    return { ok: false, error: "درگاه نامعتبر" };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "خطای ارتباط" };
  }
}
