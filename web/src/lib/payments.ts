/**
 * درگاه پرداخت (پنل > تنظیمات > پرداخت).
 * - زرین‌پال v4: https://www.zarinpal.com/docs/paymentGateway/  (مبلغ به ریال ارسال می‌شود)
 * - زیبال: https://help.zibal.ir/IPG/API/  (مبلغ به ریال؛ مرچنت «zibal» = حالت آزمایشی خود زیبال)
 * - test: درگاه آزمایشی داخلی برای تست کامل خرید پیش از گرفتن درگاه واقعی (فقط مدیر فعال می‌کند).
 * مبلغ‌ها در سایت به تومان‌اند؛ اینجا ×۱۰ می‌شوند.
 */
import "server-only";
import { getSetting } from "./settings";

export type PayOrder = { id: number; number: string; accessKey: string; total: number; mobile: string; email: string };
export type StartResult = { ok: true; url: string; authority: string } | { ok: false; error: string };
export type VerifyResult = { ok: true; ref: string } | { ok: false; error: string };

const site = () => (process.env.SITE_URL || "http://localhost:3100").replace(/\/$/, "");

export function callbackUrl(o: PayOrder) {
  return `${site()}/checkout/callback?order=${encodeURIComponent(o.number)}&key=${o.accessKey}`;
}

export async function activeGateway() {
  const p = await getSetting("payment");
  if (p.gateway === "zarinpal" && p.zarinpalMerchant) return "zarinpal";
  if (p.gateway === "zibal" && p.zibalMerchant) return "zibal";
  if (p.gateway === "test") return "test";
  return "";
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
    if (o.gateway === "test") {
      if (p.gateway !== "test") return { ok: false, error: "درگاه آزمایشی خاموش است." };
      return params.get("result") === "ok" ? { ok: true, ref: `TEST-${Date.now()}` } : { ok: false, error: "پرداخت آزمایشی لغو شد." };
    }
    return { ok: false, error: "درگاه نامعتبر" };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "خطای ارتباط" };
  }
}
