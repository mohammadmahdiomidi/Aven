/** قیمت‌گذاری سبد در سرور (برای صفحهٔ تسویه‌حساب). */
import { getCustomer } from "@/lib/auth";
import { normalizeMobile } from "@/lib/format";
import { body, forbidden, json, sameOrigin } from "@/lib/http";
import { priceCart, type CartInput } from "@/lib/pricing";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbidden();
  const b = await body<{ items: CartInput; coupon?: string; province?: string; shippingId?: number; mobile?: string }>(req);
  const c = await getCustomer();
  const p = await priceCart(Array.isArray(b.items) ? b.items : [], {
    coupon: b.coupon,
    province: b.province,
    shippingId: b.shippingId ? Number(b.shippingId) : null,
    customerId: c?.id ?? null,
    mobile: normalizeMobile(b.mobile || "") || c?.mobile,
  });
  return json(p);
}
