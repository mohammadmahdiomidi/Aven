/**
 * آداپتور درگاه اقساطی اسنپ‌پی (SnappPay Installment Gateway).
 * چرخهٔ استاندارد: OAuth Token → Eligible Check → Payment Token → Verify → Settle.
 * مبالغ به ریال ارسال می‌شوند (تومان × ۱۰). پس از دریافت قرارداد، فقط در payments.ts متصل می‌شود.
 */
import "server-only";

export type SnappPayConfig = {
  baseUrl: string;
  clientId: string;
  clientSecret: string;
  username: string;
  password: string;
};

type TokenCache = { key: string; token: string; exp: number };
const g = globalThis as unknown as { __avenSnappPay?: TokenCache };

export async function snapppayToken(cfg: SnappPayConfig, force = false): Promise<string> {
  const base = cfg.baseUrl.replace(/\/$/, "");
  const key = `${base}|${cfg.clientId}|${cfg.username}`;
  if (!force && g.__avenSnappPay && g.__avenSnappPay.key === key && g.__avenSnappPay.exp > Date.now()) {
    return g.__avenSnappPay.token;
  }
  const basic = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString("base64");
  const res = await fetch(`${base}/api/online/v1/oauth/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "password", scope: "online-merchant", username: cfg.username, password: cfg.password }),
    signal: AbortSignal.timeout(20000),
  });
  const j = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number };
  if (!res.ok || !j.access_token) throw new Error(`اسنپ‌پی: دریافت توکن ناموفق (${res.status})`);
  g.__avenSnappPay = { key, token: j.access_token, exp: Date.now() + Math.max(60, Number(j.expires_in || 3600) - 120) * 1000 };
  return j.access_token;
}

export async function snapppayStart(
  cfg: SnappPayConfig,
  o: { number: string; totalToman: number; mobile: string; returnUrl: string; items: { id: number; name: string; qty: number; priceToman: number }[] },
): Promise<{ ok: true; url: string; paymentToken: string } | { ok: false; error: string }> {
  try {
    const token = await snapppayToken(cfg);
    const amount = o.totalToman * 10;
    const mobile = o.mobile.startsWith("0") ? `+98${o.mobile.slice(1)}` : o.mobile;
    const res = await fetch(`${cfg.baseUrl.replace(/\/$/, "")}/api/online/payment/v1/token`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        amount,
        discountAmount: 0,
        externalSourceAmount: 0,
        mobile,
        paymentMethodTypeDto: "INSTALLMENT",
        returnURL: o.returnUrl,
        transactionId: o.number,
        cartList: [
          {
            cartId: 1,
            totalAmount: amount,
            cartItems: o.items.map((it) => ({
              id: it.id,
              name: it.name,
              count: it.qty,
              amount: it.priceToman * 10,
              category: "Apparel",
              commissionType: 100,
            })),
          },
        ],
      }),
      signal: AbortSignal.timeout(25000),
    });
    const j = (await res.json().catch(() => ({}))) as { successful?: boolean; response?: { paymentToken?: string; paymentPageUrl?: string }; errorData?: { message?: string } };
    if (res.ok && j.successful && j.response?.paymentPageUrl && j.response.paymentToken) {
      return { ok: true, url: j.response.paymentPageUrl, paymentToken: j.response.paymentToken };
    }
    return { ok: false, error: `اسنپ‌پی: ${j.errorData?.message || res.status}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "خطای اتصال به اسنپ‌پی" };
  }
}

export async function snapppayVerifyAndSettle(cfg: SnappPayConfig, paymentToken: string): Promise<{ ok: true; ref: string } | { ok: false; error: string }> {
  try {
    const token = await snapppayToken(cfg);
    const base = cfg.baseUrl.replace(/\/$/, "");
    const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
    const vRes = await fetch(`${base}/api/online/payment/v1/verify`, { method: "POST", headers, body: JSON.stringify({ paymentToken }), signal: AbortSignal.timeout(20000) });
    const vj = (await vRes.json().catch(() => ({}))) as { successful?: boolean; response?: { transactionId?: string }; errorData?: { message?: string } };
    if (!vRes.ok || !vj.successful) return { ok: false, error: `تأیید اسنپ‌پی ناموفق (${vj.errorData?.message || vRes.status})` };
    const sRes = await fetch(`${base}/api/online/payment/v1/settle`, { method: "POST", headers, body: JSON.stringify({ paymentToken }), signal: AbortSignal.timeout(20000) });
    const sj = (await sRes.json().catch(() => ({}))) as { successful?: boolean; response?: { transactionId?: string }; errorData?: { message?: string } };
    if (!sRes.ok || !sj.successful) return { ok: false, error: `تسویهٔ اسنپ‌پی ناموفق (${sj.errorData?.message || sRes.status})` };
    return { ok: true, ref: sj.response?.transactionId || vj.response?.transactionId || paymentToken };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "خطای تأیید اسنپ‌پی" };
  }
}
